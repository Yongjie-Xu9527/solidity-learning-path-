const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("AdvancedToken Contract Tests", function () {
    let token;
    let owner;
    let user1;
    let user2;
    let user3;

    beforeEach(async function () {
        [owner, user1, user2, user3] = await ethers.getSigners();
        const AdvancedToken = await ethers.getContractFactory("AdvancedToken");
        token = await AdvancedToken.deploy(ethers.parseEther("1000000"));
        console.log("AdvancedToken contract deployed");
    });

    describe("Deployment Tests", function () {
        it("Should set the correct token information", async function () {
            expect(await token.name()).to.equal("AdvancedToken");
            expect(await token.symbol()).to.equal("ADT");
            expect(await token.decimals()).to.equal(18);
            console.log("  Token information set correctly");
        });
        it("Should correctly assign initial supply", async function () {
            expect(await token.balanceOf(owner.address)).to.equal(ethers.parseEther("1000000"));
            console.log("  Initial supply assigned correctly");
        });
        it("Should be able to transfer", async function () {
            await token.transfer(user1.address, ethers.parseEther("100000"));
            expect(await token.balanceOf(user1.address)).to.equal(ethers.parseEther("100000"));
            console.log("  Transfer successful");
        });
        it("Should be able to approve", async function () {
            await token.approve(user1.address, ethers.parseEther("100000"));
            expect(await token.allowance(owner.address, user1.address)).to.equal(ethers.parseEther("100000"));
            console.log("  Approval successful");
        });
        // Pause token
        it("Should be able to pause the token", async function () {
            await token.pause();
            expect(await token.paused()).to.be.true;
            console.log("  Token paused successfully");
        });
        // Unpause token
        it("Should be able to unpause the token", async function () {
            await token.unpause();
            expect(await token.paused()).to.be.false;
            console.log("  Token unpaused successfully");
        });
        // Sensitive transfer
        it("Should be able to perform sensitive transfer", async function () {
            await token.sensitiveTransfer(owner.address, user1.address, ethers.parseEther("100000"));
            expect(await token.balanceOf(user1.address)).to.equal(ethers.parseEther("100000"));
            console.log("  Sensitive transfer successful");
        });
    });

});
