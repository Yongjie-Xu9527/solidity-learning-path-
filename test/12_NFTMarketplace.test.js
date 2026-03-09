const { expect } = require("chai");
const { ethers } = require("hardhat");
const { time } = require("@nomicfoundation/hardhat-network-helpers");

describe("NFTMarketplace Contract Tests", function () {
    let nftMarketplace;
    let owner;
    let user1;
    let user2;
    let user3;
    let token;
    let tokenId;
    let price;

    beforeEach(async function () {
        [owner, user1, user2, user3] = await ethers.getSigners();

        const NFTMarketplace = await ethers.getContractFactory("NFTMarketplace");
        nftMarketplace = await NFTMarketplace.deploy();
        await nftMarketplace.waitForDeployment();

        // Deploy SimpleNFT contract
        const SimpleNFT = await ethers.getContractFactory("SimpleNFT");
        nft = await SimpleNFT.deploy("MyNFT", "MNFT");
        await nft.waitForDeployment();

        console.log("NFTMarketplace and SimpleNFT contracts deployed");
    });

    describe("Contract Deployment", function () {
        // Check contract address is not empty
        it("Contract address should not be empty", async function () {
            expect(await nftMarketplace.getAddress()).to.not.be.empty;
            console.log("  Contract address is not empty");
        });
        // Check feePercentage is 250
        it("feePercentage should be 250", async function () {
            expect(await nftMarketplace.feePercentage()).to.equal(250);
            console.log("  feePercentage is 250");
        });
    });

    describe("NFT Listing", function () {
        beforeEach(async function () {
            // 1. user1 mints an NFT (tokenId = 1)
            await nft.mint(user1.address, "ipfs://QmExample123");
            // 2. user1 approves the marketplace contract
            await nft.connect(user1).approve(nftMarketplace.getAddress(), 1);
        });

        it("user1 lists an NFT", async function () {
            const price = ethers.parseEther("1");
            await nftMarketplace.connect(user1).listNFT(nft.getAddress(), 1, price);

            const listing = await nftMarketplace.listings(nft.getAddress(), 1);
            expect(listing.seller).to.equal(user1.address);
            expect(listing.price).to.equal(price);
            expect(listing.isActive).to.equal(true);
            console.log("  user1 listed NFT successfully");
        });
    });

    describe("NFT Purchase", function () {
        beforeEach(async function () {
            // 1. user1 mints an NFT (tokenId = 1)
            await nft.mint(user1.address, "ipfs://QmExample123");
            // 2. user1 approves the marketplace contract
            await nft.connect(user1).approve(nftMarketplace.getAddress(), 1);
            // 3. user1 lists the NFT
            const price = ethers.parseEther("1");
            await nftMarketplace.connect(user1).listNFT(nft.getAddress(), 1, price);
        });

        it("user2 purchases an NFT", async function () {
            await nftMarketplace.connect(user2).buyNFT(await nft.getAddress(), 1, { value: ethers.parseEther("1")});
            const listing = await nftMarketplace.listings(nft.getAddress(), 1);
            expect(listing.isActive).to.equal(false);
            expect(listing.isSold).to.equal(true);
            console.log("  user2 purchased NFT successfully");
        });
    });

    describe("NFT Delisting", function () {
        beforeEach(async function () {
            // 1. user1 mints an NFT (tokenId = 1)
            await nft.mint(user1.address, "ipfs://QmExample123");
            // 2. user1 approves the marketplace contract
            await nft.connect(user1).approve(nftMarketplace.getAddress(), 1);
            // 3. user1 lists the NFT
            const price = ethers.parseEther("1");
            await nftMarketplace.connect(user1).listNFT(nft.getAddress(), 1, price);
        });

        it("user1 delists an NFT", async function () {
            await nftMarketplace.connect(user1).cancelListing(nft.getAddress(), 1);
            const listing = await nftMarketplace.listings(nft.getAddress(), 1);
            expect(listing.isActive).to.equal(false);
        });
    });

    describe("Fee Withdrawal", function () {
        beforeEach(async function () {
            // 1. user1 mints an NFT (tokenId = 1)
            await nft.mint(user1.address, "ipfs://QmExample123");
            // 2. user1 approves the marketplace contract
            await nft.connect(user1).approve(nftMarketplace.getAddress(), 1);
            // 3. user1 lists the NFT
            const price = ethers.parseEther("1");
            await nftMarketplace.connect(user1).listNFT(nft.getAddress(), 1, price);
            // 4. user2 purchases the NFT
            await nftMarketplace.connect(user2).buyNFT(await nft.getAddress(), 1, { value: ethers.parseEther("1")});

        });

        it("owner withdraws fees", async function () {
            // Check fees before withdrawal
            const feesBefore = await nftMarketplace.collectedFees();
            expect(feesBefore).to.equal(ethers.parseEther("0.025"));

            // Record owner's balance before withdrawal
            const ownerBalanceBefore = await ethers.provider.getBalance(owner.address);

            // owner withdraws fees
            await nftMarketplace.connect(owner).withdrawFees();

            // Fees should be 0 after withdrawal
            const feesAfter = await nftMarketplace.collectedFees();
            expect(feesAfter).to.equal(0);

            // Check owner's balance increased (approximately 0.025 ETH, accounting for gas fees)
            const ownerBalanceAfter = await ethers.provider.getBalance(owner.address);
            expect(ownerBalanceAfter).to.be.closeTo(
                ownerBalanceBefore + ethers.parseEther("0.025"),
                ethers.parseEther("0.01")  // Allow 0.01 ETH gas fee margin
            );

            console.log("  owner withdrew fees successfully");
        });
    });

    describe("Creating Auction", function () {
        beforeEach(async function () {
            // 1. user1 mints an NFT (tokenId = 1)
            await nft.mint(user1.address, "ipfs://QmExample123");
            // 2. user1 approves the marketplace contract
            await nft.connect(user1).approve(nftMarketplace.getAddress(), 1);
            // 3. user1 lists the NFT
            const price = ethers.parseEther("1");
            await nftMarketplace.connect(user1).listNFT(nft.getAddress(), 1, price);
        });

        it("user1 creates an auction", async function () {
            const startPrice = ethers.parseEther("1");
            const duration = 24 * 60 * 60; // 1 day

            await nftMarketplace.connect(user1).createAuction(
                await nft.getAddress(),
                1,
                startPrice,
                duration
            );

            const auction = await nftMarketplace.auctions(await nft.getAddress(), 1);
            expect(auction.isActive).to.equal(true);
            expect(auction.price).to.equal(startPrice);

            // Verify NFT has been transferred to the contract
            expect(await nft.ownerOf(1)).to.equal(await nftMarketplace.getAddress());

            console.log("  user1 created auction successfully, NFT escrowed to contract");
        });
    });

    describe("Auction Bidding and Ending", function () {
        beforeEach(async function () {
            // 1. user1 mints an NFT (tokenId = 1)
            await nft.mint(user1.address, "ipfs://QmExample123");
            // 2. user1 approves the marketplace contract
            await nft.connect(user1).approve(await nftMarketplace.getAddress(), 1);
            // 3. user1 creates an auction
            const startPrice = ethers.parseEther("1");
            const duration = 24 * 60 * 60; // 1 day
            await nftMarketplace.connect(user1).createAuction(
                await nft.getAddress(),
                1,
                startPrice,
                duration
            );
        });

        it("user2 places a bid", async function () {
            const bidAmount = ethers.parseEther("1.5");

            await nftMarketplace.connect(user2).bid(
                await nft.getAddress(),
                1,
                { value: bidAmount }
            );

            const auction = await nftMarketplace.auctions(await nft.getAddress(), 1);
            expect(auction.highestBid).to.equal(bidAmount);
            expect(auction.highestBidder).to.equal(user2.address);
            console.log("  user2 placed bid successfully");
        });

        it("Multiple bids, refund previous bid", async function () {
            const nftAddress = await nft.getAddress();

            // user2 bids 1.5 ETH
            await nftMarketplace.connect(user2).bid(nftAddress, 1, { value: ethers.parseEther("1.5") });

            // Record user2's balance
            const user2BalanceBefore = await ethers.provider.getBalance(user2.address);

            // user3 bids 2 ETH (should refund user2's 1.5 ETH)
            await nftMarketplace.connect(user3).bid(nftAddress, 1, { value: ethers.parseEther("2") });

            // Verify user2 received refund
            const user2BalanceAfter = await ethers.provider.getBalance(user2.address);
            expect(user2BalanceAfter - user2BalanceBefore).to.equal(ethers.parseEther("1.5"));

            // Verify highest bidder is user3
            const auction = await nftMarketplace.auctions(nftAddress, 1);
            expect(auction.highestBidder).to.equal(user3.address);
            expect(auction.highestBid).to.equal(ethers.parseEther("2"));

            console.log("  Multiple bids, previous bid correctly refunded");
        });

        it("End auction, NFT transferred to highest bidder", async function () {
            const nftAddress = await nft.getAddress();

            // user2 bids
            await nftMarketplace.connect(user2).bid(nftAddress, 1, { value: ethers.parseEther("1.5") });

            // Increase time to end auction
            await time.increase(24 * 60 * 60 + 1); // 1 day + 1 second

            // Record user1 (seller) balance
            const user1BalanceBefore = await ethers.provider.getBalance(user1.address);

            // Anyone can end the auction
            await nftMarketplace.connect(user3).endAuction(nftAddress, 1);

            // Verify auction status
            const auction = await nftMarketplace.auctions(nftAddress, 1);
            expect(auction.isActive).to.equal(false);
            expect(auction.isSold).to.equal(true);

            // Verify NFT ownership transferred to user2
            expect(await nft.ownerOf(1)).to.equal(user2.address);

            // Verify seller received payment (minus fees)
            const user1BalanceAfter = await ethers.provider.getBalance(user1.address);
            const expectedAmount = ethers.parseEther("1.5") * 9750n / 10000n; // 1.5 * (1 - 0.025)
            expect(user1BalanceAfter - user1BalanceBefore).to.equal(expectedAmount);

            console.log("  Auction ended, NFT transferred to highest bidder, seller received payment");
        });

        it("No bids, NFT returned to seller", async function () {
            const nftAddress = await nft.getAddress();

            // Increase time to end auction
            await time.increase(24 * 60 * 60 + 1);

            // End auction
            await nftMarketplace.connect(user1).endAuction(nftAddress, 1);

            // Verify NFT returned to seller
            expect(await nft.ownerOf(1)).to.equal(user1.address);

            const auction = await nftMarketplace.auctions(nftAddress, 1);
            expect(auction.isActive).to.equal(false);
            expect(auction.isSold).to.equal(true);

            console.log("  No bids, NFT returned to seller");
        });
    });
});
