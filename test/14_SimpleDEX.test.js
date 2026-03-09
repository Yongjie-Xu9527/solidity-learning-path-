const { expect } = require("chai");
const { ethers } = require("hardhat");

/**
 * SimpleDEX Test Suite
 *
 * Learning objectives:
 * 1. Understand the constant product formula x * y = k
 * 2. Understand how slippage occurs
 * 3. Understand the role of liquidity provision
 * 4. Understand how fees are distributed
 */
describe("SimpleDEX - Decentralized Exchange Tests", function () {
    let dex;
    let tokenA;
    let tokenB;
    let owner;
    let user1;
    let user2;
    let user3;
    // Test deadline: year 2286, never expires
    const DEADLINE = 9999999999;

    // Helper function: format output
    function formatToken(amount, decimals = 18) {
        return ethers.formatUnits(amount, decimals);
    }

    beforeEach(async function () {
        [owner, user1, user2, user3] = await ethers.getSigners();

        // 1. Deploy two test tokens
        const Token = await ethers.getContractFactory("AdvancedToken");

        tokenA = await Token.deploy(
            ethers.parseEther("1000000")  // 1 million
        );
        await tokenA.waitForDeployment();

        tokenB = await Token.deploy(
            ethers.parseEther("1000000")  // 1 million
        );
        await tokenB.waitForDeployment();

        // 2. Deploy DEX
        const SimpleDEX = await ethers.getContractFactory("SimpleDEX");
        dex = await SimpleDEX.deploy(
            await tokenA.getAddress(),
            await tokenB.getAddress()
        );
        await dex.waitForDeployment();

        // 3. Distribute tokens to users
        await tokenA.transfer(user1.address, ethers.parseEther("10000"));
        await tokenA.transfer(user2.address, ethers.parseEther("10000"));
        await tokenA.transfer(user3.address, ethers.parseEther("10000"));

        await tokenB.transfer(user1.address, ethers.parseEther("10000"));
        await tokenB.transfer(user2.address, ethers.parseEther("10000"));
        await tokenB.transfer(user3.address, ethers.parseEther("10000"));

        console.log("DEX and tokens deployed");
        console.log(`   TokenA: ${await tokenA.getAddress()}`);
        console.log(`   TokenB: ${await tokenB.getAddress()}`);
        console.log(`   DEX: ${await dex.getAddress()}`);
    });

    describe("1. Basic Functionality Tests", function () {
        it("Should initialize correctly", async function () {
            expect(await dex.tokenA()).to.equal(await tokenA.getAddress());
            expect(await dex.tokenB()).to.equal(await tokenB.getAddress());
            expect(await dex.reserveA()).to.equal(0);
            expect(await dex.reserveB()).to.equal(0);

            console.log("  DEX initialized correctly");
        });

        it("Should have correct LP Token info", async function () {
            expect(await dex.name()).to.equal("SimpleDEX LP Token");
            expect(await dex.symbol()).to.equal("SLP");

            console.log("  LP Token info correct");
        });
    });

    describe("2. Add Liquidity Tests", function () {
        it("First liquidity addition", async function () {
            console.log("\n  === First Liquidity Addition ===");

            const amountA = ethers.parseEther("100");  // 100 TKA
            const amountB = ethers.parseEther("10000"); // 10000 TKB

            // Approve
            await tokenA.connect(user1).approve(await dex.getAddress(), amountA);
            await tokenB.connect(user1).approve(await dex.getAddress(), amountB);

            // Add liquidity
            const tx = await dex.connect(user1).addLiquidity(
                amountA,
                amountB,
                0,
                0
            );
            const receipt = await tx.wait();

            // Check results
            const reserves = await dex.getReserves();
            expect(reserves._reserveA).to.equal(amountA);
            expect(reserves._reserveB).to.equal(amountB);

            // Check LP Token
            const lpBalance = await dex.balanceOf(user1.address);
            console.log(`  Added liquidity: ${formatToken(amountA)} TKA + ${formatToken(amountB)} TKB`);
            console.log(`  Received LP Token: ${formatToken(lpBalance)}`);
            console.log(`  Initial price: 1 TKA = ${formatToken(amountB / amountA * BigInt(1e18))} TKB`);
        });

        it("Subsequent liquidity must be added proportionally", async function () {
            // First addition: 100 TKA : 10000 TKB (1:100)
            await tokenA.connect(user1).approve(await dex.getAddress(), ethers.parseEther("100"));
            await tokenB.connect(user1).approve(await dex.getAddress(), ethers.parseEther("10000"));
            await dex.connect(user1).addLiquidity(
                ethers.parseEther("100"),
                ethers.parseEther("10000"),
                0,
                0
            );

            // User2 attempts to add: 50 TKA : 5000 TKB (1:100, correct ratio)
            await tokenA.connect(user2).approve(await dex.getAddress(), ethers.parseEther("50"));
            await tokenB.connect(user2).approve(await dex.getAddress(), ethers.parseEther("5000"));

            await expect(
                dex.connect(user2).addLiquidity(
                    ethers.parseEther("50"),
                    ethers.parseEther("5000"),
                    ethers.parseEther("50"),
                    ethers.parseEther("5000")
                )
            ).to.not.be.reverted;

            console.log("  Adding liquidity with correct ratio succeeded");
        });

        it("Adding liquidity with wrong ratio should auto-adjust", async function () {
            // First addition: 100 TKA : 10000 TKB (1:100)
            await tokenA.connect(user1).approve(await dex.getAddress(), ethers.parseEther("100"));
            await tokenB.connect(user1).approve(await dex.getAddress(), ethers.parseEther("10000"));
            await dex.connect(user1).addLiquidity(
                ethers.parseEther("100"),
                ethers.parseEther("10000"),
                0,
                0
            );

            // User2 attempts to add: 50 TKA : 6000 TKB (1:120, wrong ratio)
            // DEX will auto-adjust to 50 TKA : 5000 TKB
            await tokenA.connect(user2).approve(await dex.getAddress(), ethers.parseEther("50"));
            await tokenB.connect(user2).approve(await dex.getAddress(), ethers.parseEther("6000"));

            const tx = await dex.connect(user2).addLiquidity(
                ethers.parseEther("50"),
                ethers.parseEther("6000"),
                0,
                0
            );

            // Check actual amounts used
            const reserves = await dex.getReserves();
            expect(reserves._reserveA).to.equal(ethers.parseEther("150"));
            expect(reserves._reserveB).to.equal(ethers.parseEther("15000"));

            console.log("  Auto-adjusted to correct ratio");
        });

        it("Slippage protection should work", async function () {
            // First liquidity addition
            await tokenA.connect(user1).approve(await dex.getAddress(), ethers.parseEther("100"));
            await tokenB.connect(user1).approve(await dex.getAddress(), ethers.parseEther("10000"));
            await dex.connect(user1).addLiquidity(
                ethers.parseEther("100"),
                ethers.parseEther("10000"),
                0,
                0
            );

            // User2 adds with strict minimum requirements
            await tokenA.connect(user2).approve(await dex.getAddress(), ethers.parseEther("50"));
            await tokenB.connect(user2).approve(await dex.getAddress(), ethers.parseEther("6000"));

            // Set minAmountB too high, should fail
            await expect(
                dex.connect(user2).addLiquidity(
                    ethers.parseEther("50"),
                    ethers.parseEther("6000"),
                    ethers.parseEther("50"),
                    ethers.parseEther("5500")  // requires at least 5500, but actual is 5000
                )
            ).to.be.revertedWith("Insufficient B amount");

            console.log("  Slippage protection works");
        });
    });

    describe("3. Token Swap Tests (Core Functionality)", function () {
        beforeEach(async function () {
            // Add initial liquidity: 100 TKA : 10000 TKB
            // Initial price: 1 TKA = 100 TKB
            await tokenA.connect(user1).approve(await dex.getAddress(), ethers.parseEther("100"));
            await tokenB.connect(user1).approve(await dex.getAddress(), ethers.parseEther("10000"));
            await dex.connect(user1).addLiquidity(
                ethers.parseEther("100"),
                ethers.parseEther("10000"),
                0,
                0
            );

            console.log("\n  === Initial State ===");
            console.log("  Pool: 100 TKA : 10000 TKB");
            console.log("  Price: 1 TKA = 100 TKB");
            console.log("  k = 100 * 10000 = 1,000,000");
        });

        it("Swap TKA for TKB (understanding constant product formula)", async function () {
            console.log("\n  === Swap Test: 10 TKA for TKB ===");

            const amountIn = ethers.parseEther("10");  // 10 TKA

            // 1. Predict output
            const expectedOut = await dex.getAmountOut(amountIn, await tokenA.getAddress());
            console.log(`  Expected output: ${formatToken(expectedOut)} TKB`);

            // 2. Manual calculation verification
            // amountOut = (10000 * 10 * 0.997) / (100 + 10 * 0.997)
            //           = 99700 / 109.97
            //           = 906.6 TKB
            const manualCalc = (10000n * 10n * 997n) / (100n * 1000n + 10n * 997n);
            console.log(`  Manual calculation: ${formatToken(manualCalc)} TKB`);

            // 3. Execute swap
            await tokenA.connect(user2).approve(await dex.getAddress(), amountIn);
            const balanceBefore = await tokenB.balanceOf(user2.address);

            // Current time + 20 minutes (in seconds)
            const deadline = Math.floor(Date.now() / 1000) + 60 * 20;
            await dex.connect(user2).swap(
                await tokenA.getAddress(),
                amountIn,
                0,
                deadline
            );

            const balanceAfter = await tokenB.balanceOf(user2.address);
            const actualOut = balanceAfter - balanceBefore;

            console.log(`  Actual output: ${formatToken(actualOut)} TKB`);

            // 4. Check new reserves
            const reserves = await dex.getReserves();
            console.log(`  New reserves: ${formatToken(reserves._reserveA)} TKA : ${formatToken(reserves._reserveB)} TKB`);

            // 5. Verify k value increased (due to fees)
            const newK = reserves._reserveA * reserves._reserveB;
            const oldK = 100n * 10000n * (10n ** 36n);
            console.log(`  Old k: ${oldK / (10n ** 36n)}`);
            console.log(`  New k: ${newK / (10n ** 36n)}`);
            console.log(`  k increased by ${formatToken((newK - oldK) * 100n / oldK)}% (fee accumulation)`);

            expect(actualOut).to.equal(expectedOut);
            expect(newK).to.be.gt(oldK);  // k should increase
        });

        it("Understanding slippage: larger trades have more slippage", async function () {
            console.log("\n  === Slippage Test ===");

            // Test slippage for different trade sizes
            const testAmounts = [
                ethers.parseEther("1"),   // 1 TKA (1%)
                ethers.parseEther("5"),   // 5 TKA (5%)
                ethers.parseEther("10"),  // 10 TKA (10%)
                ethers.parseEther("20"),  // 20 TKA (20%)
            ];

            for (const amount of testAmounts) {
                const amountOut = await dex.getAmountOut(amount, await tokenA.getAddress());
                const effectivePrice = (amountOut * ethers.parseEther("1")) / amount;
                const slippage = (ethers.parseEther("100") - effectivePrice) * 100n / ethers.parseEther("100");

                console.log(`  ${formatToken(amount)} TKA -> ${formatToken(amountOut)} TKB`);
                console.log(`    Effective price: 1 TKA = ${formatToken(effectivePrice)} TKB`);
                console.log(`    Slippage: ${formatToken(slippage)}%`);
            }
        });

        it("Swap TKB for TKA", async function () {
            const amountIn = ethers.parseEther("1000");  // 1000 TKB

            const expectedOut = await dex.getAmountOut(amountIn, await tokenB.getAddress());

            await tokenB.connect(user2).approve(await dex.getAddress(), amountIn);
            const balanceBefore = await tokenA.balanceOf(user2.address);

            await dex.connect(user2).swap(
                await tokenB.getAddress(),
                amountIn,
                0,
                DEADLINE
            );

            const balanceAfter = await tokenA.balanceOf(user2.address);
            const actualOut = balanceAfter - balanceBefore;

            console.log(`  Swapped ${formatToken(amountIn)} TKB for ${formatToken(actualOut)} TKA`);
            expect(actualOut).to.equal(expectedOut);
        });

        it("Slippage protection should work", async function () {
            const amountIn = ethers.parseEther("10");
            const expectedOut = await dex.getAmountOut(amountIn, await tokenA.getAddress());

            await tokenA.connect(user2).approve(await dex.getAddress(), amountIn);

            // Set minimum output too high
            await expect(
                dex.connect(user2).swap(
                    await tokenA.getAddress(),
                    amountIn,
                    expectedOut + 1n,  // Require 1 wei more than expected
                    DEADLINE
                )
            ).to.be.revertedWith("Insufficient output amount");

            console.log("  Slippage protection works");
        });

        it("Consecutive trades change the price", async function () {
            console.log("\n  === Consecutive Trade Test ===");

            // First trade
            await tokenA.connect(user2).approve(await dex.getAddress(), ethers.parseEther("10"));
            const out1 = await dex.getAmountOut(ethers.parseEther("10"), await tokenA.getAddress());
            await dex.connect(user2).swap(await tokenA.getAddress(), ethers.parseEther("10"), 0, DEADLINE);

            console.log(`  Trade 1: 10 TKA -> ${formatToken(out1)} TKB`);

            // Second trade (same input)
            await tokenA.connect(user3).approve(await dex.getAddress(), ethers.parseEther("10"));
            const out2 = await dex.getAmountOut(ethers.parseEther("10"), await tokenA.getAddress());
            await dex.connect(user3).swap(await tokenA.getAddress(), ethers.parseEther("10"), 0, DEADLINE);

            console.log(`  Trade 2: 10 TKA -> ${formatToken(out2)} TKB`);
            console.log(`  Price change: ${formatToken((out1 - out2) * 100n / out1)}%`);

            expect(out2).to.be.lt(out1);  // Second trade gets less
        });
    });

    describe("4. Remove Liquidity Tests", function () {
        beforeEach(async function () {
            // Add liquidity
            await tokenA.connect(user1).approve(await dex.getAddress(), ethers.parseEther("100"));
            await tokenB.connect(user1).approve(await dex.getAddress(), ethers.parseEther("10000"));
            await dex.connect(user1).addLiquidity(
                ethers.parseEther("100"),
                ethers.parseEther("10000"),
                0,
                0
            );
        });

        it("Can remove all liquidity", async function () {
            const lpBalance = await dex.balanceOf(user1.address);

            const tx = await dex.connect(user1).removeLiquidity(
                lpBalance,
                0,
                0
            );

            // Check tokens returned
            const balanceA = await tokenA.balanceOf(user1.address);
            const balanceB = await tokenB.balanceOf(user1.address);

            console.log(`  Removed liquidity, received:`);
            console.log(`    ${formatToken(balanceA)} TKA`);
            console.log(`    ${formatToken(balanceB)} TKB`);

            // LP Token should be burned
            expect(await dex.balanceOf(user1.address)).to.equal(0);
        });

        it("Can remove partial liquidity", async function () {
            const lpBalance = await dex.balanceOf(user1.address);
            const halfLP = lpBalance / 2n;

            await dex.connect(user1).removeLiquidity(halfLP, 0, 0);

            // Should have half LP remaining
            expect(await dex.balanceOf(user1.address)).to.be.closeTo(halfLP, ethers.parseEther("0.01"));

            console.log("  Removed half liquidity successfully");
        });

        it("Slippage protection for removing liquidity", async function () {
            const lpBalance = await dex.balanceOf(user1.address);

            await expect(
                dex.connect(user1).removeLiquidity(
                    lpBalance,
                    ethers.parseEther("101"),  // Require more than pool has
                    0
                )
            ).to.be.revertedWith("Insufficient A amount");

            console.log("  Slippage protection works");
        });
    });

    describe("5. Fee Tests", function () {
        it("Fees should accumulate in the pool", async function () {
            console.log("\n  === Fee Accumulation Test ===");

            // 1. Add initial liquidity
            await tokenA.connect(user1).approve(await dex.getAddress(), ethers.parseEther("100"));
            await tokenB.connect(user1).approve(await dex.getAddress(), ethers.parseEther("10000"));
            await dex.connect(user1).addLiquidity(
                ethers.parseEther("100"),
                ethers.parseEther("10000"),
                0,
                0
            );

            const lpBefore = await dex.balanceOf(user1.address);

            // 2. Perform multiple trades (generating fees)
            for (let i = 0; i < 5; i++) {
                await tokenA.connect(user2).approve(await dex.getAddress(), ethers.parseEther("10"));
                await dex.connect(user2).swap(await tokenA.getAddress(), ethers.parseEther("10"), 0, DEADLINE);

                await tokenB.connect(user2).approve(await dex.getAddress(), ethers.parseEther("1000"));
                await dex.connect(user2).swap(await tokenB.getAddress(), ethers.parseEther("1000"), 0, DEADLINE);
            }

            // 3. Remove liquidity, check if fees were earned
            await dex.connect(user1).removeLiquidity(lpBefore, 0, 0);

            const finalBalanceA = await tokenA.balanceOf(user1.address);
            const finalBalanceB = await tokenB.balanceOf(user1.address);

            console.log(`  Initial: 100 TKA + 10000 TKB`);
            console.log(`  Final: ${formatToken(finalBalanceA)} TKA + ${formatToken(finalBalanceB)} TKB`);

            // Should receive more tokens than initially deposited (fee earnings)
            expect(finalBalanceA).to.be.gt(ethers.parseEther("9900"));  // Considering prior distribution
            expect(finalBalanceB).to.be.gt(ethers.parseEther("0"));
        });
    });

    describe("6. Price Query Tests", function () {
        beforeEach(async function () {
            await tokenA.connect(user1).approve(await dex.getAddress(), ethers.parseEther("100"));
            await tokenB.connect(user1).approve(await dex.getAddress(), ethers.parseEther("10000"));
            await dex.connect(user1).addLiquidity(
                ethers.parseEther("100"),
                ethers.parseEther("10000"),
                0,
                0
            );
        });

        it("Can query current price", async function () {
            const prices = await dex.getPrice();

            console.log(`  1 TKB = ${formatToken(prices.priceAPerB)} TKA`);
            console.log(`  1 TKA = ${formatToken(prices.priceBPerA)} TKB`);

            // 1 TKA should be approximately 100 TKB
            expect(prices.priceBPerA).to.be.closeTo(
                ethers.parseEther("100"),
                ethers.parseEther("0.1")
            );
        });

        it("Price changes with trades", async function () {
            const pricesBefore = await dex.getPrice();

            // Large buy of TKB (using TKA)
            await tokenA.connect(user2).approve(await dex.getAddress(), ethers.parseEther("20"));
            await dex.connect(user2).swap(await tokenA.getAddress(), ethers.parseEther("20"), 0, DEADLINE);

            const pricesAfter = await dex.getPrice();

            console.log(`  Before trade: 1 TKA = ${formatToken(pricesBefore.priceBPerA)} TKB`);
            console.log(`  After trade: 1 TKA = ${formatToken(pricesAfter.priceBPerA)} TKB`);

            // TKB became scarcer, so TKA's price should decrease
            expect(pricesAfter.priceBPerA).to.be.lt(pricesBefore.priceBPerA);
        });
    });

    describe("7. Complete DEX Flow", function () {
        it("Simulating a real DEX usage scenario", async function () {
            console.log("\n  ========================================");
            console.log("  Complete DEX Flow Demo");
            console.log("  ========================================\n");

            // Step 1: User1 creates the pool
            console.log("  Step 1: User1 creates liquidity pool");
            await tokenA.connect(user1).approve(await dex.getAddress(), ethers.parseEther("100"));
            await tokenB.connect(user1).approve(await dex.getAddress(), ethers.parseEther("10000"));
            await dex.connect(user1).addLiquidity(
                ethers.parseEther("100"),
                ethers.parseEther("10000"),
                0,
                0
            );
            console.log("    Added 100 TKA + 10000 TKB");
            console.log("    Initial price: 1 TKA = 100 TKB\n");

            // Step 2: User2 trades
            console.log("  Step 2: User2 trades (buys TKB)");
            await tokenA.connect(user2).approve(await dex.getAddress(), ethers.parseEther("10"));
            const out1 = await dex.getAmountOut(ethers.parseEther("10"), await tokenA.getAddress());
            await dex.connect(user2).swap(await tokenA.getAddress(), ethers.parseEther("10"), 0, DEADLINE);
            console.log(`    Swapped 10 TKA for ${formatToken(out1)} TKB`);

            const price1 = await dex.getPrice();
            console.log(`    New price: 1 TKA = ${formatToken(price1.priceBPerA)} TKB\n`);

            // Step 3: User3 also adds liquidity
            console.log("  Step 3: User3 adds liquidity");
            const reserves1 = await dex.getReserves();
            const ratio = reserves1._reserveB * ethers.parseEther("50") / reserves1._reserveA;

            await tokenA.connect(user3).approve(await dex.getAddress(), ethers.parseEther("50"));
            await tokenB.connect(user3).approve(await dex.getAddress(), ratio);
            await dex.connect(user3).addLiquidity(
                ethers.parseEther("50"),
                ratio,
                0,
                0
            );
            console.log(`    Added 50 TKA + ${formatToken(ratio)} TKB`);
            console.log(`    User3 received LP Token\n`);

            // Step 4: More trades
            console.log("  Step 4: More trades generating fees");
            for (let i = 0; i < 3; i++) {
                await tokenA.connect(user2).approve(await dex.getAddress(), ethers.parseEther("5"));
                await dex.connect(user2).swap(await tokenA.getAddress(), ethers.parseEther("5"), 0, DEADLINE);
            }
            console.log("    User2 made 3 trades");
            console.log("    Fees accumulated in the pool\n");

            // Step 5: User1 removes liquidity
            console.log("  Step 5: User1 removes liquidity (earns fee revenue)");
            const lpBalance1 = await dex.balanceOf(user1.address);
            const balanceA1Before = await tokenA.balanceOf(user1.address);
            const balanceB1Before = await tokenB.balanceOf(user1.address);

            await dex.connect(user1).removeLiquidity(lpBalance1, 0, 0);

            const balanceA1After = await tokenA.balanceOf(user1.address);
            const balanceB1After = await tokenB.balanceOf(user1.address);

            const earnedA = balanceA1After - balanceA1Before;
            const earnedB = balanceB1After - balanceB1Before;

            console.log(`    Received ${formatToken(earnedA)} TKA`);
            console.log(`    Received ${formatToken(earnedB)} TKB`);
            console.log(`    Includes fee revenue\n`);

            // Final state
            console.log("  Final State");
            const finalReserves = await dex.getReserves();
            const finalPrice = await dex.getPrice();
            console.log(`    Pool: ${formatToken(finalReserves._reserveA)} TKA : ${formatToken(finalReserves._reserveB)} TKB`);
            console.log(`    Price: 1 TKA = ${formatToken(finalPrice.priceBPerA)} TKB`);

            console.log("\n  ========================================");
            console.log("  Complete flow demo finished");
            console.log("  ========================================\n");
        });
    });

    describe("8. Price Impact Tests (getPriceImpact)", function () {
        // Set up a standard pool before each test: 100 TKA / 10000 TKB
        // Implied price: 1 TKA = 100 TKB
        beforeEach(async function () {
            const amountA = ethers.parseEther("100");
            const amountB = ethers.parseEther("10000");
            await tokenA.connect(user1).approve(await dex.getAddress(), amountA);
            await tokenB.connect(user1).approve(await dex.getAddress(), amountB);
            await dex.connect(user1).addLiquidity(amountA, amountB, 0, 0);
        });

        it("Small trade price impact should be small (< 2%)", async function () {
            console.log("\n  === Small Trade Price Impact ===");

            // 1 TKA -> TKB, 1% of pool
            // Ideal output: 1 * 10000 / 100 = 100 TKB
            // Actual output: ~98.7 TKB (including fee + slippage)
            // Price impact ~128 basis points (1.28%)
            const amountIn = ethers.parseEther("1");
            const impact = await dex.getPriceImpact(amountIn, await tokenA.getAddress());

            console.log(`  Input 1 TKA, price impact: ${impact} basis points (${Number(impact) / 100}%)`);

            // Small trade impact should be between 0~200 basis points (0~2%)
            expect(impact).to.be.gt(0);
            expect(impact).to.be.lt(200);
        });

        it("Large trade price impact should be significantly larger (~9%)", async function () {
            console.log("\n  === Large Trade Price Impact ===");

            // 10 TKA -> TKB, 10% of pool
            // Ideal output: 10 * 10000 / 100 = 1000 TKB
            // Actual output: ~906 TKB
            // Price impact ~934 basis points (9.34%)
            const amountIn = ethers.parseEther("10");
            const impact = await dex.getPriceImpact(amountIn, await tokenA.getAddress());

            console.log(`  Input 10 TKA, price impact: ${impact} basis points (${Number(impact) / 100}%)`);

            // Large trade should be between 800~1100 basis points (8%~11%)
            expect(impact).to.be.gt(800);
            expect(impact).to.be.lt(1100);
        });

        it("Larger trade volume means larger price impact (monotonicity)", async function () {
            console.log("\n  === Price Impact Monotonicity Verification ===");

            const impact1 = await dex.getPriceImpact(
                ethers.parseEther("1"), await tokenA.getAddress()
            );
            const impact5 = await dex.getPriceImpact(
                ethers.parseEther("5"), await tokenA.getAddress()
            );
            const impact10 = await dex.getPriceImpact(
                ethers.parseEther("10"), await tokenA.getAddress()
            );

            console.log(`  1  TKA price impact: ${impact1}  basis points (${Number(impact1)  / 100}%)`);
            console.log(`  5  TKA price impact: ${impact5}  basis points (${Number(impact5)  / 100}%)`);
            console.log(`  10 TKA price impact: ${impact10} basis points (${Number(impact10) / 100}%)`);

            expect(impact1).to.be.lt(impact5);
            expect(impact5).to.be.lt(impact10);
        });

        it("Reverse trade (TKB -> TKA) can also calculate price impact", async function () {
            console.log("\n  === Reverse Trade Price Impact ===");

            // Use 1000 TKB to swap for TKA (10% of pool)
            const amountIn = ethers.parseEther("1000");
            const impact = await dex.getPriceImpact(amountIn, await tokenB.getAddress());

            console.log(`  Input 1000 TKB, price impact: ${impact} basis points (${Number(impact) / 100}%)`);

            expect(impact).to.be.gt(0);
            expect(impact).to.be.lt(10000); // Does not exceed 100%
        });

        it("Should revert when input amount is 0", async function () {
            await expect(
                dex.getPriceImpact(0, await tokenA.getAddress())
            ).to.be.revertedWith("Insufficient input amount");

            console.log("  Correctly reverted when amountIn = 0");
        });

        it("Should revert with invalid token address", async function () {
            await expect(
                dex.getPriceImpact(ethers.parseEther("1"), user1.address)
            ).to.be.revertedWith("Invalid token");

            console.log("  Correctly reverted with invalid token address");
        });

        it("Should revert with no liquidity", async function () {
            // Deploy a brand new DEX (no liquidity)
            const SimpleDEX = await ethers.getContractFactory("SimpleDEX");
            const emptyDex = await SimpleDEX.deploy(
                await tokenA.getAddress(),
                await tokenB.getAddress()
            );
            await emptyDex.waitForDeployment();

            await expect(
                emptyDex.getPriceImpact(ethers.parseEther("1"), await tokenA.getAddress())
            ).to.be.revertedWith("No liquidity");

            console.log("  Correctly reverted with no liquidity");
        });
    });

    describe("9. TWAP Price Oracle Tests", function () {
        // Helper function: advance blockchain time by N seconds
        async function increaseTime(seconds) {
            await ethers.provider.send("evm_increaseTime", [seconds]);
            await ethers.provider.send("evm_mine");
        }

        beforeEach(async function () {
            // Set up standard pool: 100 TKA / 10000 TKB (price 1 TKA = 100 TKB)
            const amountA = ethers.parseEther("100");
            const amountB = ethers.parseEther("10000");
            await tokenA.connect(user1).approve(await dex.getAddress(), amountA);
            await tokenB.connect(user1).approve(await dex.getAddress(), amountB);
            await dex.connect(user1).addLiquidity(amountA, amountB, 0, 0);
        });

        it("Should record initial timestamp after adding liquidity", async function () {
            const timestamp = await dex.blockTimestampLast();
            expect(timestamp).to.be.gt(0);
            console.log(`  Initial timestamp recorded: ${timestamp}`);
        });

        // Helper function: convert ethers.js v6 read-only Result to a plain object for passing as argument
        function toSnapshotObj(raw) {
            return {
                priceACumulative: raw.priceACumulative,
                priceBCumulative: raw.priceBCumulative,
                timestamp:        raw.timestamp
            };
        }

        it("getSnapshot can retrieve current cumulative price snapshot", async function () {
            // Let time pass, trigger an accumulation
            await increaseTime(3600); // 1 hour
            await tokenA.connect(user2).approve(await dex.getAddress(), ethers.parseEther("1"));
            await dex.connect(user2).swap(
                await tokenA.getAddress(), ethers.parseEther("1"), 0, DEADLINE
            );

            const snapshot = await dex.getSnapshot();
            expect(snapshot.priceACumulative).to.be.gt(0);
            expect(snapshot.priceBCumulative).to.be.gt(0);
            expect(snapshot.timestamp).to.be.gt(0);

            console.log(`  Snapshot retrieved successfully`);
            console.log(`    priceACumulative: ${snapshot.priceACumulative}`);
            console.log(`    timestamp: ${snapshot.timestamp}`);
        });

        it("TWAP should reflect the average price during the observation period", async function () {
            console.log("\n  === TWAP Calculation Demo ===");

            // 1. Record initial snapshot (price 1 TKA = 100 TKB)
            const snapshot1 = toSnapshotObj(await dex.getSnapshot());
            console.log(`  Snapshot 1: price 1 TKA = 100 TKB, time ${snapshot1.timestamp}`);

            // 2. Wait 1 hour (price unchanged)
            await increaseTime(3600);

            // 3. A large trade occurs, price changes to ~1 TKA = 82.7 TKB
            await tokenA.connect(user2).approve(await dex.getAddress(), ethers.parseEther("10"));
            await dex.connect(user2).swap(
                await tokenA.getAddress(), ethers.parseEther("10"), 0, DEADLINE
            );

            // 4. Take new snapshot (current price has changed)
            const snapshot2 = toSnapshotObj(await dex.getSnapshot());
            console.log(`  Snapshot 2 (1 hour later, after trade): time ${snapshot2.timestamp}`);

            // 5. Wait another 1 hour (new price maintained)
            await increaseTime(3600);

            // 6. Trigger a state update (let accumulation complete for the second hour)
            await tokenA.connect(user2).approve(await dex.getAddress(), ethers.parseEther("1"));
            await dex.connect(user2).swap(
                await tokenA.getAddress(), ethers.parseEther("1"), 0, DEADLINE
            );

            // 7. Calculate TWAP [snapshot1 -> now] (spans price change, ~2 hours)
            const twap1 = await dex.getTWAP(snapshot1);
            // 8. Calculate TWAP [snapshot2 -> now] (only 1 hour after change)
            const twap2 = await dex.getTWAP(snapshot2);

            const twap1Price = Number(twap1.twapA) / 1e18;
            const twap2Price = Number(twap2.twapA) / 1e18;

            console.log(`  TWAP (2 hours, spanning price change): 1 TKA = ${twap1Price.toFixed(4)} TKB`);
            console.log(`  TWAP (1 hour, only after change):      1 TKA = ${twap2Price.toFixed(4)} TKB`);
            console.log(`  Interpretation: shorter and more recent observation window means TWAP is closer to current price`);

            // 2-hour window TWAP should be between 100 (initial) and current price
            // 1-hour window (after change) TWAP should be closer to current price (lower)
            expect(twap1Price).to.be.gt(twap2Price); // Old average > new average (initial price pulls up the average)
            expect(twap1Price).to.be.lt(100.1);      // Does not exceed initial price
            expect(twap2Price).to.be.gt(80);          // Not lower than extreme case
        });

        it("Spot price can be manipulated in a single transaction, TWAP cannot", async function () {
            console.log("\n  === Flash Loan Attack Simulation ===");

            // Record initial TWAP snapshot
            const snapshotBefore = toSnapshotObj(await dex.getSnapshot());

            // Simulate "flash loan attack": use large funds to pump price within same block
            // Use 80 TKA (80% of pool) to pump TKB price
            await tokenA.connect(user2).approve(await dex.getAddress(), ethers.parseEther("80"));
            await dex.connect(user2).swap(
                await tokenA.getAddress(), ethers.parseEther("80"), 0, DEADLINE
            );

            // Check spot price (has been manipulated)
            const manipulatedPrice = await dex.getPrice();
            const manipulatedPriceNum = Number(manipulatedPrice.priceBPerA) / 1e18;

            // Within the same block, TWAP snapshot timestamp hasn't changed, cannot immediately compute TWAP (time must elapse)
            // Wait very short time (1 second)
            await increaseTime(1);
            await tokenA.connect(user1).approve(await dex.getAddress(), ethers.parseEther("0"));
            // Trigger a harmless view call to update snapshot
            const snapshotAfter = toSnapshotObj(await dex.getSnapshot());

            // Spot price difference verification
            console.log(`  Pre-manipulation price: 1 TKA = 100 TKB`);
            console.log(`  Post-manipulation spot price: 1 TKA = ${manipulatedPriceNum.toFixed(2)} TKB`);
            console.log(`  TWAP window is very short (1 second), accumulation is nearly 0, no arbitrage profit possible`);

            // Spot price should change dramatically (large buy makes TKB scarce, TKA purchasing power drops)
            expect(manipulatedPriceNum).to.be.lt(50); // Large impact, price drops significantly
            // TWAP snapshot cumulative value increase is very small (only 1 second)
            const cumulativeDiff = snapshotAfter.priceACumulative - snapshotBefore.priceACumulative;
            console.log(`  1-second cumulative price difference: ${cumulativeDiff} (very small relative to historical data)`);
        });

        it("getTWAP should revert when no time has elapsed", async function () {
            // Directly call getTWAP with current snapshot, time difference is 0
            const snapshot = toSnapshotObj(await dex.getSnapshot());
            await expect(
                dex.getTWAP(snapshot)
            ).to.be.revertedWith("TWAP: no time elapsed");
            console.log("  Correctly reverted when time difference is 0");
        });
    });

    describe("10. Edge Cases and Security Tests", function () {
        it("Cannot swap with 0 amount", async function () {
            await expect(
                dex.connect(user1).swap(await tokenA.getAddress(), 0, 0, DEADLINE)
            ).to.be.revertedWith("Insufficient input amount");
        });

        it("Cannot use invalid token address", async function () {
            await expect(
                dex.connect(user1).swap(user1.address, ethers.parseEther("1"), 0, DEADLINE)
            ).to.be.revertedWith("Invalid token");
        });

        it("Cannot swap without liquidity", async function () {
            await tokenA.connect(user1).approve(await dex.getAddress(), ethers.parseEther("1"));

            await expect(
                dex.connect(user1).swap(await tokenA.getAddress(), ethers.parseEther("1"), 0, DEADLINE)
            ).to.be.revertedWith("Insufficient liquidity");
        });

        it("Cannot remove more liquidity than owned", async function () {
            await expect(
                dex.connect(user1).removeLiquidity(ethers.parseEther("1"), 0, 0)
            ).to.be.reverted;
        });
    });

    // ================================================================
    //  11. Emergency Pause Functionality Tests
    // ================================================================
    describe("11. Emergency Pause Functionality Tests", function () {
        beforeEach(async function () {
            // Add liquidity
            await tokenA.connect(user1).approve(await dex.getAddress(), ethers.parseEther("100"));
            await tokenB.connect(user1).approve(await dex.getAddress(), ethers.parseEther("10000"));
            await dex.connect(user1).addLiquidity(
                ethers.parseEther("100"),
                ethers.parseEther("10000"),
                0,
                0
            );
        });

        it("Only owner can pause the contract", async function () {
            await expect(
                dex.connect(user1).pause()
            ).to.be.revertedWithCustomError(dex, "OwnableUnauthorizedAccount");

            // Owner can pause
            await expect(dex.connect(owner).pause())
                .to.emit(dex, "Paused")
                .withArgs(owner.address);
        });

        it("Cannot trade after pausing", async function () {
            // Pause the contract
            await dex.connect(owner).pause();

            // Attempt to swap
            await tokenA.connect(user2).approve(await dex.getAddress(), ethers.parseEther("10"));
            await expect(
                dex.connect(user2).swap(
                    await tokenA.getAddress(),
                    ethers.parseEther("10"),
                    0,
                    DEADLINE
                )
            ).to.be.revertedWithCustomError(dex, "EnforcedPause");
        });

        it("Cannot add liquidity after pausing", async function () {
            await dex.connect(owner).pause();

            await tokenA.connect(user2).approve(await dex.getAddress(), ethers.parseEther("10"));
            await tokenB.connect(user2).approve(await dex.getAddress(), ethers.parseEther("1000"));

            await expect(
                dex.connect(user2).addLiquidity(
                    ethers.parseEther("10"),
                    ethers.parseEther("1000"),
                    0,
                    0
                )
            ).to.be.revertedWithCustomError(dex, "EnforcedPause");
        });

        it("Cannot remove liquidity (normal function) after pausing", async function () {
            await dex.connect(owner).pause();

            await expect(
                dex.connect(user1).removeLiquidity(
                    ethers.parseEther("100"),
                    0,
                    0
                )
            ).to.be.revertedWithCustomError(dex, "EnforcedPause");
        });

        it("Can still use emergencyWithdraw to extract liquidity after pausing", async function () {
            // Get user balance
            const lpBalance = await dex.balanceOf(user1.address);
            expect(lpBalance).to.be.gt(0);

            const tokenABefore = await tokenA.balanceOf(user1.address);
            const tokenBBefore = await tokenB.balanceOf(user1.address);

            // Pause the contract
            await dex.connect(owner).pause();

            // Use emergency withdraw
            await dex.connect(user1).emergencyWithdraw(lpBalance);

            // Verify tokens were returned
            const tokenAAfter = await tokenA.balanceOf(user1.address);
            const tokenBAfter = await tokenB.balanceOf(user1.address);

            expect(tokenAAfter).to.be.gt(tokenABefore);
            expect(tokenBAfter).to.be.gt(tokenBBefore);

            // LP Token has been burned
            expect(await dex.balanceOf(user1.address)).to.equal(0);
        });

        it("Can unpause the contract", async function () {
            // Pause
            await dex.connect(owner).pause();
            expect(await dex.paused()).to.be.true;

            // Unpause
            await expect(dex.connect(owner).unpause())
                .to.emit(dex, "Unpaused")
                .withArgs(owner.address);

            expect(await dex.paused()).to.be.false;

            // After unpausing, normal trading resumes
            await tokenA.connect(user2).approve(await dex.getAddress(), ethers.parseEther("10"));
            await expect(
                dex.connect(user2).swap(
                    await tokenA.getAddress(),
                    ethers.parseEther("10"),
                    0,
                    DEADLINE
                )
            ).to.not.be.reverted;
        });

        it("Only owner can unpause the contract", async function () {
            await dex.connect(owner).pause();

            await expect(
                dex.connect(user1).unpause()
            ).to.be.revertedWithCustomError(dex, "OwnableUnauthorizedAccount");
        });

        it("Simulating emergency: pause contract after discovering attack", async function () {
            console.log("\n  Simulating attack scenario:");

            // Normal trade
            await tokenA.connect(user2).approve(await dex.getAddress(), ethers.parseEther("10"));
            await dex.connect(user2).swap(
                await tokenA.getAddress(),
                ethers.parseEther("10"),
                0,
                DEADLINE
            );
            console.log("  User2 traded normally: 10 TKA -> TKB");

            // "Discovered attack" - owner pauses the contract
            console.log("  Owner discovered potential vulnerability, pausing contract...");
            await dex.connect(owner).pause();

            // Attacker attempts to continue trading, fails
            await tokenA.connect(user3).approve(await dex.getAddress(), ethers.parseEther("100"));
            await expect(
                dex.connect(user3).swap(
                    await tokenA.getAddress(),
                    ethers.parseEther("100"),
                    0,
                    DEADLINE
                )
            ).to.be.revertedWithCustomError(dex, "EnforcedPause");
            console.log("  Attack blocked! Contract is paused");

            // LP can safely extract liquidity
            console.log("  LP users can safely extract liquidity...");
            const lpBalance = await dex.balanceOf(user1.address);
            await dex.connect(user1).emergencyWithdraw(lpBalance);
            console.log("  LP liquidity safely extracted");

            // After vulnerability fix, unpause the contract
            console.log("  Vulnerability fixed, unpausing contract...");
            await dex.connect(owner).unpause();
            console.log("  Contract unpaused, trading can resume normally");
        });
    });

    // ================================================================
    //  12. Protocol Fee Tests
    // ================================================================
    describe("12. Protocol Fee Tests", function () {
        beforeEach(async function () {
            // Add liquidity
            await tokenA.connect(user1).approve(await dex.getAddress(), ethers.parseEther("100"));
            await tokenB.connect(user1).approve(await dex.getAddress(), ethers.parseEther("10000"));
            await dex.connect(user1).addLiquidity(
                ethers.parseEther("100"),
                ethers.parseEther("10000"),
                0,
                0
            );
        });

        it("Initial fee recipient is the owner", async function () {
            expect(await dex.feeRecipient()).to.equal(owner.address);
        });

        it("Only owner can change fee recipient address", async function () {
            await expect(
                dex.connect(user1).setFeeRecipient(user2.address)
            ).to.be.revertedWithCustomError(dex, "OwnableUnauthorizedAccount");

            // Owner can change
            await expect(dex.connect(owner).setFeeRecipient(user2.address))
                .to.emit(dex, "FeeRecipientUpdated")
                .withArgs(owner.address, user2.address);

            expect(await dex.feeRecipient()).to.equal(user2.address);
        });

        it("Cannot set fee recipient to zero address", async function () {
            await expect(
                dex.connect(owner).setFeeRecipient(ethers.ZeroAddress)
            ).to.be.revertedWith("Invalid recipient");
        });

        it("Protocol fees accumulate after trades", async function () {
            // Record protocol fees before trades (some may have accumulated during liquidity addition)
            let [, feeBBefore] = await dex.getProtocolFee();

            // Execute some trades
            await tokenA.connect(user2).approve(await dex.getAddress(), ethers.parseEther("10"));
            await dex.connect(user2).swap(
                await tokenA.getAddress(),
                ethers.parseEther("10"),
                0,
                DEADLINE
            );

            // Check protocol fees (should have new accumulation)
            let [, feeBAfter] = await dex.getProtocolFee();

            // Protocol fees should have increased (swapping TKA for TKB accumulates TKB protocol fee)
            expect(feeBAfter).to.be.gt(feeBBefore);
            console.log(`  Protocol fee increase: ${formatToken(feeBAfter - feeBBefore)} TKB`);
        });

        it("Only owner or fee recipient can withdraw protocol fees", async function () {
            // Make a trade to generate fees first
            await tokenA.connect(user2).approve(await dex.getAddress(), ethers.parseEther("10"));
            await dex.connect(user2).swap(
                await tokenA.getAddress(),
                ethers.parseEther("10"),
                0,
                DEADLINE
            );

            // Regular user cannot withdraw
            await expect(
                dex.connect(user1).withdrawProtocolFee()
            ).to.be.revertedWith("Not authorized");

            // Fee recipient (owner) can withdraw
            const [, feeB] = await dex.getProtocolFee();
            const balanceBefore = await tokenB.balanceOf(owner.address);

            await expect(dex.connect(owner).withdrawProtocolFee())
                .to.emit(dex, "ProtocolFeeWithdrawn");

            // Verify fees transferred to owner's account
            const balanceAfter = await tokenB.balanceOf(owner.address);
            expect(balanceAfter - balanceBefore).to.equal(feeB);

            // Protocol fees should be zero after withdrawal
            const [newFeeA, newFeeB] = await dex.getProtocolFee();
            expect(newFeeA).to.equal(0);
            expect(newFeeB).to.equal(0);
        });

        it("Cannot withdraw when there are no protocol fees", async function () {
            // First withdraw all existing fees
            const [feeA, feeB] = await dex.getProtocolFee();
            if (feeA > 0 || feeB > 0) {
                await dex.connect(owner).withdrawProtocolFee();
            }

            // Now there should be no fees, attempting to withdraw again should fail
            await expect(
                dex.connect(owner).withdrawProtocolFee()
            ).to.be.revertedWith("No fees to withdraw");
        });

        it("Fee recipient can also withdraw protocol fees", async function () {
            // Change fee recipient to user2
            await dex.connect(owner).setFeeRecipient(user2.address);

            // Make a trade to generate fees
            await tokenA.connect(user2).approve(await dex.getAddress(), ethers.parseEther("10"));
            await dex.connect(user2).swap(
                await tokenA.getAddress(),
                ethers.parseEther("10"),
                0,
                DEADLINE
            );

            // user2 (fee recipient) can withdraw
            const balanceBefore = await tokenB.balanceOf(user2.address);
            await dex.connect(user2).withdrawProtocolFee();
            const balanceAfter = await tokenB.balanceOf(user2.address);

            expect(balanceAfter).to.be.gt(balanceBefore);
        });

        it("Simulating protocol revenue scenario", async function () {
            console.log("\n  Simulating protocol revenue scenario:");

            // Multiple trades
            const trades = [
                { user: user2, amount: ethers.parseEther("10") },
                { user: user3, amount: ethers.parseEther("20") },
                { user: user2, amount: ethers.parseEther("15") },
            ];

            for (const trade of trades) {
                await tokenA.connect(trade.user).approve(await dex.getAddress(), trade.amount);
                await dex.connect(trade.user).swap(
                    await tokenA.getAddress(),
                    trade.amount,
                    0,
                    DEADLINE
                );
                console.log(`  ${trade.user === user2 ? "user2" : "user3"} traded: ${formatToken(trade.amount)} TKA`);
            }

            // Check accumulated protocol fees
            const [, feeB] = await dex.getProtocolFee();
            console.log(`  Protocol fees accumulated: ${formatToken(feeB)} TKB`);

            // Protocol withdraws fees
            const balanceBefore = await tokenB.balanceOf(owner.address);
            await dex.connect(owner).withdrawProtocolFee();
            const balanceAfter = await tokenB.balanceOf(owner.address);

            console.log(`  Protocol revenue: ${formatToken(balanceAfter - balanceBefore)} TKB`);
            console.log(`  This revenue can support ongoing protocol development and operations`);
        });

        it("Bidirectional trades both accumulate protocol fees", async function () {
            // TKA -> TKB
            await tokenA.connect(user2).approve(await dex.getAddress(), ethers.parseEther("10"));
            await dex.connect(user2).swap(
                await tokenA.getAddress(),
                ethers.parseEther("10"),
                0,
                DEADLINE
            );

            // TKB -> TKA
            await tokenB.connect(user3).approve(await dex.getAddress(), ethers.parseEther("1000"));
            await dex.connect(user3).swap(
                await tokenB.getAddress(),
                ethers.parseEther("1000"),
                0,
                DEADLINE
            );

            // Both directions should accumulate protocol fees
            const [feeA, feeB] = await dex.getProtocolFee();
            console.log(`  TKA protocol fee: ${formatToken(feeA)}`);
            console.log(`  TKB protocol fee: ${formatToken(feeB)}`);

            // Both direction fees should be greater than 0
            expect(feeA).to.be.gt(0);
            expect(feeB).to.be.gt(0);
        });
    });
});
