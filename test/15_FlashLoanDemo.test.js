const { expect } = require("chai");
const { ethers } = require("hardhat");

/**
 * Flash Loan Price Manipulation Attack Demo
 *
 * Core question: Where does the lending protocol's price come from?
 *   - Spot Price: ratio of current reserves, can be manipulated within a single transaction
 *   - TWAP Price: time-weighted average, requires sustained large capital to maintain wrong price, extremely costly
 *
 * This test demonstrates:
 *   1. Normal lending (no attack)
 *   2. Attack on VulnerableLending (succeeds -- borrows several times more)
 *   3. Attack on SafeLending (fails -- TWAP is unaffected by single-block manipulation)
 */
describe("Flash Loan Price Manipulation Attack Demo", function () {

    let dex, tokenA, tokenB;
    let vulnerable, safe, attacker;
    let owner, liquidityProvider, normalUser, attackerEOA;

    const DEADLINE = 9999999999;

    // Helper function: advance blockchain time by N seconds and mine a block
    async function increaseTime(seconds) {
        await ethers.provider.send("evm_increaseTime", [seconds]);
        await ethers.provider.send("evm_mine");
    }

    // Helper function: convert read-only Result to a passable snapshot object
    function toSnapshotObj(raw) {
        return {
            priceACumulative: raw.priceACumulative,
            priceBCumulative: raw.priceBCumulative,
            timestamp:        raw.timestamp
        };
    }

    function fmt(amount) {
        return parseFloat(ethers.formatEther(amount)).toFixed(4);
    }

    beforeEach(async function () {
        [owner, liquidityProvider, normalUser, attackerEOA] = await ethers.getSigners();

        // -- 1. Deploy two ERC20 tokens --
        const Token = await ethers.getContractFactory("AdvancedToken");
        tokenA = await Token.deploy(ethers.parseEther("1000000"));
        tokenB = await Token.deploy(ethers.parseEther("1000000"));
        await tokenA.waitForDeployment();
        await tokenB.waitForDeployment();

        // -- 2. Deploy DEX --
        const SimpleDEX = await ethers.getContractFactory("SimpleDEX");
        dex = await SimpleDEX.deploy(
            await tokenA.getAddress(),
            await tokenB.getAddress()
        );
        await dex.waitForDeployment();

        // -- 3. Deploy lending protocols --
        const VulnerableLending = await ethers.getContractFactory("VulnerableLending");
        vulnerable = await VulnerableLending.deploy(
            await dex.getAddress(),
            await tokenA.getAddress(),
            await tokenB.getAddress()
        );
        await vulnerable.waitForDeployment();

        const SafeLending = await ethers.getContractFactory("SafeLending");
        safe = await SafeLending.deploy(
            await dex.getAddress(),
            await tokenA.getAddress(),
            await tokenB.getAddress()
        );
        await safe.waitForDeployment();

        // -- 4. Deploy attacker contract --
        const PriceAttacker = await ethers.getContractFactory("PriceAttacker");
        attacker = await PriceAttacker.deploy(
            await dex.getAddress(),
            await tokenA.getAddress(),
            await tokenB.getAddress(),
            await vulnerable.getAddress()
        );
        await attacker.waitForDeployment();

        // -- 5. Distribute tokens --
        // Liquidity provider
        await tokenA.transfer(liquidityProvider.address, ethers.parseEther("10000"));
        await tokenB.transfer(liquidityProvider.address, ethers.parseEther("10000"));
        // Normal user
        await tokenA.transfer(normalUser.address,        ethers.parseEther("1000"));
        await tokenB.transfer(normalUser.address,        ethers.parseEther("1000"));
        // Attacker (has 10 TKA as collateral + 10000 TKB as "flash loan funds")
        await tokenA.transfer(attackerEOA.address,       ethers.parseEther("10"));
        await tokenB.transfer(attackerEOA.address,       ethers.parseEther("10000"));
        // Lending protocols need to hold TKB to lend out
        await tokenB.transfer(await vulnerable.getAddress(), ethers.parseEther("50000"));
        await tokenB.transfer(await safe.getAddress(),       ethers.parseEther("50000"));

        // -- 6. Liquidity provider establishes DEX pool: 100 TKA / 10000 TKB --
        //    Implied price: 1 TKA = 100 TKB
        await tokenA.connect(liquidityProvider).approve(
            await dex.getAddress(), ethers.parseEther("100")
        );
        await tokenB.connect(liquidityProvider).approve(
            await dex.getAddress(), ethers.parseEther("10000")
        );
        await dex.connect(liquidityProvider).addLiquidity(
            ethers.parseEther("100"),
            ethers.parseEther("10000"),
            0, 0
        );

        console.log("Environment initialized");
        console.log(`   DEX pool: 100 TKA / 10000 TKB (1 TKA = 100 TKB)`);
    });

    // ================================================================
    //  Scenario 0: Understanding the attack principle -- how fragile is spot price
    // ================================================================
    describe("Scenario 0: How fragile is spot price", function () {
        it("A large buy can dramatically raise the price within a single transaction", async function () {
            console.log("\n  ==============================");
            console.log("  Spot price manipulation demo");
            console.log("  ==============================");

            // Check price before manipulation
            const priceBefore = await dex.getPrice();
            console.log(`\n  Before manipulation: 1 TKA = ${fmt(priceBefore.priceBPerA)} TKB`);

            // Attacker uses 10000 TKB to buy large amount of TKA
            await tokenB.connect(attackerEOA).approve(
                await dex.getAddress(), ethers.parseEther("10000")
            );
            await dex.connect(attackerEOA).swap(
                await tokenB.getAddress(),
                ethers.parseEther("10000"),
                0, DEADLINE
            );

            const priceAfter = await dex.getPrice();
            const reserves   = await dex.getReserves();
            console.log(`  After manipulation: 1 TKA = ${fmt(priceAfter.priceBPerA)} TKB`);
            console.log(`  Pool changed to: ${fmt(reserves._reserveA)} TKA / ${fmt(reserves._reserveB)} TKB`);
            console.log(`  Price increase: ${(Number(priceAfter.priceBPerA) / Number(priceBefore.priceBPerA)).toFixed(1)}x`);

            // Verify: price was dramatically raised
            expect(priceAfter.priceBPerA).to.be.gt(priceBefore.priceBPerA * 2n);
        });
    });

    // ================================================================
    //  Scenario 1: Normal lending (no attack)
    // ================================================================
    describe("Scenario 1: Normal lending (no attack)", function () {
        it("Normal user deposits 10 TKA, can borrow up to 700 TKB", async function () {
            console.log("\n  ==============================");
            console.log("  Normal lending flow");
            console.log("  ==============================");

            const collateral = ethers.parseEther("10");  // Deposit 10 TKA

            // Deposit collateral
            await tokenA.connect(normalUser).approve(
                await vulnerable.getAddress(), collateral
            );
            await vulnerable.connect(normalUser).deposit(collateral);

            // Query maximum borrowable amount
            const [maxBorrow, price] = await vulnerable.getMaxBorrow(normalUser.address);
            console.log(`\n  Collateral deposited: 10 TKA`);
            console.log(`  Spot price:  1 TKA = ${fmt(price)} TKB`);
            console.log(`  Collateral value:  ${fmt(collateral * price / ethers.parseEther("1"))} TKB`);
            console.log(`  LTV 70%:   Max borrow ${fmt(maxBorrow)} TKB`);

            // Borrow 700 TKB
            await vulnerable.connect(normalUser).borrow(maxBorrow);
            const debt = await vulnerable.borrowBalance(normalUser.address);
            console.log(`  Actually borrowed:  ${fmt(debt)} TKB`);

            // 700 = 10 x 100 x 70%
            expect(maxBorrow).to.be.closeTo(ethers.parseEther("700"), ethers.parseEther("1"));
        });
    });

    // ================================================================
    //  Scenario 2: Attack on VulnerableLending (success!)
    // ================================================================
    describe("Scenario 2: Attacking lending protocol using spot price", function () {
        it("Attacker uses 10 TKA collateral, borrows far more than normal via price manipulation", async function () {
            console.log("\n  ==============================");
            console.log("  Flash loan attack: VulnerableLending");
            console.log("  ==============================");

            // Query normal quota before attack (for comparison)
            const [normalMaxBorrow] = await vulnerable.getMaxBorrow(attackerEOA.address);
            // At this point no collateral deposited yet, so it's 0, we calculate manually
            const normalMax = ethers.parseEther("10")   // 10 TKA collateral
                * ethers.parseEther("100")               // x 100 TKB/TKA
                / ethers.parseEther("1")
                * 70n / 100n;                            // x 70% LTV

            console.log(`\n  -- Normal case --`);
            console.log(`  Collateral 10 TKA, price 100 TKB/TKA`);
            console.log(`  Normal max borrow: ${fmt(normalMax)} TKB`);

            // Authorize attacker contract to use attacker's tokens
            await tokenA.connect(attackerEOA).approve(
                await attacker.getAddress(), ethers.parseEther("10")
            );
            await tokenB.connect(attackerEOA).approve(
                await attacker.getAddress(), ethers.parseEther("10000")
            );

            const tknBBefore = await tokenB.balanceOf(attackerEOA.address);

            console.log(`\n  -- Attack execution --`);
            // Execute attack: 10 TKA collateral + 10000 TKB for price manipulation
            const actualBorrowed = await attacker.connect(attackerEOA).attack.staticCall(
                ethers.parseEther("10"),    // collateral
                ethers.parseEther("10000")  // flash loan amount (for price manipulation)
            );
            await attacker.connect(attackerEOA).attack(
                ethers.parseEther("10"),
                ethers.parseEther("10000")
            );

            const priceBefore = await attacker.priceBeforeManipulation();
            const priceAfter  = await attacker.priceAfterManipulation();
            const manipulatedMax = await attacker.manipulatedMaxBorrow();
            const tknBAfter = await tokenB.balanceOf(attackerEOA.address);

            console.log(`  Step 1 - Price before manipulation: 1 TKA = ${fmt(priceBefore)} TKB`);
            console.log(`  Step 2 - Buy TKA with 10000 TKB (pump price)`);
            console.log(`  Step 3 - Price after manipulation: 1 TKA = ${fmt(priceAfter)} TKB  ${(Number(priceAfter) / Number(priceBefore)).toFixed(1)}x`);
            console.log(`  Step 4 - Manipulated max borrow: ${fmt(manipulatedMax)} TKB`);
            console.log(`  Step 5 - Successfully borrowed: ${fmt(manipulatedMax)} TKB`);
            console.log(`  Step 6 - Swap purchased TKA back to TKB (repay "flash loan")`);

            console.log(`\n  -- Attack result --`);
            console.log(`  Normal borrow quota: ${fmt(normalMax)} TKB`);
            console.log(`  Borrowed after attack: ${fmt(manipulatedMax)} TKB`);
            console.log(`  Extra borrowed: ${fmt(manipulatedMax - normalMax)} TKB`);
            console.log(`  Attack succeeded! Borrowed ${(Number(manipulatedMax) / Number(normalMax)).toFixed(1)}x more`);

            // Attacker borrowed far more than normal quota
            expect(manipulatedMax).to.be.gt(normalMax * 2n);

            // Attacker's debt far exceeds actual collateral value
            const actualDebt = await vulnerable.borrowBalance(await attacker.getAddress());
            const realCollateralValue = ethers.parseEther("10")  // 10 TKA
                * ethers.parseEther("100")                        // real price 100 TKB/TKA
                / ethers.parseEther("1");
            console.log(`\n  Attacker's real collateral value: ${fmt(realCollateralValue)} TKB`);
            console.log(`  Attacker's actual debt:    ${fmt(actualDebt)} TKB`);
            console.log(`  Protocol is in a loss state (undercollateralized)`);
        });
    });

    // ================================================================
    //  Scenario 3: Attack on SafeLending (fails! TWAP protection)
    // ================================================================
    describe("Scenario 3: Attacking lending protocol using TWAP", function () {
        it("Snapshot with window less than 5 minutes is rejected", async function () {
            console.log("\n  ==============================");
            console.log("  TWAP protection: window too short rejected");
            console.log("  ==============================");

            // Deposit collateral
            await tokenA.connect(attackerEOA).approve(
                await safe.getAddress(), ethers.parseEther("10")
            );
            await safe.connect(attackerEOA).deposit(ethers.parseEther("10"));

            // Only wait 10 seconds (less than 5 minutes), try to borrow with snapshot
            await increaseTime(10);
            await ethers.provider.send("evm_mine");  // Trigger blockTimestampLast update
            // Trigger a small trade to update dex blockTimestampLast
            await tokenA.connect(normalUser).approve(await dex.getAddress(), ethers.parseEther("1"));
            await dex.connect(normalUser).swap(
                await tokenA.getAddress(), ethers.parseEther("1"), 0, DEADLINE
            );

            const snapshot = toSnapshotObj(await dex.getSnapshot());

            // Wait 1 second, but snapshot itself is only ~11 seconds old
            await increaseTime(1);
            await ethers.provider.send("evm_mine");
            await tokenA.connect(normalUser).approve(await dex.getAddress(), ethers.parseEther("1"));
            await dex.connect(normalUser).swap(
                await tokenA.getAddress(), ethers.parseEther("1"), 0, DEADLINE
            );

            // Attempt to borrow with snapshot less than 5 minutes old, should be rejected
            await expect(
                safe.connect(attackerEOA).borrow(ethers.parseEther("100"), snapshot)
            ).to.be.revertedWith("TWAP window too short, wait longer");

            console.log("  Attack blocked: TWAP window less than 5 minutes, borrow request rejected");
        });

        it("Even with manipulated spot price, TWAP borrow quota is close to normal value", async function () {
            console.log("\n  ==============================");
            console.log("  TWAP protection: price manipulation ineffective");
            console.log("  ==============================");

            // -- Step 1: Wait 10 minutes to build TWAP historical data --
            console.log("\n  Waiting 10 minutes to accumulate TWAP data...");
            await increaseTime(600);
            await tokenA.connect(normalUser).approve(await dex.getAddress(), ethers.parseEther("1"));
            await dex.connect(normalUser).swap(
                await tokenA.getAddress(), ethers.parseEther("1"), 0, DEADLINE
            );

            // -- Step 2: Take TWAP snapshot (during normal price period) --
            const snapshot = toSnapshotObj(await dex.getSnapshot());
            console.log(`  TWAP snapshot saved (normal price period, 1 TKA ~ 100 TKB)`);

            // -- Step 3: Wait for snapshot to be old enough (> 5 minutes) --
            await increaseTime(600);

            // -- Step 4: Attacker manipulates spot price --
            await tokenB.connect(attackerEOA).approve(
                await dex.getAddress(), ethers.parseEther("10000")
            );
            await dex.connect(attackerEOA).swap(
                await tokenB.getAddress(),
                ethers.parseEther("10000"),
                0, DEADLINE
            );

            const spotPrice = (await dex.getPrice()).priceBPerA;
            console.log(`  Attacker manipulated spot price to: 1 TKA = ${fmt(spotPrice)} TKB`);

            // Trigger dex blockTimestampLast update (ensure getTWAP can work)
            await increaseTime(1);
            await ethers.provider.send("evm_mine");
            await tokenA.connect(normalUser).approve(await dex.getAddress(), ethers.parseEther("0.01"));
            // Note: no swap here, just ensuring timestamp update
            // Let attacker's manipulation trigger blockTimestampLast

            // -- Step 5: Attacker deposits collateral, attempts TWAP-based borrowing --
            await tokenA.connect(attackerEOA).approve(
                await safe.getAddress(), ethers.parseEther("10")
            );
            await safe.connect(attackerEOA).deposit(ethers.parseEther("10"));

            // Calculate borrowable amount under TWAP
            const [safeMaxBorrow, twapUsed] = await safe.getMaxBorrow(
                attackerEOA.address, snapshot
            );

            // Normal borrow quota (price 100 TKB/TKA, 10 TKA collateral, 70% LTV)
            const normalMax = ethers.parseEther("700");

            console.log(`\n  -- Comparison --`);
            console.log(`  Spot price (manipulated): 1 TKA = ${fmt(spotPrice)} TKB`);
            console.log(`  TWAP price (anti-manipulation): 1 TKA = ${fmt(twapUsed)} TKB`);
            console.log(`  Based on spot price can borrow: ${fmt(ethers.parseEther("10") * spotPrice / ethers.parseEther("1") * 70n / 100n)} TKB`);
            console.log(`  Based on TWAP can borrow:  ${fmt(safeMaxBorrow)} TKB  <- close to normal value 700`);
            console.log(`\n  TWAP protection effective! Manipulating spot price cannot get excess borrowing`);

            // TWAP borrow quota should be close to normal value 700 (not the manipulated thousands)
            expect(safeMaxBorrow).to.be.closeTo(normalMax, ethers.parseEther("50"));

            // Spot price quota is far greater than TWAP quota
            const vulnerableMax = ethers.parseEther("10") * spotPrice / ethers.parseEther("1") * 70n / 100n;
            expect(vulnerableMax).to.be.gt(safeMaxBorrow * 2n);
        });
    });

    // ================================================================
    //  Scenario 4: Complete comparison summary
    // ================================================================
    describe("Scenario 4: Complete Attack Comparison Summary", function () {
        it("Same attack technique: VulnerableLending is breached, SafeLending is unaffected", async function () {
            console.log("\n  ==========================================");
            console.log("  Flash Loan Attack Complete Comparison");
            console.log("  ==========================================");

            // -- Preparation: accumulate TWAP data --
            await increaseTime(600);  // Wait 10 minutes
            await tokenA.connect(normalUser).approve(await dex.getAddress(), ethers.parseEther("1"));
            await dex.connect(normalUser).swap(
                await tokenA.getAddress(), ethers.parseEther("1"), 0, DEADLINE
            );

            const twapSnapshot = toSnapshotObj(await dex.getSnapshot());
            await increaseTime(600);  // Wait another 10 minutes (make snapshot > 5 minutes old)

            // -- Comparison 1: Normal user's standard quota --
            const normalCollateral = ethers.parseEther("10");
            console.log(`\n  Baseline: Normal user deposits 10 TKA (price 100 TKB/TKA)`);
            console.log(`     Normal max borrow = 10 x 100 x 70% = 700 TKB`);

            // -- Comparison 2: VulnerableLending under attack --
            // Give attacker extra TKB (for this specific attack)
            await tokenB.transfer(attackerEOA.address, ethers.parseEther("10000"));
            await tokenA.connect(attackerEOA).approve(
                await attacker.getAddress(), ethers.parseEther("10")
            );
            await tokenB.connect(attackerEOA).approve(
                await attacker.getAddress(), ethers.parseEther("10000")
            );
            await attacker.connect(attackerEOA).attack(
                ethers.parseEther("10"),
                ethers.parseEther("10000")
            );
            const vulnerableBorrowResult = await attacker.manipulatedMaxBorrow();

            // -- Comparison 3: SafeLending resists the attack --
            // At this point spot price has been manipulated (pumped by the attack above)
            const currentSpotPrice = (await dex.getPrice()).priceBPerA;

            // Attacker deposits collateral to SafeLending
            const attackerTKABalance = await tokenA.balanceOf(attackerEOA.address);
            if (attackerTKABalance >= ethers.parseEther("10")) {
                await tokenA.connect(attackerEOA).approve(
                    await safe.getAddress(), ethers.parseEther("10")
                );
                await safe.connect(attackerEOA).deposit(ethers.parseEther("10"));
            }

            // -- Comparison 3: Normal user uses SafeLending after price manipulation --
            // normalUser hasn't deposited before, now deposits 10 TKA to SafeLending
            await tokenA.connect(normalUser).approve(
                await safe.getAddress(), ethers.parseEther("10")
            );
            await safe.connect(normalUser).deposit(ethers.parseEther("10"));

            // Trigger dex blockTimestampLast update (let getTWAP compute)
            await increaseTime(1);
            await ethers.provider.send("evm_mine");
            // Use owner to make a tiny trade to advance timestamp
            await tokenA.approve(await dex.getAddress(), 1n);
            await dex.swap(await tokenA.getAddress(), 1n, 0, DEADLINE);

            const [safeMaxBorrow, twapUsed] = await safe.getMaxBorrow(
                normalUser.address, twapSnapshot
            );

            // -- Summary output --
            console.log(`\n  -----------------------------------------`);
            console.log(`  |          Attack Results Comparison      |`);
            console.log(`  -----------------------------------------`);
            console.log(`  | Normal quota (no attack)    700 TKB     |`);
            console.log(`  -----------------------------------------`);
            console.log(`  | VulnerableLending                       |`);
            console.log(`  |   Manipulated spot price  ${fmt(currentSpotPrice).padStart(9)} TKB/TKA  |`);
            console.log(`  |   Attacker actually borrowed ${fmt(vulnerableBorrowResult).padStart(9)} TKB  |`);
            console.log(`  |   Times normal quota      ${(Number(vulnerableBorrowResult) / 700e18 * 1e18).toFixed(1).padStart(9)} x        |`);
            console.log(`  |   Protocol breached!                    |`);
            console.log(`  -----------------------------------------`);
            console.log(`  | SafeLending (TWAP protected, normal user)|`);
            console.log(`  |   TWAP price (anti-manipulation) ${fmt(twapUsed).padStart(8)} TKB/TKA |`);
            console.log(`  |   Max borrowable         ${fmt(safeMaxBorrow).padStart(9)} TKB  |`);
            console.log(`  |   Close to normal 700 TKB, attack ineffective! |`);
            console.log(`  -----------------------------------------`);

            // Assertions
            // VulnerableLending: attacker can borrow far more than normal
            expect(vulnerableBorrowResult).to.be.gt(ethers.parseEther("700") * 2n);
            // SafeLending: even with manipulated DEX price, normal user's TWAP quota is still close to normal 700
            expect(safeMaxBorrow).to.be.closeTo(ethers.parseEther("700"), ethers.parseEther("100"));
        });
    });
});
