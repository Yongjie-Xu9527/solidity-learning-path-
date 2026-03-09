const { expect } = require("chai");
const { ethers } = require("hardhat");

/**
 * SimpleToken Contract Tests
 * Learning points:
 * - Token transfer testing
 * - Approval mechanism testing
 * - Balance verification
 */
describe("SimpleToken Contract Tests", function () {
  let token;
  let owner;
  let addr1;
  let addr2;
  const initialSupply = ethers.parseEther("1000000");

  beforeEach(async function () {
    [owner, addr1, addr2] = await ethers.getSigners();
    const SimpleToken = await ethers.getContractFactory("SimpleToken");
    token = await SimpleToken.deploy("TestToken", "TT", initialSupply);
    await token.waitForDeployment();
  });

  describe("Deployment Tests", function () {
    it("Should set the correct token information", async function () {
      expect(await token.name()).to.equal("TestToken");
      expect(await token.symbol()).to.equal("TT");
      expect(await token.decimals()).to.equal(18);
    });

    it("Should assign initial supply to the owner", async function () {
      expect(await token.balanceOf(owner.address)).to.equal(initialSupply);
      expect(await token.totalSupply()).to.equal(initialSupply);
    });
  });

  describe("Transfer Tests", function () {
    it("Should be able to transfer tokens", async function () {
      const amount = ethers.parseEther("100");
      await token.transfer(addr1.address, amount);

      expect(await token.balanceOf(addr1.address)).to.equal(amount);
      expect(await token.balanceOf(owner.address)).to.equal(
        initialSupply - amount
      );
    });

    it("Transfer should fail with insufficient balance", async function () {
      const amount = ethers.parseEther("100");
      await expect(
        token.connect(addr1).transfer(addr2.address, amount)
      ).to.be.revertedWith("Insufficient balance");
    });

    it("Cannot transfer to the zero address", async function () {
      const amount = ethers.parseEther("100");
      await expect(
        token.transfer(ethers.ZeroAddress, amount)
      ).to.be.revertedWith("Cannot transfer to zero address");
    });

    it("Transfer should emit an event", async function () {
      const amount = ethers.parseEther("100");
      await expect(token.transfer(addr1.address, amount))
        .to.emit(token, "Transfer")
        .withArgs(owner.address, addr1.address, amount);
    });
  });

  describe("Approval Tests", function () {
    it("Should be able to approve tokens", async function () {
      const amount = ethers.parseEther("100");
      await token.approve(addr1.address, amount);

      expect(await token.allowance(owner.address, addr1.address)).to.equal(amount);
    });

    it("Approval should emit an event", async function () {
      const amount = ethers.parseEther("100");
      await expect(token.approve(addr1.address, amount))
        .to.emit(token, "Approval")
        .withArgs(owner.address, addr1.address, amount);
    });

    it("Cannot approve the zero address", async function () {
      const amount = ethers.parseEther("100");
      await expect(
        token.approve(ethers.ZeroAddress, amount)
      ).to.be.revertedWith("Cannot approve zero address");
    });
  });

  describe("Delegated Transfer Tests", function () {
    it("Should be able to transfer using approval", async function () {
      const amount = ethers.parseEther("100");

      // owner approves addr1
      await token.approve(addr1.address, amount);

      // addr1 uses approval to transfer owner's tokens to addr2
      await token.connect(addr1).transferFrom(owner.address, addr2.address, amount);

      expect(await token.balanceOf(addr2.address)).to.equal(amount);
      expect(await token.allowance(owner.address, addr1.address)).to.equal(0);
    });

    it("Should fail with insufficient allowance", async function () {
      const amount = ethers.parseEther("100");

      await token.approve(addr1.address, ethers.parseEther("50"));

      await expect(
        token.connect(addr1).transferFrom(owner.address, addr2.address, amount)
      ).to.be.revertedWith("Insufficient allowance");
    });
  });

  describe("Minting and Burning Tests", function () {
    it("Owner can mint new tokens", async function () {
      const amount = ethers.parseEther("1000");
      await token.mint(addr1.address, amount);

      expect(await token.balanceOf(addr1.address)).to.equal(amount);
      expect(await token.totalSupply()).to.equal(initialSupply + amount);
    });

    it("Non-owner cannot mint tokens", async function () {
      const amount = ethers.parseEther("1000");
      await expect(
        token.connect(addr1).mint(addr2.address, amount)
      ).to.be.revertedWith("Only owner can mint");
    });

    it("Should be able to burn tokens", async function () {
      const amount = ethers.parseEther("1000");
      await token.burn(amount);

      expect(await token.balanceOf(owner.address)).to.equal(initialSupply - amount);
      expect(await token.totalSupply()).to.equal(initialSupply - amount);
    });

    it("Cannot burn with insufficient balance", async function () {
      const amount = ethers.parseEther("1000");
      await expect(
        token.connect(addr1).burn(amount)
      ).to.be.revertedWith("Insufficient balance to burn");
    });
  });
});
