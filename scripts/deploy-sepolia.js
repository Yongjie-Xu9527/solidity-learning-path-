const hre = require("hardhat");

async function main() {
  console.log("\n🚀 Starting deployment to Sepolia testnet...\n");

  const [deployer] = await hre.ethers.getSigners();
  
  console.log("📍 Deployer account:", deployer.address);
  console.log("💰 Account balance:", hre.ethers.formatEther(
    await hre.ethers.provider.getBalance(deployer.address)
  ), "ETH\n");

  // Deploy BasicStorage
  console.log("1️⃣ Deploying BasicStorage...");
  const BasicStorage = await hre.ethers.getContractFactory("BasicStorage");
  const basicStorage = await BasicStorage.deploy(42);
  await basicStorage.waitForDeployment();
  console.log("✅ BasicStorage:", await basicStorage.getAddress());

  // Deploy SimpleToken
  console.log("\n2️⃣ Deploying SimpleToken...");
  const SimpleToken = await hre.ethers.getContractFactory("SimpleToken");
  const token = await SimpleToken.deploy(
    "MyToken",
    "MTK",
    hre.ethers.parseEther("1000000")
  );
  await token.waitForDeployment();
  console.log("✅ SimpleToken:", await token.getAddress());

  // Deploy SimpleNFT
  console.log("\n3️⃣ Deploying SimpleNFT...");
  const SimpleNFT = await hre.ethers.getContractFactory("SimpleNFT");
  const nft = await SimpleNFT.deploy("MyNFT", "MNFT");
  await nft.waitForDeployment();
  console.log("✅ SimpleNFT:", await nft.getAddress());

  // Deploy DAO
  console.log("\n4️⃣ Deploying DAO...");
  const DAO = await hre.ethers.getContractFactory("DAO");
  const dao = await DAO.deploy(await token.getAddress());
  await dao.waitForDeployment();
  console.log("✅ DAO:", await dao.getAddress());

  // Save deployed addresses
  const deployedAddresses = {
    network: "sepolia",
    deployer: deployer.address,
    contracts: {
      BasicStorage: await basicStorage.getAddress(),
      SimpleToken: await token.getAddress(),
      SimpleNFT: await nft.getAddress(),
      DAO: await dao.getAddress(),
    }
  };

  console.log("\n" + "=".repeat(60));
  console.log("🎉 Deployment complete!");
  console.log("=".repeat(60));
  console.log(JSON.stringify(deployedAddresses, null, 2));

  // Save to file
  const fs = require("fs");
  fs.writeFileSync(
    "deployed-sepolia.json",
    JSON.stringify(deployedAddresses, null, 2)
  );
  console.log("\n📄 Deployed addresses saved to deployed-sepolia.json");
  
  console.log("\n📝 Next steps:");
  console.log("1. View contracts on Etherscan:");
  console.log(`   https://sepolia.etherscan.io/address/${await basicStorage.getAddress()}`);
  console.log("\n2. Verify contracts:");
  console.log(`   npx hardhat verify --network sepolia ${await basicStorage.getAddress()} 42`);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });