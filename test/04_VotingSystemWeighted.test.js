const { expect } = require("chai");
const { ethers } = require("hardhat");
const { time } = require("@nomicfoundation/hardhat-network-helpers");

describe("VotingSystemWeighted Token-Weighted Voting Tests", function () {
    let token;
    let voting;
    let owner;
    let voter1;
    let voter2;
    let voter3;

    beforeEach(async function () {
        [owner, voter1, voter2, voter3] = await ethers.getSigners();

        // 1. Deploy token contract
        const SimpleToken = await ethers.getContractFactory("SimpleToken");
        token = await SimpleToken.deploy("GovernanceToken", "GOV", ethers.parseEther("1000000"));
        await token.waitForDeployment();

        // 2. Deploy voting contract
        const VotingSystemWeighted = await ethers.getContractFactory("VotingSystem");
        voting = await VotingSystemWeighted.deploy(await token.getAddress());
        await voting.waitForDeployment();

        // 3. Distribute tokens
        await token.transfer(voter1.address, ethers.parseEther("100"));
        await token.transfer(voter2.address, ethers.parseEther("500"));
        await token.transfer(voter3.address, ethers.parseEther("1000"));

        console.log("Contracts deployed, tokens distributed");
        console.log(`   Voter1: 100 GOV`);
        console.log(`   Voter2: 500 GOV`);
        console.log(`   Voter3: 1000 GOV`);
    });

    describe("Token-Weighted Voting", function () {
        beforeEach(async function () {
            // Register voters
            await voting.registerVoter(voter1.address);
            await voting.registerVoter(voter2.address);
            await voting.registerVoter(voter3.address);

            // Create proposal
            await voting.connect(voter1).createProposal("Test proposal", 60);
        });

        it("Voting weight should be based on token balance", async function () {
            // Voter1 votes (100 tokens)
            await voting.connect(voter1).vote(1);

            let proposal = await voting.getProposal(1);
            expect(proposal.voteCount).to.equal(ethers.parseEther("100"));
            console.log(`  Voter1 voting weight: 100 GOV`);

            // Voter2 votes (500 tokens)
            await voting.connect(voter2).vote(1);

            proposal = await voting.getProposal(1);
            expect(proposal.voteCount).to.equal(ethers.parseEther("600"));
            console.log(`  Voter2 voting weight: 500 GOV`);
            console.log(`  Total votes: 600 GOV`);
        });

        it("Users with more tokens have greater influence", async function () {
            await voting.connect(voter3).vote(1); // 1000 tokens

            const proposal = await voting.getProposal(1);
            expect(proposal.voteCount).to.equal(ethers.parseEther("1000"));
            console.log(`  Voter3 (1000 GOV) single vote > Voter1 (100 GOV) single vote`);
        });

        it("Users without tokens cannot vote", async function () {
            // Create a user without tokens
            const [, , , , noTokenUser] = await ethers.getSigners();
            await voting.registerVoter(noTokenUser.address);

            await expect(
                voting.connect(noTokenUser).vote(1)
            ).to.be.revertedWith("You must hold tokens to vote");
            console.log(`  User without tokens cannot vote`);
        });

        it("Can query a user's voting weight", async function () {
            const power1 = await voting.getVotingPower(voter1.address);
            const power2 = await voting.getVotingPower(voter2.address);
            const power3 = await voting.getVotingPower(voter3.address);

            expect(power1).to.equal(ethers.parseEther("100"));
            expect(power2).to.equal(ethers.parseEther("500"));
            expect(power3).to.equal(ethers.parseEther("1000"));
            console.log(`  Voting weight query is correct`);
        });

        it("Complete weighted voting flow", async function () {
            console.log("\n  === Starting weighted voting test ===");

            // Three users vote
            await voting.connect(voter1).vote(1);
            console.log("  1. Voter1 (100 GOV) has voted");

            await voting.connect(voter2).vote(1);
            console.log("  2. Voter2 (500 GOV) has voted");

            await voting.connect(voter3).vote(1);
            console.log("  3. Voter3 (1000 GOV) has voted");

            const proposal = await voting.getProposal(1);
            const totalVotes = proposal.voteCount;

            expect(totalVotes).to.equal(ethers.parseEther("1600"));
            console.log(`  Total votes: ${ethers.formatEther(totalVotes)} GOV`);
            console.log("  === Test succeeded ===\n");
        });
    });
});
