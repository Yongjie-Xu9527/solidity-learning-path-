const hre = require("hardhat");

async function main() {
  console.log("\n🚀 Deploying SimpleDEX to Sepolia testnet...\n");

  const [deployer] = await hre.ethers.getSigners();

  console.log("📍 Deployer account:", deployer.address);
  const balance = await hre.ethers.provider.getBalance(deployer.address);
  console.log("💰 Account balance:", hre.ethers.formatEther(balance), "ETH");

  if (balance < hre.ethers.parseEther("0.01")) {
    console.log("\n⚠️  Insufficient balance! Please get Sepolia test tokens first:");
    console.log("   https://sepoliafaucet.com/");
    console.log("   https://faucet.quicknode.com/ethereum/sepolia");
    return;
  }

  // 1. Deploy TokenA
  console.log("\n1️⃣ Deploying TokenA (TKA)...");
  const Token = await hre.ethers.getContractFactory("AdvancedToken");
  const tokenA = await Token.deploy(hre.ethers.parseEther("1000000"));
  await tokenA.waitForDeployment();
  const tokenAAddress = await tokenA.getAddress();
  console.log("✅ TokenA:", tokenAAddress);

  // 2. Deploy TokenB
  console.log("\n2️⃣ Deploying TokenB (TKB)...");
  const tokenB = await Token.deploy(hre.ethers.parseEther("1000000"));
  await tokenB.waitForDeployment();
  const tokenBAddress = await tokenB.getAddress();
  console.log("✅ TokenB:", tokenBAddress);

  // 3. Deploy SimpleDEX
  console.log("\n3️⃣ Deploying SimpleDEX...");
  const SimpleDEX = await hre.ethers.getContractFactory("SimpleDEX");
  const dex = await SimpleDEX.deploy(tokenAAddress, tokenBAddress);
  await dex.waitForDeployment();
  const dexAddress = await dex.getAddress();
  console.log("✅ SimpleDEX:", dexAddress);

  // Save deployment info
  const deployedAddresses = {
    network: "sepolia",
    chainId: 11155111,
    deployer: deployer.address,
    timestamp: new Date().toISOString(),
    contracts: {
      TokenA: tokenAAddress,
      TokenB: tokenBAddress,
      SimpleDEX: dexAddress,
    }
  };

  console.log("\n" + "=".repeat(60));
  console.log("🎉 Deployment complete!");
  console.log("=".repeat(60));
  console.log(JSON.stringify(deployedAddresses, null, 2));

  // Save to file
  const fs = require("fs");
  fs.writeFileSync(
    "deployed-dex-sepolia.json",
    JSON.stringify(deployedAddresses, null, 2)
  );
  console.log("\n📄 Deployment info saved to deployed-dex-sepolia.json");

  // Next steps
  console.log("\n📝 Next steps:");
  console.log("\n1️⃣ View contracts on Etherscan:");
  console.log(`   https://sepolia.etherscan.io/address/${dexAddress}`);

  console.log("\n2️⃣ Verify contracts:");
  console.log(`   npx hardhat verify --network sepolia ${dexAddress} "${tokenAAddress}" "${tokenBAddress}"`);

  console.log("\n3️⃣ Add tokens to MetaMask:");
  console.log(`   TokenA: ${tokenAAddress}`);
  console.log(`   TokenB: ${tokenBAddress}`);

  console.log("\n4️⃣ Interact with contracts:");
  console.log("   You can call functions directly on Etherscan's Write Contract page");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
