const { expect } = require("chai");
const { ethers } = require("hardhat");
const { time } = require("@nomicfoundation/hardhat-network-helpers");

/**
 * VotingSystem Contract Tests
 *
 * Testing points:
 * 1. Voter registration
 * 2. Proposal creation
 * 3. Voting functionality
 * 4. Time control
 * 5. Proposal execution
 */
describe("VotingSystem Voting System Tests", function () {
    let votingSystem;
    let owner;
    let voter1;
    let voter2;
    let voter3;

    // Redeploy the contract before each test
    beforeEach(async function () {
        [owner, voter1, voter2, voter3] = await ethers.getSigners();

        const VotingSystem = await ethers.getContractFactory("VotingSystem");
        votingSystem = await VotingSystem.deploy();
        await votingSystem.waitForDeployment();

        console.log("VotingSystem contract deployed");
    });

    describe("Voter Registration", function () {
        it("Admin should be automatically registered", async function () {
            const isRegistered = await votingSystem.registeredVoters(owner.address);
            expect(isRegistered).to.be.true;
            console.log("  Admin auto-registration successful");
        });

        it("Admin can register new voters", async function () {
            await votingSystem.registerVoter(voter1.address);

            const isRegistered = await votingSystem.registeredVoters(voter1.address);
            expect(isRegistered).to.be.true;
            console.log("  New voter registration successful");
        });

        it("Cannot register the same voter twice", async function () {
            await votingSystem.registerVoter(voter1.address);

            await expect(
                votingSystem.registerVoter(voter1.address)
            ).to.be.revertedWith("Voter already registered");
            console.log("  Duplicate registration prevented");
        });

        it("Non-admin cannot register voters", async function () {
            await expect(
                votingSystem.connect(voter1).registerVoter(voter2.address)
            ).to.be.revertedWith("Only admin can call this");
            console.log("  Only admin can register voters");
        });
    });

    describe("Proposal Creation", function () {
        beforeEach(async function () {
            // Register voters
            await votingSystem.registerVoter(voter1.address);
        });

        it("Registered voters can create proposals", async function () {
            const description = "Proposal: Increase community budget";
            const duration = 60; // 60 minutes

            await expect(
                votingSystem.connect(voter1).createProposal(description, duration)
            ).to.emit(votingSystem, "ProposalCreated")
              .withArgs(1, description, voter1.address);

            const proposalCount = await votingSystem.proposalCount();
            expect(proposalCount).to.equal(1);
            console.log("  Proposal created successfully");
        });

        it("Unregistered users cannot create proposals", async function () {
            await expect(
                votingSystem.connect(voter2).createProposal("Test proposal", 60)
            ).to.be.revertedWith("You must be registered to vote");
            console.log("  Unregistered user cannot create proposals");
        });

        it("Proposal description cannot be empty", async function () {
            await expect(
                votingSystem.connect(voter1).createProposal("", 60)
            ).to.be.revertedWith("Description cannot be empty");
            console.log("  Proposal description must be non-empty");
        });

        it("Proposal duration must be greater than 0", async function () {
            await expect(
                votingSystem.connect(voter1).createProposal("Test proposal", 0)
            ).to.be.revertedWith("Duration must be positive");
            console.log("  Proposal duration must be valid");
        });

        it("Can retrieve proposal information", async function () {
            const description = "Proposal: Improve the voting system";
            const duration = 120;

            await votingSystem.connect(voter1).createProposal(description, duration);

            const proposal = await votingSystem.getProposal(1);
            expect(proposal.id).to.equal(1);
            expect(proposal.description).to.equal(description);
            expect(proposal.voteCount).to.equal(0);
            expect(proposal.executed).to.be.false;
            expect(proposal.proposer).to.equal(voter1.address);
            console.log("  Proposal information is correct");
        });
    });

    describe("Voting Functionality", function () {
        let proposalId;

        beforeEach(async function () {
            // Register voters
            await votingSystem.registerVoter(voter1.address);
            await votingSystem.registerVoter(voter2.address);

            // Create proposal
            await votingSystem.connect(voter1).createProposal("Test proposal", 60);
            proposalId = 1;
        });

        it("Registered voters can vote", async function () {
            await expect(
                votingSystem.connect(voter2).vote(proposalId)
            ).to.emit(votingSystem, "Voted")
              .withArgs(proposalId, voter2.address, 1);

            const proposal = await votingSystem.getProposal(proposalId);
            expect(proposal.voteCount).to.equal(1);
            console.log("  Vote cast successfully");
        });

        it("Unregistered users cannot vote", async function () {
            await expect(
                votingSystem.connect(voter3).vote(proposalId)
            ).to.be.revertedWith("You must be registered to vote");
            console.log("  Unregistered user cannot vote");
        });

        it("Cannot vote twice", async function () {
            await votingSystem.connect(voter2).vote(proposalId);

            await expect(
                votingSystem.connect(voter2).vote(proposalId)
            ).to.be.revertedWith("You have already voted");
            console.log("  Duplicate voting prevented");
        });

        it("Can check if a user has voted", async function () {
            expect(await votingSystem.hasVoted(proposalId, voter2.address)).to.be.false;

            await votingSystem.connect(voter2).vote(proposalId);

            expect(await votingSystem.hasVoted(proposalId, voter2.address)).to.be.true;
            console.log("  Voting status check is correct");
        });

        it("Multiple users can vote", async function () {
            await votingSystem.registerVoter(voter3.address);

            await votingSystem.connect(voter1).vote(proposalId);
            await votingSystem.connect(voter2).vote(proposalId);
            await votingSystem.connect(voter3).vote(proposalId);

            const proposal = await votingSystem.getProposal(proposalId);
            expect(proposal.voteCount).to.equal(3);
            console.log("  Multi-user vote count is correct");
        });
    });

    describe("Time Control", function () {
        let proposalId;

        beforeEach(async function () {
            await votingSystem.registerVoter(voter1.address);
            await votingSystem.connect(voter1).createProposal("Time test proposal", 1); // 1 minute
            proposalId = 1;
        });

        it("Can vote during the voting period", async function () {
            const isActive = await votingSystem.isVotingActive(proposalId);
            expect(isActive).to.be.true;

            await votingSystem.connect(voter1).vote(proposalId);
            console.log("  Can vote normally during voting period");
        });

        it("Cannot vote after voting period ends", async function () {
            // Fast-forward time: 61 seconds (exceeds 1 minute)
            await time.increase(61);

            const isActive = await votingSystem.isVotingActive(proposalId);
            expect(isActive).to.be.false;

            await expect(
                votingSystem.connect(voter1).vote(proposalId)
            ).to.be.revertedWith("Voting has ended");
            console.log("  Cannot vote after voting period ends");
        });

        it("Proposal can be executed after voting period ends", async function () {
            // Fast-forward time
            await time.increase(61);

            await expect(
                votingSystem.executeProposal(proposalId)
            ).to.emit(votingSystem, "ProposalExecuted")
              .withArgs(proposalId);

            const proposal = await votingSystem.getProposal(proposalId);
            expect(proposal.executed).to.be.true;
            console.log("  Proposal executed successfully");
        });

        it("Cannot execute proposal during voting period", async function () {
            await expect(
                votingSystem.executeProposal(proposalId)
            ).to.be.revertedWith("Voting is still ongoing");
            console.log("  Cannot execute proposal during voting period");
        });

        it("Cannot execute proposal twice", async function () {
            await time.increase(61);
            await votingSystem.executeProposal(proposalId);

            await expect(
                votingSystem.executeProposal(proposalId)
            ).to.be.revertedWith("Proposal already executed");
            console.log("  Duplicate proposal execution prevented");
        });
    });

    describe("Permission Control", function () {
        it("Only admin can execute proposals", async function () {
            await votingSystem.registerVoter(voter1.address);
            await votingSystem.connect(voter1).createProposal("Test", 1);

            await time.increase(61);

            await expect(
                votingSystem.connect(voter1).executeProposal(1)
            ).to.be.revertedWith("Only admin can call this");
            console.log("  Only admin can execute proposals");
        });

        it("Admin address is correct", async function () {
            const admin = await votingSystem.admin();
            expect(admin).to.equal(owner.address);
            console.log("  Admin address is correct");
        });
    });

    describe("Complete Voting Flow", function () {
        it("End-to-end voting flow test", async function () {
            console.log("\n  === Starting end-to-end voting flow test ===");

            // 1. Register voters
            await votingSystem.registerVoter(voter1.address);
            await votingSystem.registerVoter(voter2.address);
            await votingSystem.registerVoter(voter3.address);
            console.log("  1. Registered 3 voters");

            // 2. Create proposal
            const description = "Proposal: Whether to adopt the new governance model";
            await votingSystem.connect(voter1).createProposal(description, 2);
            console.log("  2. Proposal created successfully");

            // 3. Vote
            await votingSystem.connect(voter1).vote(1);
            await votingSystem.connect(voter2).vote(1);
            console.log("  3. 2 users have voted");

            // 4. Check voting status
            let proposal = await votingSystem.getProposal(1);
            expect(proposal.voteCount).to.equal(2);
            console.log(`  4. Current vote count: ${proposal.voteCount}`);

            // 5. Wait for voting to end
            await time.increase(121); // 2 minutes + 1 second
            console.log("  5. Voting period has ended");

            // 6. Execute proposal
            await votingSystem.executeProposal(1);
            proposal = await votingSystem.getProposal(1);
            expect(proposal.executed).to.be.true;
            console.log("  6. Proposal has been executed");

            console.log("  === End-to-end flow test succeeded ===\n");
        });
    });
});
