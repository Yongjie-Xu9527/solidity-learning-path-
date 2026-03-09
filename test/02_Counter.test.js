const { expect } = require("chai");
const { ethers } = require("hardhat");

/**
 * Counter Contract Tests
 * Learning points:
 * - Access control testing
 * - Multi-account interaction
 * - Permission verification
 */
describe("Counter Contract Tests", function () {
  let counter;
  let owner;
  let addr1;
  let addr2;

  beforeEach(async function () {
    [owner, addr1, addr2] = await ethers.getSigners();
    const Counter = await ethers.getContractFactory("Counter");
    counter = await Counter.deploy();
    await counter.waitForDeployment();
  });

  describe("Deployment Tests", function () {
    it("Should set the correct owner", async function () {
      expect(await counter.getOwner()).to.equal(owner.address);
    });

    it("Initial count should be 0", async function () {
      expect(await counter.getCount()).to.equal(0);
    });
  });

  describe("Count Operation Tests", function () {
    it("Anyone can increment the count", async function () {
      await counter.connect(addr1).increment();
      expect(await counter.getCount()).to.equal(1);

      await counter.connect(addr2).increment();
      expect(await counter.getCount()).to.equal(2);
    });

    it("Only the owner can decrement the count", async function () {
      await counter.increment();
      await counter.increment();

      await counter.connect(owner).decrement();
      expect(await counter.getCount()).to.equal(1);
    });

    it("Non-owner cannot decrement the count", async function () {
      await counter.increment();

      await expect(
        counter.connect(addr1).decrement()
      ).to.be.revertedWith("Only owner can call this function");
    });

    it("Only the owner can reset the count", async function () {
      await counter.increment();
      await counter.increment();

      await counter.connect(owner).reset();
      expect(await counter.getCount()).to.equal(0);
    });

    it("Non-owner cannot reset the count", async function () {
      await expect(
        counter.connect(addr1).reset()
      ).to.be.revertedWith("Only owner can call this function");
    });
  });

  describe("User Count Tests", function () {
    it("Should correctly track each user's count", async function () {
      await counter.connect(addr1).increment();
      await counter.connect(addr1).increment();
      await counter.connect(addr2).increment();

      expect(await counter.getUserCount(addr1.address)).to.equal(2);
      expect(await counter.getUserCount(addr2.address)).to.equal(1);
    });

    it("getMyCount should return the caller's count", async function () {
      await counter.connect(addr1).increment();
      await counter.connect(addr1).increment();

      expect(await counter.connect(addr1).getMyCount()).to.equal(2);
    });
  });

  describe("Ownership Transfer Tests", function () {
    it("Owner can transfer ownership", async function () {
      await counter.transferOwnership(addr1.address);
      expect(await counter.getOwner()).to.equal(addr1.address);
    });

    it("Non-owner cannot transfer ownership", async function () {
      await expect(
        counter.connect(addr1).transferOwnership(addr2.address)
      ).to.be.revertedWith("Only owner can call this function");
    });

    it("Cannot transfer to the zero address", async function () {
      await expect(
        counter.transferOwnership(ethers.ZeroAddress)
      ).to.be.revertedWith("New owner cannot be zero address");
    });

    it("New owner has permissions after ownership transfer", async function () {
      await counter.increment();
      await counter.transferOwnership(addr1.address);

      // New owner can decrement the count
      await counter.connect(addr1).decrement();
      expect(await counter.getCount()).to.equal(0);

      // Old owner cannot decrement the count
      await counter.increment();
      await expect(
        counter.connect(owner).decrement()
      ).to.be.revertedWith("Only owner can call this function");
    });
  });
});
