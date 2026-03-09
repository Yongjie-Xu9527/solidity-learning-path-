const hre = require("hardhat");

/**
 * Interactive Learning Script
 *
 * This script deploys all contracts and demonstrates their features.
 * Suitable for beginners to understand how contracts actually work.
 */

async function main() {
    console.log("\n🚀 Starting deployment and interaction demo...\n");
    
    const [deployer, user1, user2] = await hre.ethers.getSigners();
    
    console.log("📍 Using account:", deployer.address);
    console.log("💰 Account balance:", hre.ethers.formatEther(await hre.ethers.provider.getBalance(deployer.address)), "ETH\n");
    
    // ========================================
    // Level 1: BasicStorage - Basic Storage
    // ========================================
    console.log("=" .repeat(60));
    console.log("📦 Level 1: BasicStorage - Basic Storage Contract");
    console.log("=" .repeat(60));
    
    const BasicStorage = await hre.ethers.getContractFactory("BasicStorage");
    const storage = await BasicStorage.deploy(42);
    await storage.waitForDeployment();
    console.log("✅ Contract address:", await storage.getAddress());

    console.log("\n🔍 Reading initial data:");
    console.log("   Number:", (await storage.getNumber()).toString());
    console.log("   Text:", await storage.getText());

    console.log("\n✏️  Modifying data:");
    await storage.setNumber(100);
    await storage.setText("Hello Web3!");
    console.log("   New number:", (await storage.getNumber()).toString());
    console.log("   New text:", await storage.getText());

    console.log("\n🔢 Testing increment/decrement:");
    await storage.increment();
    console.log("   After increment:", (await storage.getNumber()).toString());
    await storage.decrement();
    console.log("   After decrement:", (await storage.getNumber()).toString());
    
    // ========================================
    // Level 2: Counter - Counter
    // ========================================
    console.log("\n" + "=".repeat(60));
    console.log("🔢 Level 2: Counter - Counter Contract");
    console.log("=" .repeat(60));
    
    const Counter = await hre.ethers.getContractFactory("Counter");
    const counter = await Counter.deploy();
    await counter.waitForDeployment();
    console.log("✅ Contract address:", await counter.getAddress());

    console.log("\n👤 Contract owner:", await counter.getOwner());
    console.log("📊 Initial count:", (await counter.getCount()).toString());

    console.log("\n➕ Users incrementing count:");
    await counter.connect(user1).increment();
    await counter.connect(user1).increment();
    await counter.connect(user2).increment();
    console.log("   Global count:", (await counter.getCount()).toString());
    console.log("   User1 count:", (await counter.getUserCount(user1.address)).toString());
    console.log("   User2 count:", (await counter.getUserCount(user2.address)).toString());

    console.log("\n🔒 Testing access control:");
    try {
        await counter.connect(user1).reset();
        console.log("   ❌ Should not succeed!");
    } catch (error) {
        console.log("   ✅ Non-owner cannot reset (as expected)");
    }

    await counter.reset();
    console.log("   ✅ Owner reset successful, new count:", (await counter.getCount()).toString());
    
    // ========================================
    // Level 3: SimpleToken - Token
    // ========================================
    console.log("\n" + "=".repeat(60));
    console.log("🪙 Level 3: SimpleToken - Token Contract");
    console.log("=" .repeat(60));
    
    const SimpleToken = await hre.ethers.getContractFactory("SimpleToken");
    const token = await SimpleToken.deploy("MyToken", "MTK", hre.ethers.parseEther("1000000"));
    await token.waitForDeployment();
    console.log("✅ Contract address:", await token.getAddress());

    console.log("\n📋 Token info:");
    console.log("   Name:", await token.name());
    console.log("   Symbol:", await token.symbol());
    console.log("   Total supply:", hre.ethers.formatEther(await token.totalSupply()), "MTK");
    console.log("   Deployer balance:", hre.ethers.formatEther(await token.balanceOf(deployer.address)), "MTK");

    console.log("\n💸 Transfer test:");
    await token.transfer(user1.address, hre.ethers.parseEther("1000"));
    console.log("   User1 balance:", hre.ethers.formatEther(await token.balanceOf(user1.address)), "MTK");

    console.log("\n✅ Approval and delegated transfer:");
    await token.connect(user1).approve(deployer.address, hre.ethers.parseEther("500"));
    console.log("   Allowance:", hre.ethers.formatEther(await token.allowance(user1.address, deployer.address)), "MTK");

    await token.transferFrom(user1.address, user2.address, hre.ethers.parseEther("200"));
    console.log("   User1 balance:", hre.ethers.formatEther(await token.balanceOf(user1.address)), "MTK");
    console.log("   User2 balance:", hre.ethers.formatEther(await token.balanceOf(user2.address)), "MTK");
    
    // ========================================
    // Level 4: VotingSystem - Voting System
    // ========================================
    console.log("\n" + "=".repeat(60));
    console.log("🗳️  Level 4: VotingSystem - Voting System");
    console.log("=" .repeat(60));
    
    const VotingSystem = await hre.ethers.getContractFactory("VotingSystem");
    const voting = await VotingSystem.deploy();
    await voting.waitForDeployment();
    console.log("✅ Contract address:", await voting.getAddress());

    console.log("\n👥 Registering voters:");
    await voting.registerVoter(user1.address);
    await voting.registerVoter(user2.address);
    console.log("   ✅ User1 and User2 registered");

    console.log("\n📝 Creating proposal:");
    await voting.connect(user1).createProposal("Proposal: Increase community budget", 60);
    console.log("   ✅ Proposal created");

    const proposal = await voting.getProposal(1);
    console.log("   Proposal ID:", proposal.id.toString());
    console.log("   Description:", proposal.description);
    console.log("   Proposer:", proposal.proposer);

    console.log("\n🗳️  Voting:");
    await voting.connect(user1).vote(1);
    await voting.connect(user2).vote(1);
    const updatedProposal = await voting.getProposal(1);
    console.log("   ✅ Current votes:", updatedProposal.voteCount.toString());
    
    // ========================================
    // Level 5: SimpleNFT - NFT
    // ========================================
    console.log("\n" + "=".repeat(60));
    console.log("🎨 Level 5: SimpleNFT - NFT Contract");
    console.log("=" .repeat(60));
    
    const SimpleNFT = await hre.ethers.getContractFactory("SimpleNFT");
    const nft = await SimpleNFT.deploy("MyNFT", "MNFT");
    await nft.waitForDeployment();
    console.log("✅ Contract address:", await nft.getAddress());

    console.log("\n🎨 Minting NFTs:");
    await nft.mint(user1.address, "ipfs://QmExample1");
    await nft.mint(user1.address, "ipfs://QmExample2");
    await nft.mint(user2.address, "ipfs://QmExample3");
    console.log("   ✅ 3 NFTs minted");

    console.log("\n👤 Querying ownership:");
    console.log("   NFT #1 owner:", await nft.ownerOf(1));
    console.log("   NFT #2 owner:", await nft.ownerOf(2));
    console.log("   NFT #3 owner:", await nft.ownerOf(3));
    console.log("   User1 owns:", (await nft.balanceOf(user1.address)).toString(), "NFT(s)");
    console.log("   User2 owns:", (await nft.balanceOf(user2.address)).toString(), "NFT(s)");

    console.log("\n📤 Transferring NFT:");
    await nft.connect(user1).transfer(user2.address, 1);
    console.log("   ✅ NFT #1 transferred to User2");
    console.log("   User1 now owns:", (await nft.balanceOf(user1.address)).toString(), "NFT(s)");
    console.log("   User2 now owns:", (await nft.balanceOf(user2.address)).toString(), "NFT(s)");
    
    // ========================================
    // Level 6: SimpleDeFi - DeFi Staking
    // ========================================
    console.log("\n" + "=".repeat(60));
    console.log("🏦 Level 6: SimpleDeFi - DeFi Staking Pool");
    console.log("=" .repeat(60));
    
    const SimpleDeFi = await hre.ethers.getContractFactory("SimpleDeFi");
    const defi = await SimpleDeFi.deploy();
    await defi.waitForDeployment();
    console.log("✅ Contract address:", await defi.getAddress());

    console.log("\n💰 Funding contract:");
    await defi.fundContract({ value: hre.ethers.parseEther("10") });
    console.log("   Contract balance:", hre.ethers.formatEther(await defi.getContractBalance()), "ETH");

    console.log("\n🔒 Users staking:");
    await defi.connect(user1).stake({ value: hre.ethers.parseEther("1") });
    await defi.connect(user2).stake({ value: hre.ethers.parseEther("2") });
    console.log("   User1 staked:", hre.ethers.formatEther((await defi.getStakeInfo(user1.address)).amount), "ETH");
    console.log("   User2 staked:", hre.ethers.formatEther((await defi.getStakeInfo(user2.address)).amount), "ETH");
    console.log("   Total staked:", hre.ethers.formatEther(await defi.totalStaked()), "ETH");

    console.log("\n⏰ Simulating time passage...");
    console.log("   (In a real environment you would need to wait, this is just a demo)");

    const reward1 = await defi.calculateReward(user1.address);
    const reward2 = await defi.calculateReward(user2.address);
    console.log("   User1 pending reward:", hre.ethers.formatEther(reward1), "ETH");
    console.log("   User2 pending reward:", hre.ethers.formatEther(reward2), "ETH");
    
    // ========================================
    // Summary
    // ========================================
    console.log("\n" + "=".repeat(60));
    console.log("🎉 All contracts deployed and interactions complete!");
    console.log("=" .repeat(60));

    console.log("\n📊 Contract address summary:");
    console.log("   BasicStorage:", await storage.getAddress());
    console.log("   Counter:      ", await counter.getAddress());
    console.log("   SimpleToken:  ", await token.getAddress());
    console.log("   VotingSystem: ", await voting.getAddress());
    console.log("   SimpleNFT:    ", await nft.getAddress());
    console.log("   SimpleDeFi:   ", await defi.getAddress());
    
    console.log("\n💡 Learning tips:");
    console.log("   1. Review the source code of each contract to understand how they work");
    console.log("   2. Run the test files to see more detailed feature demonstrations");
    console.log("   3. Try modifying contracts and adding new features");
    console.log("   4. Start from Level 6 and learn in reverse to understand each concept");

    console.log("\n🚀 Next steps:");
    console.log("   - Run: npm run test");
    console.log("   - Read: README.md");
    console.log("   - Learn: Start from contracts/06_SimpleDeFi.sol\n");
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error(error);
        process.exit(1);
    });
