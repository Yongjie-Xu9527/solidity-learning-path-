const { expect } = require("chai");
const { ethers } = require("hardhat");

/**
 * SimpleNFT Contract Tests
 *
 * Testing points:
 * 1. NFT minting
 * 2. Ownership queries
 * 3. NFT transfers
 * 4. Approval mechanism
 * 5. NFT burning
 */
describe("SimpleNFT NFT Contract Tests", function () {
    let nft;
    let owner;
    let user1;
    let user2;
    let user3;

    beforeEach(async function () {
        [owner, user1, user2, user3] = await ethers.getSigners();

        const SimpleNFT = await ethers.getContractFactory("SimpleNFT");
        nft = await SimpleNFT.deploy("MyNFT", "MNFT");
        await nft.waitForDeployment();

        console.log("SimpleNFT contract deployed");
    });

    describe("Basic Information", function () {
        it("Should correctly set the name and symbol", async function () {
            expect(await nft.name()).to.equal("MyNFT");
            expect(await nft.symbol()).to.equal("MNFT");
            console.log("  NFT name and symbol are correct");
        });

        it("Initial total supply should be 0", async function () {
            expect(await nft.totalSupply()).to.equal(0);
            console.log("  Initial supply is 0");
        });
    });

    describe("NFT Minting", function () {
        it("Anyone can mint an NFT", async function () {
            const tokenURI = "ipfs://QmExample123";

            await expect(
                nft.connect(user1).mint(user1.address, tokenURI)
            ).to.emit(nft, "NFTMinted")
              .withArgs(user1.address, 1, tokenURI);

            console.log("  NFT minted successfully");
        });

        it("Ownership should be correctly assigned after minting", async function () {
            await nft.mint(user1.address, "ipfs://token1");

            expect(await nft.ownerOf(1)).to.equal(user1.address);
            expect(await nft.balanceOf(user1.address)).to.equal(1);
            console.log("  Ownership assigned correctly");
        });

        it("Cannot mint to the zero address", async function () {
            await expect(
                nft.mint(ethers.ZeroAddress, "ipfs://token1")
            ).to.be.revertedWith("Cannot mint to zero address");
            console.log("  Minting to zero address prevented");
        });

        it("Each mint should increment tokenId", async function () {
            await nft.mint(user1.address, "ipfs://token1");
            await nft.mint(user2.address, "ipfs://token2");
            await nft.mint(user1.address, "ipfs://token3");

            expect(await nft.ownerOf(1)).to.equal(user1.address);
            expect(await nft.ownerOf(2)).to.equal(user2.address);
            expect(await nft.ownerOf(3)).to.equal(user1.address);
            expect(await nft.totalSupply()).to.equal(3);
            console.log("  TokenId increments correctly");
        });

        it("Should correctly set the tokenURI", async function () {
            const uri = "ipfs://QmExampleMetadata";
            await nft.mint(user1.address, uri);

            expect(await nft.tokenURI(1)).to.equal(uri);
            console.log("  TokenURI set correctly");
        });

        it("A user can own multiple NFTs", async function () {
            await nft.mint(user1.address, "ipfs://token1");
            await nft.mint(user1.address, "ipfs://token2");
            await nft.mint(user1.address, "ipfs://token3");

            expect(await nft.balanceOf(user1.address)).to.equal(3);
            console.log("  User can own multiple NFTs");
        });

        it("Batch mint NFTs", async function () {
            const tokenURIs = ["ipfs://token1", "ipfs://token2", "ipfs://token3"];
            // Use staticCall to get the return value
            const tokenIds = await nft.batchMint.staticCall(user1.address, tokenURIs);
            expect(tokenIds.length).to.equal(3);

            // Actually execute the transaction
            await nft.batchMint(user1.address, tokenURIs);
            expect(await nft.balanceOf(user1.address)).to.equal(3);
            console.log("  Batch minting NFTs successful");
        });
    });

    describe("Query Functions", function () {
        beforeEach(async function () {
            await nft.mint(user1.address, "ipfs://token1");
            await nft.mint(user2.address, "ipfs://token2");
        });

        it("Can query NFT owner", async function () {
            expect(await nft.ownerOf(1)).to.equal(user1.address);
            expect(await nft.ownerOf(2)).to.equal(user2.address);
            console.log("  Owner query is correct");
        });

        it("Querying a non-existent NFT should fail", async function () {
            await expect(
                nft.ownerOf(999)
            ).to.be.revertedWith("Token does not exist");
            console.log("  Non-existent NFT query fails");
        });

        it("Can query user balance", async function () {
            expect(await nft.balanceOf(user1.address)).to.equal(1);
            expect(await nft.balanceOf(user2.address)).to.equal(1);
            expect(await nft.balanceOf(user3.address)).to.equal(0);
            console.log("  Balance query is correct");
        });

        it("Cannot query balance of the zero address", async function () {
            await expect(
                nft.balanceOf(ethers.ZeroAddress)
            ).to.be.revertedWith("Cannot query zero address");
            console.log("  Zero address query rejected");
        });
    });

    describe("NFT Transfer", function () {
        beforeEach(async function () {
            await nft.mint(user1.address, "ipfs://token1");
        });

        it("Owner can transfer NFT", async function () {
            await expect(
                nft.connect(user1).transfer(user2.address, 1)
            ).to.emit(nft, "Transfer")
              .withArgs(user1.address, user2.address, 1);

            expect(await nft.ownerOf(1)).to.equal(user2.address);
            expect(await nft.balanceOf(user1.address)).to.equal(0);
            expect(await nft.balanceOf(user2.address)).to.equal(1);
            console.log("  NFT transfer successful");
        });

        it("Non-owner cannot transfer NFT", async function () {
            await expect(
                nft.connect(user2).transfer(user3.address, 1)
            ).to.be.revertedWith("You are not the owner");
            console.log("  Non-owner cannot transfer");
        });

        it("Cannot transfer to the zero address", async function () {
            await expect(
                nft.connect(user1).transfer(ethers.ZeroAddress, 1)
            ).to.be.revertedWith("Cannot transfer to zero address");
            console.log("  Cannot transfer to zero address");
        });
    });

    describe("Approval Mechanism", function () {
        beforeEach(async function () {
            await nft.mint(user1.address, "ipfs://token1");
        });

        it("Owner can approve another user", async function () {
            await expect(
                nft.connect(user1).approve(user2.address, 1)
            ).to.emit(nft, "Approval")
              .withArgs(user1.address, user2.address, 1);

            expect(await nft.getApproved(1)).to.equal(user2.address);
            console.log("  Approval successful");
        });

        it("Non-owner cannot approve", async function () {
            await expect(
                nft.connect(user2).approve(user3.address, 1)
            ).to.be.revertedWith("You are not the owner");
            console.log("  Non-owner cannot approve");
        });

        it("Cannot approve the current owner", async function () {
            await expect(
                nft.connect(user1).approve(user1.address, 1)
            ).to.be.revertedWith("Cannot approve to current owner");
            console.log("  Cannot approve self");
        });

        it("Approved user can transfer the NFT", async function () {
            await nft.connect(user1).approve(user2.address, 1);

            await nft.connect(user2).transferFrom(user1.address, user3.address, 1);

            expect(await nft.ownerOf(1)).to.equal(user3.address);
            console.log("  Approved user can transfer NFT");
        });

        it("Approval should be cleared after transfer", async function () {
            await nft.connect(user1).approve(user2.address, 1);
            await nft.connect(user1).transfer(user3.address, 1);

            expect(await nft.getApproved(1)).to.equal(ethers.ZeroAddress);
            console.log("  Approval cleared after transfer");
        });
    });

    describe("Operator Approval", function () {
        beforeEach(async function () {
            await nft.mint(user1.address, "ipfs://token1");
            await nft.mint(user1.address, "ipfs://token2");
        });

        it("Can set an operator", async function () {
            await expect(
                nft.connect(user1).setApprovalForAll(user2.address, true)
            ).to.emit(nft, "ApprovalForAll")
              .withArgs(user1.address, user2.address, true);

            expect(await nft.isApprovedForAll(user1.address, user2.address)).to.be.true;
            console.log("  Operator set successfully");
        });

        it("Cannot set self as operator", async function () {
            await expect(
                nft.connect(user1).setApprovalForAll(user1.address, true)
            ).to.be.revertedWith("Cannot set approval for self");
            console.log("  Cannot set self as operator");
        });

        it("Operator can transfer all NFTs", async function () {
            await nft.connect(user1).setApprovalForAll(user2.address, true);

            await nft.connect(user2).transferFrom(user1.address, user3.address, 1);
            await nft.connect(user2).transferFrom(user1.address, user3.address, 2);

            expect(await nft.balanceOf(user3.address)).to.equal(2);
            console.log("  Operator can transfer all NFTs");
        });

        it("Can revoke operator approval", async function () {
            await nft.connect(user1).setApprovalForAll(user2.address, true);
            await nft.connect(user1).setApprovalForAll(user2.address, false);

            expect(await nft.isApprovedForAll(user1.address, user2.address)).to.be.false;
            console.log("  Operator approval can be revoked");
        });
    });

    describe("NFT Burning", function () {
        beforeEach(async function () {
            await nft.mint(user1.address, "ipfs://token1");
        });

        it("Owner can burn an NFT", async function () {
            await expect(
                nft.connect(user1).burn(1)
            ).to.emit(nft, "Transfer")
              .withArgs(user1.address, ethers.ZeroAddress, 1);

            expect(await nft.balanceOf(user1.address)).to.equal(0);
            await expect(nft.ownerOf(1)).to.be.revertedWith("Token does not exist");
            console.log("  NFT burned successfully");
        });

        it("Non-owner cannot burn an NFT", async function () {
            await expect(
                nft.connect(user2).burn(1)
            ).to.be.revertedWith("You are not the owner");
            console.log("  Non-owner cannot burn NFT");
        });

        it("tokenURI should be deleted after burning", async function () {
            await nft.connect(user1).burn(1);

            await expect(nft.tokenURI(1)).to.be.revertedWith("Token does not exist");
            console.log("  Metadata deleted after burning");
        });
    });

    describe("Complete NFT Flow", function () {
        it("Complete NFT lifecycle test", async function () {
            console.log("\n  === Starting complete NFT flow test ===");

            // 1. Mint NFT
            await nft.mint(user1.address, "ipfs://artwork1");
            console.log("  1. User1 minted NFT #1");

            // 2. Query ownership
            expect(await nft.ownerOf(1)).to.equal(user1.address);
            console.log("  2. NFT #1 belongs to User1");

            // 3. Approve
            await nft.connect(user1).approve(user2.address, 1);
            console.log("  3. User1 approved User2 to transfer NFT #1");

            // 4. Delegated transfer
            await nft.connect(user2).transferFrom(user1.address, user3.address, 1);
            console.log("  4. User2 transferred NFT #1 from User1 to User3");

            // 5. Verify new owner
            expect(await nft.ownerOf(1)).to.equal(user3.address);
            expect(await nft.balanceOf(user3.address)).to.equal(1);
            console.log("  5. NFT #1 now belongs to User3");

            // 6. Burn NFT
            await nft.connect(user3).burn(1);
            console.log("  6. User3 burned NFT #1");

            // 7. Verify burn
            await expect(nft.ownerOf(1)).to.be.revertedWith("Token does not exist");
            expect(await nft.balanceOf(user3.address)).to.equal(0);
            console.log("  7. NFT #1 no longer exists");

            console.log("  === Complete flow test succeeded ===\n");
        });

        it("Multi-user multi-NFT scenario", async function () {
            console.log("\n  === Multi-user multi-NFT test ===");

            // Mint multiple NFTs
            await nft.mint(user1.address, "ipfs://art1");
            await nft.mint(user1.address, "ipfs://art2");
            await nft.mint(user2.address, "ipfs://art3");
            await nft.mint(user2.address, "ipfs://art4");
            console.log("  1. Minted 4 NFTs");

            // Set operator
            await nft.connect(user1).setApprovalForAll(user3.address, true);
            console.log("  2. User1 set User3 as operator");

            // Operator transfer
            await nft.connect(user3).transferFrom(user1.address, user2.address, 1);
            console.log("  3. User3 transferred User1's NFT #1 to User2");

            // Verify balances
            expect(await nft.balanceOf(user1.address)).to.equal(1);
            expect(await nft.balanceOf(user2.address)).to.equal(3);
            console.log("  4. User1 has 1 NFT, User2 has 3 NFTs");

            console.log("  === Multi-user test succeeded ===\n");
        });
    });
});
