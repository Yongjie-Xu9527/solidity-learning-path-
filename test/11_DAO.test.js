const { expect } = require("chai");
const { ethers } = require("hardhat");
const { time } = require("@nomicfoundation/hardhat-network-helpers");

describe("DAO Decentralized Autonomous Organization Tests", function () {
    let dao;
    let token;
    let owner;
    let user1;
    let user2;
    let user3;
    let targetContract;

    const VOTING_DELAY = 24 * 60 * 60; // 1 day
    const VOTING_PERIOD = 3 * 24 * 60 * 60; // 3 days
    const TIMELOCK_DELAY = 2 * 24 * 60 * 60; // 2 days

    beforeEach(async function () {
        [owner, user1, user2, user3] = await ethers.getSigners();

        // 1. Deploy governance token
        const Token = await ethers.getContractFactory("SimpleToken");
        token = await Token.deploy(
            "GovernanceToken",
            "GOV",
            ethers.parseEther("1000000") // 1 million tokens
        );
        await token.waitForDeployment();

        // 2. Deploy DAO
        const DAO = await ethers.getContractFactory("DAO");
        dao = await DAO.deploy(await token.getAddress());
        await dao.waitForDeployment();

        // 3. Distribute tokens
        // owner: 500k (50%)
        // user1: 200k (20%)
        // user2: 150k (15%)
        // user3: 50k (5%)
        // DAO: 100k (10%)
        await token.transfer(user1.address, ethers.parseEther("200000"));
        await token.transfer(user2.address, ethers.parseEther("150000"));
        await token.transfer(user3.address, ethers.parseEther("50000"));
        await token.transfer(await dao.getAddress(), ethers.parseEther("100000"));

        // 4. Send some ETH to the DAO
        await owner.sendTransaction({
            to: await dao.getAddress(),
            value: ethers.parseEther("10")
        });

        // 5. Deploy a target contract for testing proposal execution
        const Target = await ethers.getContractFactory("Counter");
        targetContract = await Target.deploy();
        await targetContract.waitForDeployment();

        console.log("DAO and governance token deployed");
        console.log(`   Owner: 500,000 GOV (50%)`);
        console.log(`   User1: 200,000 GOV (20%)`);
        console.log(`   User2: 150,000 GOV (15%)`);
        console.log(`   User3: 50,000 GOV (5%)`);
        console.log(`   DAO: 100,000 GOV (10%)`);
        console.log(`   DAO Balance: 10 ETH`);
    });

    describe("Basic Information", function () {
        it("Should correctly set the governance token", async function () {
            expect(await dao.governanceToken()).to.equal(await token.getAddress());
            console.log("  Governance token address is correct");
        });

        it("Should correctly receive ETH", async function () {
            const balance = await dao.getBalance();
            expect(balance).to.equal(ethers.parseEther("10"));
            console.log("  DAO balance is correct");
        });
    });

    describe("Creating Proposals", function () {
        it("Users with enough tokens can create proposals", async function () {
            // Create a proposal: call Counter's increment function
            const calldata = targetContract.interface.encodeFunctionData("increment");

            await expect(
                dao.connect(user1).propose(
                    await targetContract.getAddress(),
                    0,
                    calldata,
                    "Proposal: Increment counter"
                )
            ).to.emit(dao, "ProposalCreated");

            expect(await dao.proposalCount()).to.equal(1);
            console.log("  Proposal created successfully");
        });

        it("Users with insufficient tokens cannot create proposals", async function () {
            const calldata = targetContract.interface.encodeFunctionData("increment");

            // Create a new account without tokens
            const [, , , , , noTokenUser] = await ethers.getSigners();

            await expect(
                dao.connect(noTokenUser).propose(
                    await targetContract.getAddress(),
                    0,
                    calldata,
                    "Proposal: Increment counter"
                )
            ).to.be.revertedWith("Proposer votes below threshold");

            console.log("  Insufficient tokens cannot create proposal");
        });

        it("Cannot create a proposal with zero address target", async function () {
            await expect(
                dao.connect(user1).propose(
                    ethers.ZeroAddress,
                    0,
                    "0x",
                    "Invalid proposal"
                )
            ).to.be.revertedWith("Invalid target address");

            console.log("  Zero address proposal rejected");
        });
    });

    describe("Voting Functionality", function () {
        let proposalId;

        beforeEach(async function () {
            // Create proposal
            const calldata = targetContract.interface.encodeFunctionData("increment");
            await dao.connect(user1).propose(
                await targetContract.getAddress(),
                0,
                calldata,
                "Proposal: Increment counter"
            );
            proposalId = 1;
        });

        it("Proposal state should change correctly", async function () {
            // Initial state: Pending
            expect(await dao.state(proposalId)).to.equal(0); // Pending

            // Wait for voting to start
            await time.increase(VOTING_DELAY + 1);
            expect(await dao.state(proposalId)).to.equal(1); // Active

            console.log("  Proposal state is correct");
        });

        it("User can cast a vote in favor", async function () {
            await time.increase(VOTING_DELAY + 1);

            const tx = await dao.connect(user1).castVote(proposalId, 1);

            await expect(tx)
                .to.emit(dao, "VoteCast")
                .withArgs(user1.address, proposalId, 1, ethers.parseEther("200000"));

            const receipt = await dao.getReceipt(proposalId, user1.address);
            expect(receipt.hasVoted).to.be.true;
            expect(receipt.support).to.equal(1);
            expect(receipt.votes).to.equal(ethers.parseEther("200000"));

            console.log("  For vote cast successfully");
        });

        it("User can cast a vote against", async function () {
            await time.increase(VOTING_DELAY + 1);

            await dao.connect(user2).castVote(proposalId, 0);

            const receipt = await dao.getReceipt(proposalId, user2.address);
            expect(receipt.support).to.equal(0);

            console.log("  Against vote cast successfully");
        });

        it("User can cast an abstain vote", async function () {
            await time.increase(VOTING_DELAY + 1);

            await dao.connect(user3).castVote(proposalId, 2);

            const receipt = await dao.getReceipt(proposalId, user3.address);
            expect(receipt.support).to.equal(2);

            console.log("  Abstain vote cast successfully");
        });

        it("Cannot vote twice", async function () {
            await time.increase(VOTING_DELAY + 1);

            await dao.connect(user1).castVote(proposalId, 1);

            await expect(
                dao.connect(user1).castVote(proposalId, 1)
            ).to.be.revertedWith("Already voted");

            console.log("  Duplicate voting rejected");
        });

        it("Users without tokens cannot vote", async function () {
            await time.increase(VOTING_DELAY + 1);

            // Create a new account without tokens
            const [, , , , noTokenUser] = await ethers.getSigners();

            await expect(
                dao.connect(noTokenUser).castVote(proposalId, 1)
            ).to.be.revertedWith("No voting power");

            console.log("  User without tokens cannot vote");
        });

        it("Cannot vote after voting period ends", async function () {
            await time.increase(VOTING_DELAY + VOTING_PERIOD + 1);

            await expect(
                dao.connect(user1).castVote(proposalId, 1)
            ).to.be.revertedWith("Voting is closed");

            console.log("  Cannot vote after voting period ends");
        });
    });

    describe("Proposal Passing and Execution", function () {
        let proposalId;

        beforeEach(async function () {
            // Create proposal
            const calldata = targetContract.interface.encodeFunctionData("increment");
            await dao.connect(user1).propose(
                await targetContract.getAddress(),
                0,
                calldata,
                "Proposal: Increment counter"
            );
            proposalId = 1;
        });

        it("Proposal should pass with enough for votes", async function () {
            await time.increase(VOTING_DELAY + 1);

            // owner (50%) + user1 (20%) = 70% for
            await dao.connect(owner).castVote(proposalId, 1);
            await dao.connect(user1).castVote(proposalId, 1);

            // Wait for voting to end
            await time.increase(VOTING_PERIOD + 1);

            // State should be Succeeded
            expect(await dao.state(proposalId)).to.equal(3); // Succeeded

            console.log("  Proposal passed");
        });

        it("Proposal should fail without reaching quorum", async function () {
            await time.increase(VOTING_DELAY + 1);

            // Only user3 votes (5%), less than 10%
            await dao.connect(user3).castVote(proposalId, 1);

            await time.increase(VOTING_PERIOD + 1);

            // State should be Defeated
            expect(await dao.state(proposalId)).to.equal(2); // Defeated

            console.log("  Proposal failed due to insufficient quorum");
        });

        it("Proposal should fail with more against votes than for votes", async function () {
            await time.increase(VOTING_DELAY + 1);

            // user1 (20%) for
            await dao.connect(user1).castVote(proposalId, 1);
            // owner (50%) against
            await dao.connect(owner).castVote(proposalId, 0);

            await time.increase(VOTING_PERIOD + 1);

            expect(await dao.state(proposalId)).to.equal(2); // Defeated

            console.log("  Proposal failed with more against votes");
        });

        it("Passed proposal can be queued", async function () {
            await time.increase(VOTING_DELAY + 1);

            await dao.connect(owner).castVote(proposalId, 1);
            await dao.connect(user1).castVote(proposalId, 1);

            await time.increase(VOTING_PERIOD + 1);

            const tx = await dao.queue(proposalId);

            await expect(tx).to.emit(dao, "ProposalQueued");

            expect(await dao.state(proposalId)).to.equal(4); // Queued

            console.log("  Proposal successfully queued");
        });

        it("Proposal can be successfully executed", async function () {
            await time.increase(VOTING_DELAY + 1);

            await dao.connect(owner).castVote(proposalId, 1);
            await dao.connect(user1).castVote(proposalId, 1);

            await time.increase(VOTING_PERIOD + 1);

            await dao.queue(proposalId);

            // Wait for timelock
            await time.increase(TIMELOCK_DELAY + 1);

            // Execute proposal
            const tx = await dao.execute(proposalId);

            await expect(tx).to.emit(dao, "ProposalExecuted");

            // Verify Counter value has increased
            expect(await targetContract.getCount()).to.equal(1);

            expect(await dao.state(proposalId)).to.equal(5); // Executed

            console.log("  Proposal executed successfully");
        });

        it("Cannot execute before timelock expires", async function () {
            await time.increase(VOTING_DELAY + 1);

            await dao.connect(owner).castVote(proposalId, 1);
            await dao.connect(user1).castVote(proposalId, 1);

            await time.increase(VOTING_PERIOD + 1);

            await dao.queue(proposalId);

            // Do not wait for timelock
            await expect(
                dao.execute(proposalId)
            ).to.be.revertedWith("Timelock not expired");

            console.log("  Timelock protection is effective");
        });
    });

    describe("Canceling Proposals", function () {
        let proposalId;

        beforeEach(async function () {
            const calldata = targetContract.interface.encodeFunctionData("increment");
            await dao.connect(user1).propose(
                await targetContract.getAddress(),
                0,
                calldata,
                "Proposal: Increment counter"
            );
            proposalId = 1;
        });

        it("Proposer can cancel the proposal", async function () {
            const tx = await dao.connect(user1).cancel(proposalId);

            await expect(tx).to.emit(dao, "ProposalCanceled");

            expect(await dao.state(proposalId)).to.equal(6); // Canceled

            console.log("  Proposal canceled successfully");
        });

        it("Non-proposer cannot cancel the proposal", async function () {
            await expect(
                dao.connect(user2).cancel(proposalId)
            ).to.be.revertedWith("Only proposer can cancel");

            console.log("  Non-proposer cannot cancel");
        });
    });

    describe("Fund Management", function () {
        it("DAO can send ETH", async function () {
            // Create a proposal: send 1 ETH to user1
            const tx = await dao.connect(owner).propose(
                user1.address,
                ethers.parseEther("1"),
                "0x",
                "Proposal: Send 1 ETH to user1"
            );

            const proposalId = 1;

            await time.increase(VOTING_DELAY + 1);
            await dao.connect(owner).castVote(proposalId, 1);
            await dao.connect(user1).castVote(proposalId, 1);
            await time.increase(VOTING_PERIOD + 1);

            await dao.queue(proposalId);
            await time.increase(TIMELOCK_DELAY + 1);

            const balanceBefore = await ethers.provider.getBalance(user1.address);

            await dao.execute(proposalId);

            const balanceAfter = await ethers.provider.getBalance(user1.address);

            expect(balanceAfter - balanceBefore).to.equal(ethers.parseEther("1"));

            console.log("  DAO successfully sent ETH");
        });
    });

    describe("Query Functions", function () {
        it("Can query proposal details", async function () {
            const calldata = targetContract.interface.encodeFunctionData("increment");
            await dao.connect(user1).propose(
                await targetContract.getAddress(),
                0,
                calldata,
                "Test proposal"
            );

            const proposalInfo = await dao.getProposalInfo(1);

            expect(proposalInfo.proposer).to.equal(user1.address);
            expect(proposalInfo.description).to.equal("Test proposal");
            expect(proposalInfo.target).to.equal(await targetContract.getAddress());

            console.log("  Proposal details query is correct");
        });

        it("Can query proposal voting information", async function () {
            const calldata = targetContract.interface.encodeFunctionData("increment");
            await dao.connect(user1).propose(
                await targetContract.getAddress(),
                0,
                calldata,
                "Test proposal"
            );

            await time.increase(VOTING_DELAY + 1);
            await dao.connect(owner).castVote(1, 1);
            await dao.connect(user2).castVote(1, 0);

            const votes = await dao.getProposalVotes(1);

            expect(votes.forVotes).to.equal(ethers.parseEther("500000"));
            expect(votes.againstVotes).to.equal(ethers.parseEther("150000"));

            console.log("  Voting information query is correct");
        });
    });
});
