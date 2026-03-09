const { expect } = require("chai");
const { ethers } = require("hardhat");
const { time } = require("@nomicfoundation/hardhat-network-helpers");

describe("LiquidityMining Liquidity Mining Tests", function () {
    let liquidityMining;
    let tokenA, tokenB, rewardToken;
    let owner, user1, user2, user3;

    const INITIAL_SUPPLY = ethers.parseEther("10000"); // 10000 tokens
    const REWARD_RATE = ethers.parseEther("1"); // 1 reward token per second

    beforeEach(async function () {
        [owner, user1, user2, user3] = await ethers.getSigners();

        // Deploy three ERC20 tokens
        const Token = await ethers.getContractFactory("MyToken");

        tokenA = await Token.deploy(INITIAL_SUPPLY);
        await tokenA.waitForDeployment();

        tokenB = await Token.deploy(INITIAL_SUPPLY);
        await tokenB.waitForDeployment();

        rewardToken = await Token.deploy(INITIAL_SUPPLY);
        await rewardToken.waitForDeployment();

        // Deploy liquidity mining contract
        const LiquidityMining = await ethers.getContractFactory("LiquidityMining");
        liquidityMining = await LiquidityMining.deploy(
            await tokenA.getAddress(),
            await tokenB.getAddress(),
            await rewardToken.getAddress(),
            REWARD_RATE
        );
        await liquidityMining.waitForDeployment();

        // Distribute tokens to users
        await tokenA.transfer(user1.address, ethers.parseEther("1000"));
        await tokenA.transfer(user2.address, ethers.parseEther("1000"));
        await tokenA.transfer(user3.address, ethers.parseEther("1000"));

        await tokenB.transfer(user1.address, ethers.parseEther("1000"));
        await tokenB.transfer(user2.address, ethers.parseEther("1000"));
        await tokenB.transfer(user3.address, ethers.parseEther("1000"));

        // Transfer reward tokens to the liquidity mining contract
        await rewardToken.transfer(await liquidityMining.getAddress(), ethers.parseEther("5000"));

        console.log("Liquidity mining contract and tokens deployed");
    });

    describe("Contract Deployment", function () {
        it("Should correctly set the owner", async function () {
            expect(await liquidityMining.owner()).to.equal(owner.address);
            console.log("  Owner set correctly");
        });

        it("Should correctly set token addresses", async function () {
            expect(await liquidityMining.tokenA()).to.equal(await tokenA.getAddress());
            expect(await liquidityMining.tokenB()).to.equal(await tokenB.getAddress());
            expect(await liquidityMining.rewardToken()).to.equal(await rewardToken.getAddress());
            console.log("  Token addresses set correctly");
        });

        it("Should correctly set reward rate", async function () {
            expect(await liquidityMining.rewardRate()).to.equal(REWARD_RATE);
            console.log("  Reward rate set correctly");
        });
    });

    describe("Adding Liquidity", function () {
        it("User should be able to add liquidity", async function () {
            const amountA = ethers.parseEther("100");
            const amountB = ethers.parseEther("200");

            // User approves
            await tokenA.connect(user1).approve(await liquidityMining.getAddress(), amountA);
            await tokenB.connect(user1).approve(await liquidityMining.getAddress(), amountB);

            // Add liquidity
            await expect(
                liquidityMining.connect(user1).addLiquidity(amountA, amountB)
            ).to.emit(liquidityMining, "LiquidityAdded")
             .withArgs(user1.address, amountA, amountB);

            // Verify total liquidity
            expect(await liquidityMining.totalLiquidityA()).to.equal(amountA);
            expect(await liquidityMining.totalLiquidityB()).to.equal(amountB);

            // Verify user info
            const userInfo = await liquidityMining.getUserInfo(user1.address);
            expect(userInfo.liquidityA).to.equal(amountA);
            expect(userInfo.liquidityB).to.equal(amountB);

            console.log("  User successfully added liquidity");
        });

        it("Cannot add 0 amount of liquidity", async function () {
            await expect(
                liquidityMining.connect(user1).addLiquidity(0, ethers.parseEther("100"))
            ).to.be.revertedWith("Amounts must be greater than 0");

            console.log("  Correctly rejected 0 amount");
        });

        it("User can add liquidity multiple times", async function () {
            const amount = ethers.parseEther("100");

            // First addition
            await tokenA.connect(user1).approve(await liquidityMining.getAddress(), amount);
            await tokenB.connect(user1).approve(await liquidityMining.getAddress(), amount);
            await liquidityMining.connect(user1).addLiquidity(amount, amount);

            // Wait some time
            await time.increase(60); // 60 seconds

            // Second addition
            await tokenA.connect(user1).approve(await liquidityMining.getAddress(), amount);
            await tokenB.connect(user1).approve(await liquidityMining.getAddress(), amount);
            await liquidityMining.connect(user1).addLiquidity(amount, amount);

            // Verify total liquidity
            const userInfo = await liquidityMining.getUserInfo(user1.address);
            expect(userInfo.liquidityA).to.equal(amount * 2n);
            expect(userInfo.liquidityB).to.equal(amount * 2n);

            console.log("  User can add liquidity multiple times");
        });
    });

    describe("Reward Calculation", function () {
        beforeEach(async function () {
            // user1 adds liquidity
            const amount = ethers.parseEther("100");
            await tokenA.connect(user1).approve(await liquidityMining.getAddress(), amount);
            await tokenB.connect(user1).approve(await liquidityMining.getAddress(), amount);
            await liquidityMining.connect(user1).addLiquidity(amount, amount);
        });

        it("Rewards should grow linearly over time", async function () {
            // Wait 60 seconds
            await time.increase(60);

            const reward1 = await liquidityMining.calculateReward(user1.address);
            expect(reward1).to.be.gt(0);

            // Wait another 60 seconds
            await time.increase(60);

            const reward2 = await liquidityMining.calculateReward(user1.address);
            expect(reward2).to.be.gt(reward1);

            // reward2 should be approximately 2x reward1
            expect(reward2).to.be.closeTo(reward1 * 2n, reward1 / 10n); // Allow 10% margin

            console.log(`  60s reward: ${ethers.formatEther(reward1)} tokens`);
            console.log(`  120s reward: ${ethers.formatEther(reward2)} tokens`);
        });

        it("Multiple users receive rewards proportional to their liquidity", async function () {
            // user2 adds 200 tokens (2x user1)
            const amount2 = ethers.parseEther("200");
            await tokenA.connect(user2).approve(await liquidityMining.getAddress(), amount2);
            await tokenB.connect(user2).approve(await liquidityMining.getAddress(), amount2);
            await liquidityMining.connect(user2).addLiquidity(amount2, amount2);

            // Wait some time
            await time.increase(120);

            const reward1 = await liquidityMining.calculateReward(user1.address);
            const reward2 = await liquidityMining.calculateReward(user2.address);

            // user2's reward should be 2x user1's (since liquidity is 2x)
            expect(reward2).to.be.closeTo(reward1 * 2n, reward1 / 10n);

            console.log(`  user1 reward: ${ethers.formatEther(reward1)} tokens`);
            console.log(`  user2 reward: ${ethers.formatEther(reward2)} tokens`);
        });

        it("User without liquidity has 0 reward", async function () {
            const reward = await liquidityMining.calculateReward(user3.address);
            expect(reward).to.equal(0);

            console.log("  User without liquidity has 0 reward");
        });
    });

    describe("Claiming Rewards", function () {
        beforeEach(async function () {
            // user1 adds liquidity
            const amount = ethers.parseEther("100");
            await tokenA.connect(user1).approve(await liquidityMining.getAddress(), amount);
            await tokenB.connect(user1).approve(await liquidityMining.getAddress(), amount);
            await liquidityMining.connect(user1).addLiquidity(amount, amount);
        });

        it("User should be able to claim rewards", async function () {
            // Wait some time
            await time.increase(120);

            const balanceBefore = await rewardToken.balanceOf(user1.address);

            // Claim rewards
            const tx = await liquidityMining.connect(user1).claimReward();
            await tx.wait();

            const balanceAfter = await rewardToken.balanceOf(user1.address);
            const actualReward = balanceAfter - balanceBefore;

            // Expect approximately 120 tokens (120 seconds x 1 token/second)
            // Allow 2 tokens margin (since transaction execution takes time)
            expect(actualReward).to.be.closeTo(
                ethers.parseEther("120"),
                ethers.parseEther("2")
            );

            // After claiming, pending reward should be 0 (or close to 0)
            const rewardAfter = await liquidityMining.calculateReward(user1.address);
            expect(rewardAfter).to.be.lt(ethers.parseEther("1")); // Less than 1 token

            console.log(`  Successfully claimed ${ethers.formatEther(actualReward)} reward tokens`);
        });

        it("Reward should be very small immediately after adding liquidity", async function () {
            // Just added liquidity, immediately check reward should be very small
            const reward = await liquidityMining.calculateReward(user1.address);

            // Due to block time, there may be a tiny reward (< 2 tokens)
            expect(reward).to.be.lt(ethers.parseEther("2"));

            console.log(`  Reward immediately after adding liquidity: ${ethers.formatEther(reward)} tokens (very small)`);
        });

        it("Can claim rewards multiple times", async function () {
            // First claim
            await time.increase(60);
            await liquidityMining.connect(user1).claimReward();

            // Second claim
            await time.increase(60);
            const reward2 = await liquidityMining.calculateReward(user1.address);
            expect(reward2).to.be.gt(0);

            await liquidityMining.connect(user1).claimReward();

            // Verify cumulative claims
            const userInfo = await liquidityMining.getUserInfo(user1.address);
            expect(userInfo.totalClaimed).to.be.gt(0);

            console.log(`  Cumulative claimed: ${ethers.formatEther(userInfo.totalClaimed)} tokens`);
        });
    });

    describe("Removing Liquidity", function () {
        beforeEach(async function () {
            // user1 adds liquidity
            const amount = ethers.parseEther("100");
            await tokenA.connect(user1).approve(await liquidityMining.getAddress(), amount);
            await tokenB.connect(user1).approve(await liquidityMining.getAddress(), amount);
            await liquidityMining.connect(user1).addLiquidity(amount, amount);
        });

        it("User should be able to remove liquidity", async function () {
            const amount = ethers.parseEther("50");

            const balanceABefore = await tokenA.balanceOf(user1.address);
            const balanceBBefore = await tokenB.balanceOf(user1.address);

            // Remove liquidity
            await expect(
                liquidityMining.connect(user1).removeLiquidity(amount, amount)
            ).to.emit(liquidityMining, "LiquidityRemoved")
             .withArgs(user1.address, amount, amount);

            const balanceAAfter = await tokenA.balanceOf(user1.address);
            const balanceBAfter = await tokenB.balanceOf(user1.address);

            expect(balanceAAfter - balanceABefore).to.equal(amount);
            expect(balanceBAfter - balanceBBefore).to.equal(amount);

            // Verify remaining liquidity
            const userInfo = await liquidityMining.getUserInfo(user1.address);
            expect(userInfo.liquidityA).to.equal(ethers.parseEther("50"));

            console.log("  Successfully removed liquidity");
        });

        it("Rewards are automatically claimed when removing liquidity", async function () {
            // Wait some time
            await time.increase(120);

            const rewardBalanceBefore = await rewardToken.balanceOf(user1.address);

            // Remove liquidity
            await liquidityMining.connect(user1).removeLiquidity(
                ethers.parseEther("50"),
                ethers.parseEther("50")
            );

            const rewardBalanceAfter = await rewardToken.balanceOf(user1.address);
            const actualReward = rewardBalanceAfter - rewardBalanceBefore;

            // Expect approximately 120 tokens, allow 2 tokens margin
            expect(actualReward).to.be.closeTo(
                ethers.parseEther("120"),
                ethers.parseEther("2")
            );

            console.log(`  Automatically claimed ${ethers.formatEther(actualReward)} reward tokens`);
        });

        it("Cannot remove more liquidity than owned", async function () {
            await expect(
                liquidityMining.connect(user1).removeLiquidity(
                    ethers.parseEther("200"),
                    ethers.parseEther("200")
                )
            ).to.be.revertedWith("Insufficient liquidity A");

            console.log("  Correctly rejected over-withdrawal");
        });

        it("Can remove all liquidity", async function () {
            await liquidityMining.connect(user1).removeLiquidity(
                ethers.parseEther("100"),
                ethers.parseEther("100")
            );

            const userInfo = await liquidityMining.getUserInfo(user1.address);
            expect(userInfo.liquidityA).to.equal(0);
            expect(userInfo.liquidityB).to.equal(0);

            console.log("  Successfully removed all liquidity");
        });
    });

    describe("Complete Flow Test", function () {
        it("Complete liquidity mining flow", async function () {
            console.log("\n  === Starting complete flow test ===");

            // 1. user1 and user2 add liquidity
            const amount1 = ethers.parseEther("100");
            const amount2 = ethers.parseEther("200");

            await tokenA.connect(user1).approve(await liquidityMining.getAddress(), amount1);
            await tokenB.connect(user1).approve(await liquidityMining.getAddress(), amount1);
            await liquidityMining.connect(user1).addLiquidity(amount1, amount1);
            console.log("  1. user1 added 100 liquidity");

            await tokenA.connect(user2).approve(await liquidityMining.getAddress(), amount2);
            await tokenB.connect(user2).approve(await liquidityMining.getAddress(), amount2);
            await liquidityMining.connect(user2).addLiquidity(amount2, amount2);
            console.log("  2. user2 added 200 liquidity");

            // 2. Wait some time
            await time.increase(120);
            console.log("  3. Waited 120 seconds");

            // 3. Check rewards
            const reward1 = await liquidityMining.calculateReward(user1.address);
            const reward2 = await liquidityMining.calculateReward(user2.address);
            console.log(`  4. user1 pending: ${ethers.formatEther(reward1)} tokens`);
            console.log(`  5. user2 pending: ${ethers.formatEther(reward2)} tokens`);

            // 4. Claim rewards
            await liquidityMining.connect(user1).claimReward();
            await liquidityMining.connect(user2).claimReward();
            console.log("  6. Both users claimed rewards");

            // 5. Wait more time
            await time.increase(120);
            console.log("  7. Waited another 120 seconds");

            // 6. user1 removes partial liquidity
            await liquidityMining.connect(user1).removeLiquidity(
                ethers.parseEther("50"),
                ethers.parseEther("50")
            );
            console.log("  8. user1 removed 50 liquidity");

            // 7. Verify final state
            const finalInfo1 = await liquidityMining.getUserInfo(user1.address);
            const finalInfo2 = await liquidityMining.getUserInfo(user2.address);

            expect(finalInfo1.liquidityA).to.equal(ethers.parseEther("50"));
            expect(finalInfo2.liquidityA).to.equal(ethers.parseEther("200"));
            expect(finalInfo1.totalClaimed).to.be.gt(0);
            expect(finalInfo2.totalClaimed).to.be.gt(0);

            console.log(`  9. user1 remaining liquidity: ${ethers.formatEther(finalInfo1.liquidityA)}`);
            console.log(`  10. user2 remaining liquidity: ${ethers.formatEther(finalInfo2.liquidityA)}`);
            console.log(`  user1 total claimed: ${ethers.formatEther(finalInfo1.totalClaimed)} tokens`);
            console.log(`  user2 total claimed: ${ethers.formatEther(finalInfo2.totalClaimed)} tokens`);
            console.log("  === Complete flow test passed ===\n");
        });
    });
});
