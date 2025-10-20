const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("PrivacyCreditScoring", function () {
  let creditScoring;
  let owner;
  let user1;
  let user2;

  beforeEach(async function () {
    [owner, user1, user2] = await ethers.getSigners();

    const PrivacyCreditScoring = await ethers.getContractFactory("PrivacyCreditScoring");
    creditScoring = await PrivacyCreditScoring.deploy();
    await creditScoring.waitForDeployment();
  });

  describe("Deployment", function () {
    it("Should set the right owner", async function () {
      expect(await creditScoring.owner()).to.equal(owner.address);
    });
  });

  describe("Submit Credit Data", function () {
    it("Should allow users to submit credit data", async function () {
      const incomeHash = ethers.keccak256(ethers.toUtf8Bytes("income:50000"));
      const debtHash = ethers.keccak256(ethers.toUtf8Bytes("debt:10000"));
      const paymentHash = ethers.keccak256(ethers.toUtf8Bytes("payment:good"));

      await expect(
        creditScoring.connect(user1).submitCreditData(incomeHash, debtHash, paymentHash)
      )
        .to.emit(creditScoring, "CreditDataSubmitted")
        .withArgs(user1.address, await ethers.provider.getBlock('latest').then(b => b.timestamp + 1));

      expect(await creditScoring.hasSubmittedData(user1.address)).to.be.true;
    });

    it("Should reject invalid data hashes", async function () {
      const zeroHash = ethers.ZeroHash;
      const validHash = ethers.keccak256(ethers.toUtf8Bytes("test"));

      await expect(
        creditScoring.connect(user1).submitCreditData(zeroHash, validHash, validHash)
      ).to.be.revertedWith("Invalid income hash");
    });
  });

  describe("Calculate Credit Score", function () {
    beforeEach(async function () {
      const incomeHash = ethers.keccak256(ethers.toUtf8Bytes("income:50000"));
      const debtHash = ethers.keccak256(ethers.toUtf8Bytes("debt:10000"));
      const paymentHash = ethers.keccak256(ethers.toUtf8Bytes("payment:good"));

      await creditScoring.connect(user1).submitCreditData(incomeHash, debtHash, paymentHash);
    });

    it("Should calculate credit score after data submission", async function () {
      await expect(creditScoring.connect(user1).calculateCreditScore())
        .to.emit(creditScoring, "CreditScoreCalculated");

      expect(await creditScoring.hasCalculatedScore(user1.address)).to.be.true;
    });

    it("Should fail if no data submitted", async function () {
      await expect(
        creditScoring.connect(user2).calculateCreditScore()
      ).to.be.revertedWith("No credit data found");
    });
  });

  describe("Authorization and View", function () {
    beforeEach(async function () {
      const incomeHash = ethers.keccak256(ethers.toUtf8Bytes("income:50000"));
      const debtHash = ethers.keccak256(ethers.toUtf8Bytes("debt:10000"));
      const paymentHash = ethers.keccak256(ethers.toUtf8Bytes("payment:good"));

      await creditScoring.connect(user1).submitCreditData(incomeHash, debtHash, paymentHash);
      await creditScoring.connect(user1).calculateCreditScore();
    });

    it("Should allow user to view their own score", async function () {
      const [score, timestamp] = await creditScoring.connect(user1).viewCreditScore(user1.address);
      expect(score).to.be.greaterThan(0);
      expect(score).to.be.lessThanOrEqual(1000);
    });

    it("Should allow authorized viewer to see score", async function () {
      await expect(
        creditScoring.connect(user1).grantViewAuthorization(user2.address)
      )
        .to.emit(creditScoring, "AuthorizationGranted")
        .withArgs(user1.address, user2.address);

      expect(await creditScoring.isAuthorized(user1.address, user2.address)).to.be.true;

      const [score] = await creditScoring.connect(user2).viewCreditScore(user1.address);
      expect(score).to.be.greaterThan(0);
    });

    it("Should prevent unauthorized viewers", async function () {
      await expect(
        creditScoring.connect(user2).viewCreditScore(user1.address)
      ).to.be.revertedWith("Not authorized to view this score");
    });

    it("Should allow revoking authorization", async function () {
      await creditScoring.connect(user1).grantViewAuthorization(user2.address);

      await expect(
        creditScoring.connect(user1).revokeViewAuthorization(user2.address)
      )
        .to.emit(creditScoring, "AuthorizationRevoked")
        .withArgs(user1.address, user2.address);

      expect(await creditScoring.isAuthorized(user1.address, user2.address)).to.be.false;

      await expect(
        creditScoring.connect(user2).viewCreditScore(user1.address)
      ).to.be.revertedWith("Not authorized to view this score");
    });

    it("Should allow owner to view any score", async function () {
      const [score] = await creditScoring.connect(owner).viewCreditScore(user1.address);
      expect(score).to.be.greaterThan(0);
    });
  });
});
