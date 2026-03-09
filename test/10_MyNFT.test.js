const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("MyNFT Contract Tests", function () {
    let nft;
    let owner;
    let user1;
    let user2;

    beforeEach(async function () {
        [owner, user1, user2] = await ethers.getSigners();
        const MyNFT = await ethers.getContractFactory("MyNFT");
        nft = await MyNFT.deploy();
        await nft.waitForDeployment();
    });
    it("safeMint", async function () {
        await nft.safeMint(user1.address, "ipfs://art1");
        expect(await nft.balanceOf(user1.address)).to.equal(1);
        console.log("  safeMint successful");
    });
    it("tokensOfOwner", async function () {
        await nft.safeMint(user1.address, "ipfs://art1");
        await nft.safeMint(user1.address, "ipfs://art2");
        await nft.safeMint(user1.address, "ipfs://art3");
        const tokens = await nft.tokensOfOwner(user1.address);
        expect(tokens.length).to.equal(3);
        expect(tokens[0]).to.equal(0n);
        expect(tokens[1]).to.equal(1n);
        expect(tokens[2]).to.equal(2n);
        console.log("  tokensOfOwner successful");
    });
});
