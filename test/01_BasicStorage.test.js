const { expect } = require("chai");
const { ethers } = require("hardhat");

/**
 * BasicStorage Contract Tests
 * Learning points:
 * - How to write smart contract tests
 * - How to deploy contracts
 * - How to call contract functions
 * - How to verify results
 */
describe("BasicStorage Contract Tests", function () {
  let basicStorage;
  let owner;
  let addr1;

  // Deploy a new contract before each test
  beforeEach(async function () {
    [owner, addr1] = await ethers.getSigners();
    const BasicStorage = await ethers.getContractFactory("BasicStorage");
    basicStorage = await BasicStorage.deploy(100); // Initial value 100
    await basicStorage.waitForDeployment();
  });

  describe("Deployment Tests", function () {
    it("Should correctly set the initial number", async function () {
      expect(await basicStorage.getNumber()).to.equal(100);
    });

    it("Should correctly set the initial text", async function () {
      expect(await basicStorage.getText()).to.equal("Hello Web3!");
    });
  });

  describe("Number Operation Tests", function () {
    it("Should be able to set a new number", async function () {
      await basicStorage.setNumber(200);
      expect(await basicStorage.getNumber()).to.equal(200);
    });

    it("Should be able to increment the number", async function () {
      await basicStorage.increment();
      expect(await basicStorage.getNumber()).to.equal(101);
    });

    it("Should be able to decrement the number", async function () {
      await basicStorage.decrement();
      expect(await basicStorage.getNumber()).to.equal(99);
    });

    it("Should not be able to decrement when number is 0", async function () {
      await basicStorage.setNumber(0);
      await expect(basicStorage.decrement()).to.be.revertedWith(
        "Number cannot be negative"
      );
    });
  });

  describe("Text Operation Tests", function () {
    it("Should be able to set new text", async function () {
      await basicStorage.setText("New Text");
      expect(await basicStorage.getText()).to.equal("New Text");
    });
  });

  describe("Event Tests", function () {
    it("Setting a number should emit an event", async function () {
      await expect(basicStorage.setNumber(200))
        .to.emit(basicStorage, "NumberUpdated")
        .withArgs(100, 200);
    });

    it("Setting text should emit an event", async function () {
      await expect(basicStorage.setText("New Text"))
        .to.emit(basicStorage, "TextUpdated")
        .withArgs("Hello Web3!", "New Text");
    });
  });
});
