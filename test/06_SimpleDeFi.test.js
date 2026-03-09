const { expect } = require("chai");
const { ethers } = require("hardhat");
const { time } = require("@nomicfoundation/hardhat-network-helpers");

/**
 * SimpleDeFi Contract Tests
 *
 * Testing points:
 * 1. ETH staking
 * 2. Reward calculation
 * 3. Reward claiming
 * 4. Withdrawing stakes
 * 5. Time lock
 */
describe("SimpleDeFi DeFi Staking Pool Tests", function () {
    let defi;
    let owner;
    let user1;
    let user2;
    let user3;

    beforeEach(async function () {
        [owner, user1, user2, user3] = await ethers.getSigners();

        const SimpleDeFi = await ethers.getContractFactory("SimpleDeFi");
        defi = await SimpleDeFi.deploy();
        await defi.waitForDeployment();

        // Inject funds into the contract for paying rewards
        await defi.fundContract({ value: ethers.parseEther("100") });

        console.log("SimpleDeFi contract deployed and funded with 100 ETH");
    });

    describe("Staking Functionality", function () {
        it("User can stake ETH", async function () {
            const stakeAmount = ethers.parseEther("1");

            await expect(
                defi.connect(user1).stake({ value: stakeAmount })
            ).to.emit(defi, "Staked")
              .withArgs(user1.address, stakeAmount);

            const stakeInfo = await defi.getStakeInfo(user1.address);
            expect(stakeInfo.amount).to.equal(stakeAmount);
            console.log("  Staking successful");
        });

        it("Cannot stake 0 ETH", async function () {
            await expect(
                defi.connect(user1).stake({ value: 0 })
            ).to.be.revertedWith("Cannot stake 0 ETH");
            console.log("  Cannot stake 0 ETH");
        });

        it("Staking should increase total staked amount", async function () {
            const amount1 = ethers.parseEther("1");
            const amount2 = ethers.parseEther("2");

            await defi.connect(user1).stake({ value: amount1 });
            await defi.connect(user2).stake({ value: amount2 });

            const totalStaked = await defi.totalStaked();
            expect(totalStaked).to.equal(amount1 + amount2);
            console.log("  Total staked amount is correct");
        });

        it("User can stake multiple times", async function () {
            await defi.connect(user1).stake({ value: ethers.parseEther("1") });
            await defi.connect(user1).stake({ value: ethers.parseEther("0.5") });

            const stakeInfo = await defi.getStakeInfo(user1.address);
            expect(stakeInfo.amount).to.equal(ethers.parseEther("1.5"));
            console.log("  Multiple stakes accumulate correctly");
        });

        it("Staking should record the timestamp", async function () {
            await defi.connect(user1).stake({ value: ethers.parseEther("1") });

            const stakeInfo = await defi.getStakeInfo(user1.address);
            const currentTime = await time.latest();

            expect(stakeInfo.timestamp).to.be.closeTo(BigInt(currentTime), 2n);
            console.log("  Timestamp recorded correctly");
        });
    });

    describe("Reward Calculation", function () {
        beforeEach(async function () {
            await defi.connect(user1).stake({ value: ethers.parseEther("10") });
        });

        it("Reward should be 0 immediately after staking", async function () {
            const stakeInfo = await defi.getStakeInfo(user1.address);
            expect(stakeInfo.pendingReward).to.equal(0);
            console.log("  Initial reward is 0");
        });

        it("Reward should accrue over time", async function () {
            // Fast-forward 1 day
            await time.increase(86400);

            const stakeInfo = await defi.getStakeInfo(user1.address);
            expect(stakeInfo.pendingReward).to.be.gt(0);
            console.log(`  Reward after 1 day: ${ethers.formatEther(stakeInfo.pendingReward)} ETH`);
        });

        it("Longer staking duration yields more rewards", async function () {
            // Reward after 1 day
            await time.increase(86400);
            const reward1Day = await defi.calculateReward(user1.address);

            // 1 more day (2 days total)
            await time.increase(86400);
            const reward2Days = await defi.calculateReward(user1.address);

            expect(reward2Days).to.be.gt(reward1Day);
            console.log(`  1-day reward: ${ethers.formatEther(reward1Day)} ETH`);
            console.log(`  2-day reward: ${ethers.formatEther(reward2Days)} ETH`);
        });

        it("Higher staking amount yields more rewards", async function () {
            await defi.connect(user2).stake({ value: ethers.parseEther("20") });

            await time.increase(86400);

            const reward1 = await defi.calculateReward(user1.address); // 10 ETH
            const reward2 = await defi.calculateReward(user2.address); // 20 ETH

            expect(reward2).to.be.gt(reward1);
            console.log(`  10 ETH staking reward: ${ethers.formatEther(reward1)} ETH`);
            console.log(`  20 ETH staking reward: ${ethers.formatEther(reward2)} ETH`);
        });

        it("Non-staked user reward is 0", async function () {
            const reward = await defi.calculateReward(user2.address);
            expect(reward).to.equal(0);
            console.log("  Non-staked user reward is 0");
        });
    });

    describe("Reward Claiming", function () {
        beforeEach(async function () {
            await defi.connect(user1).stake({ value: ethers.parseEther("10") });
            await time.increase(86400); // Fast-forward 1 day
        });

        it("User can claim rewards", async function () {
            const balanceBefore = await ethers.provider.getBalance(user1.address);
            const pendingReward = await defi.calculateReward(user1.address);

            const tx = await defi.connect(user1).claimReward();
            const receipt = await tx.wait();
            const gasUsed = receipt.gasUsed * receipt.gasPrice;

            const balanceAfter = await ethers.provider.getBalance(user1.address);

            expect(balanceAfter).to.be.closeTo(
                balanceBefore + pendingReward - gasUsed,
                ethers.parseEther("0.001")
            );
            console.log(`  Reward claimed successfully: ${ethers.formatEther(pendingReward)} ETH`);
        });

        it("Claiming reward should reset the timestamp", async function () {
            await defi.connect(user1).claimReward();

            const stakeInfo = await defi.getStakeInfo(user1.address);
            const currentTime = await time.latest();

            expect(stakeInfo.timestamp).to.be.closeTo(BigInt(currentTime), 2n);
            console.log("  Timestamp has been reset");
        });

        it("Pending reward should be 0 after claiming", async function () {
            await defi.connect(user1).claimReward();

            const reward = await defi.calculateReward(user1.address);
            expect(reward).to.equal(0);
            console.log("  Pending reward is zero");
        });

        it("User without stake cannot claim rewards", async function () {
            await expect(
                defi.connect(user2).claimReward()
            ).to.be.revertedWith("No staking found");
            console.log("  Non-staked user cannot claim");
        });

        it("Reward should be 0 immediately after claiming", async function () {
            await defi.connect(user1).claimReward(); // Claim once first

            // Immediate query should return 0 or very small (1 second may have elapsed)
            const reward = await defi.calculateReward(user1.address);
            expect(reward).to.be.lt(ethers.parseEther("0.0001")); // Should be very small
            console.log(`  Reward immediately after claiming: ${ethers.formatEther(reward)} ETH (near 0)`);
        });

        it("Should record total claimed rewards", async function () {
            await defi.connect(user1).claimReward();

            const stakeInfo = await defi.getStakeInfo(user1.address);
            expect(stakeInfo.totalRewardClaimed).to.be.gt(0);
            console.log(`  Total claimed rewards: ${ethers.formatEther(stakeInfo.totalRewardClaimed)} ETH`);
        });
    });

    describe("Withdrawing Stakes", function () {
        beforeEach(async function () {
            await defi.connect(user1).stake({ value: ethers.parseEther("10") });
        });

        it("Cannot withdraw before minimum staking period", async function () {
            await expect(
                defi.connect(user1).withdraw(0)
            ).to.be.revertedWith("Minimum staking period not met");
            console.log("  Minimum staking period enforced");
        });

        it("Can withdraw after minimum staking period", async function () {
            await time.increase(86400); // Fast-forward 1 day

            const balanceBefore = await ethers.provider.getBalance(user1.address);

            const tx = await defi.connect(user1).withdraw(0); // 0 means withdraw all
            const receipt = await tx.wait();
            const gasUsed = receipt.gasUsed * receipt.gasPrice;

            const balanceAfter = await ethers.provider.getBalance(user1.address);

            // Should receive principal + rewards - gas fee
            expect(balanceAfter).to.be.gt(balanceBefore - gasUsed);
            console.log("  Withdrawal successful");
        });

        it("Can partially withdraw", async function () {
            await time.increase(86400);

            const withdrawAmount = ethers.parseEther("5");
            await defi.connect(user1).withdraw(withdrawAmount);

            const stakeInfo = await defi.getStakeInfo(user1.address);
            expect(stakeInfo.amount).to.equal(ethers.parseEther("5"));
            console.log("  Partial withdrawal successful");
        });

        it("Cannot withdraw more than staked amount", async function () {
            await time.increase(86400);

            await expect(
                defi.connect(user1).withdraw(ethers.parseEther("20"))
            ).to.be.revertedWith("Insufficient staked amount");
            console.log("  Cannot over-withdraw");
        });

        it("Stake info should be cleared after full withdrawal", async function () {
            await time.increase(86400);

            await defi.connect(user1).withdraw(0);

            const stakeInfo = await defi.getStakeInfo(user1.address);
            expect(stakeInfo.amount).to.equal(0);
            console.log("  Data cleared after full withdrawal");
        });

        it("Rewards should be automatically claimed on withdrawal", async function () {
            await time.increase(86400);

            const balanceBefore = await ethers.provider.getBalance(user1.address);
            const pendingReward = await defi.calculateReward(user1.address);

            const tx = await defi.connect(user1).withdraw(0);
            const receipt = await tx.wait();
            const gasUsed = receipt.gasUsed * receipt.gasPrice;

            const balanceAfter = await ethers.provider.getBalance(user1.address);

            // Should receive principal + rewards
            const expectedBalance = balanceBefore + ethers.parseEther("10") + pendingReward - gasUsed;
            expect(balanceAfter).to.be.closeTo(expectedBalance, ethers.parseEther("0.001"));
            console.log(`  Auto-claimed rewards: ${ethers.formatEther(pendingReward)} ETH`);
        });

        it("Withdrawal should decrease total staked amount", async function () {
            await defi.connect(user2).stake({ value: ethers.parseEther("5") });

            const totalBefore = await defi.totalStaked();

            await time.increase(86400);
            await defi.connect(user1).withdraw(ethers.parseEther("5"));

            const totalAfter = await defi.totalStaked();
            expect(totalAfter).to.equal(totalBefore - ethers.parseEther("5"));
            console.log("  Total staked amount decreased correctly");
        });
    });

    describe("Admin Functions", function () {
        it("Owner can update reward rate", async function () {
            await expect(
                defi.setRewardRate(20)
            ).to.emit(defi, "RewardRateUpdated")
              .withArgs(20);

            expect(await defi.rewardRate()).to.equal(20);
            console.log("  Reward rate updated successfully");
        });

        it("Non-owner cannot update reward rate", async function () {
            await expect(
                defi.connect(user1).setRewardRate(20)
            ).to.be.revertedWith("Only owner can call this");
            console.log("  Only owner can update reward rate");
        });

        it("Reward rate cannot exceed 100%", async function () {
            await expect(
                defi.setRewardRate(101)
            ).to.be.revertedWith("Rate cannot exceed 100%");
            console.log("  Reward rate upper limit check");
        });

        it("Owner can fund the contract", async function () {
            const amount = ethers.parseEther("50");
            await defi.fundContract({ value: amount });

            const balance = await defi.getContractBalance();
            expect(balance).to.be.gte(amount);
            console.log("  Contract funding successful");
        });

        it("Can query contract balance", async function () {
            const balance = await defi.getContractBalance();
            expect(balance).to.be.gt(0);
            console.log(`  Contract balance: ${ethers.formatEther(balance)} ETH`);
        });

        it("Owner can perform emergency withdrawal", async function () {
            const balanceBefore = await ethers.provider.getBalance(owner.address);
            const contractBalance = await defi.getContractBalance();

            const tx = await defi.emergencyWithdraw();
            const receipt = await tx.wait();
            const gasUsed = receipt.gasUsed * receipt.gasPrice;

            const balanceAfter = await ethers.provider.getBalance(owner.address);

            expect(balanceAfter).to.be.closeTo(
                balanceBefore + contractBalance - gasUsed,
                ethers.parseEther("0.001")
            );
            console.log("  Emergency withdrawal successful");
        });

        it("Non-owner cannot perform emergency withdrawal", async function () {
            await expect(
                defi.connect(user1).emergencyWithdraw()
            ).to.be.revertedWith("Only owner can call this");
            console.log("  Only owner can perform emergency withdrawal");
        });
    });

    describe("Complete DeFi Flow", function () {
        it("Complete staking and earnings flow", async function () {
            console.log("\n  === Starting complete DeFi flow test ===");

            // 1. Multiple users stake
            await defi.connect(user1).stake({ value: ethers.parseEther("10") });
            await defi.connect(user2).stake({ value: ethers.parseEther("20") });
            await defi.connect(user3).stake({ value: ethers.parseEther("5") });
            console.log("  1. 3 users completed staking");

            const totalStaked = await defi.totalStaked();
            console.log(`     Total staked: ${ethers.formatEther(totalStaked)} ETH`);

            // 2. Time passes
            await time.increase(86400 * 7); // 7 days
            console.log("  2. After 7 days...");

            // 3. Check rewards
            const reward1 = await defi.calculateReward(user1.address);
            const reward2 = await defi.calculateReward(user2.address);
            const reward3 = await defi.calculateReward(user3.address);
            console.log(`     User1 pending: ${ethers.formatEther(reward1)} ETH`);
            console.log(`     User2 pending: ${ethers.formatEther(reward2)} ETH`);
            console.log(`     User3 pending: ${ethers.formatEther(reward3)} ETH`);

            // 4. User1 claims rewards
            await defi.connect(user1).claimReward();
            console.log("  3. User1 claimed rewards");

            // 5. User2 partially withdraws
            await defi.connect(user2).withdraw(ethers.parseEther("10"));
            console.log("  4. User2 withdrew 10 ETH (10 ETH still staked)");

            // 6. More time passes
            await time.increase(86400 * 3); // 3 days
            console.log("  5. After 3 more days...");

            // 7. User3 fully withdraws
            await defi.connect(user3).withdraw(0);
            console.log("  6. User3 withdrew all stakes");

            // 8. Verify final state
            const stake1 = await defi.getStakeInfo(user1.address);
            const stake2 = await defi.getStakeInfo(user2.address);
            const stake3 = await defi.getStakeInfo(user3.address);

            console.log(`     User1 remaining stake: ${ethers.formatEther(stake1.amount)} ETH`);
            console.log(`     User2 remaining stake: ${ethers.formatEther(stake2.amount)} ETH`);
            console.log(`     User3 remaining stake: ${ethers.formatEther(stake3.amount)} ETH`);

            expect(stake1.amount).to.equal(ethers.parseEther("10"));
            expect(stake2.amount).to.equal(ethers.parseEther("10"));
            expect(stake3.amount).to.equal(0);

            console.log("  === Complete flow test succeeded ===\n");
        });
    });
});
