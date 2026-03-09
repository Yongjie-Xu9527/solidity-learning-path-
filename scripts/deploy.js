// Deploy script - Deploy DEX-related contracts
const hre = require("hardhat");

async function main() {
  console.log("Starting contract deployment...\n");

  const [deployer] = await hre.ethers.getSigners();
  console.log("Deployer account:", deployer.address);
  console.log("Account balance:", (await hre.ethers.provider.getBalance(deployer.address)).toString(), "\n");

  // 1. Deploy TokenA
  console.log("1. Deploying TokenA...");
  const TokenA = await hre.ethers.getContractFactory("SimpleToken");
  const tokenA = await TokenA.deploy("Token A", "TKA", hre.ethers.parseEther("1000000"));
  await tokenA.waitForDeployment();
  console.log("✓ TokenA deployed at:", await tokenA.getAddress(), "\n");

  // 2. Deploy TokenB
  console.log("2. Deploying TokenB...");
  const TokenB = await hre.ethers.getContractFactory("SimpleToken");
  const tokenB = await TokenB.deploy("Token B", "TKB", hre.ethers.parseEther("1000000"));
  await tokenB.waitForDeployment();
  console.log("✓ TokenB deployed at:", await tokenB.getAddress(), "\n");

  // 3. Deploy SimpleDEX
  console.log("3. Deploying SimpleDEX...");
  const SimpleDEX = await hre.ethers.getContractFactory("SimpleDEX");
  const simpleDEX = await SimpleDEX.deploy(await tokenA.getAddress(), await tokenB.getAddress());
  await simpleDEX.waitForDeployment();
  console.log("✓ SimpleDEX deployed at:", await simpleDEX.getAddress(), "\n");

  const deployedAddresses = {
    TokenA: await tokenA.getAddress(),
    TokenB: await tokenB.getAddress(),
    SimpleDEX: await simpleDEX.getAddress(),
  };

  console.log("=== Deployment Complete ===");
  console.log(JSON.stringify(deployedAddresses, null, 2));

  // Save to file
  const fs = require("fs");
  fs.writeFileSync("deployed-addresses.json", JSON.stringify(deployedAddresses, null, 2));
  console.log("\nContract addresses saved to deployed-addresses.json");

  // Auto-update frontend contracts.js
  const contractsJs = `// Contract address configuration
export const CONTRACT_ADDRESSES = {
  11155111: { // Sepolia Testnet
    TokenA: '0x8F22c033422F990bCbdF23349019B9E9cf9B85e8',
    TokenB: '0x0D838cFB49d26d4bE27652D7E077C3F412f4d87C',
    SimpleDEX: '0x065b86FCACe472be9b88E68bFA12E9de3d92389A'
  },
  1337: { // Hardhat Local Network
    TokenA: '${await tokenA.getAddress()}',
    TokenB: '${await tokenB.getAddress()}',
    SimpleDEX: '${await simpleDEX.getAddress()}'
  }
};
`;
  const path = require("path");
  const contractsJsPath = path.join(__dirname, "../frontend/src/utils/contracts.js");
  const existingContent = fs.readFileSync(contractsJsPath, "utf8");
  const abiStart = existingContent.indexOf("// ERC20 ABI");
  fs.writeFileSync(contractsJsPath, contractsJs + "\n" + existingContent.slice(abiStart));
  console.log("Frontend contract addresses auto-updated in frontend/src/utils/contracts.js");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
