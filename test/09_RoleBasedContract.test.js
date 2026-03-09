const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("RoleBaseContract Contract Tests", function () {
    let contract;
    let owner;
    let user1;
    let user2;

    beforeEach(async function () {
        [owner, addr1, addr2] = await ethers.getSigners();
        const RoleBaseContract = await ethers.getContractFactory("RoleBaseContract");
        contract = await RoleBaseContract.deploy();
        await contract.waitForDeployment();
      });

    describe("Deployment Tests", function () {

        // mint
        it("Admin can mint tokens", async function () {
            await contract.mint(owner.address, ethers.parseEther("100000"));
            expect(await contract.balanceOf(owner.address)).to.equal(ethers.parseEther("100000"));
            console.log("  Token minting successful");
        });
        // Cannot mint without permission
        it("Cannot mint without permission", async function () {
            await expect(contract.connect(user1).mint(user2.address, ethers.parseEther("100000"))).to.be.revertedWith("Only admin can call this");
            console.log("  Cannot mint without permission");
        });
    });




});
