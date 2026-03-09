# solidityDemo - Project Context

## Project Overview

This is a **Web3 reverse recursive learning project**, designed for Solidity/smart contract beginners. The project uses a "complex to simple" reverse learning approach: first showcasing complete DeFi/NFT/DAO applications, then gradually breaking them down to fundamental concepts.

- **Version**: Solidity ^0.8.20
- **Framework**: Hardhat 2.19.0
- **Main Dependencies**: OpenZeppelin Contracts ^5.0.0
- **Networks**: Hardhat Local (ChainID: 1337), Sepolia Testnet
- **Contract Verification**: Sourcify (always use Sourcify, not Etherscan)

---

## Project Structure

```
solidityDemo/
├── contracts/           # Solidity contract source code
│   ├── 01_BasicStorage.sol      # Basic storage contract
│   ├── 02_Counter.sol            # Counter contract
│   ├── 03_SimpleToken.sol        # ERC20 token
│   ├── 04_VotingSystem.sol       # Voting system
│   ├── 05_SimpleNFT.sol          # ERC721 NFT
│   ├── 06_SimpleDeFi.sol         # DeFi staking pool
│   ├── 07_MyToken.sol            # Advanced token
│   ├── 08_AdvancedToken.sol      # Advanced token (with advanced features)
│   ├── 09_RoleBasedContract.sol  # Role-based access control
│   ├── 10_MyNFT.sol              # Advanced NFT
│   ├── 11_DAO.sol                # DAO governance
│   ├── 12_NFTMarketplace.sol     # NFT marketplace
│   ├── 13_LiquidityMining.sol    # Liquidity mining
│   ├── 14_SimpleDEX.sol          # Decentralized exchange (Uniswap V2 principles)
│   └── 15_FlashLoanDemo.sol      # Flash loan price manipulation attack demo
├── test/               # Hardhat test files
├── scripts/            # Deployment scripts
├── frontend/           # React frontend application
├── artifacts/          # Compiled artifacts
├── cache/              # Build cache
├── hardhat.config.js   # Hardhat configuration
└── package.json        # NPM configuration
```

---

## Current Focus: DEX & Flash Loan Attacks

### Core Contracts

| Contract | Purpose |
|----------|---------|
| [14_SimpleDEX.sol](contracts/14_SimpleDEX.sol) | Uniswap V2 style DEX with TWAP oracle |
| [15_FlashLoanDemo.sol](contracts/15_FlashLoanDemo.sol) | Flash loan price manipulation attack demo |

### 14_SimpleDEX.sol - Decentralized Exchange

**Core Features**:
- Constant product AMM (`x * y = k`)
- Add/remove liquidity
- Token swaps (0.3% fee)
- **TWAP price oracle** (anti-price manipulation)

**TWAP Working Principle**:
```
Cumulative price += (reserveB / reserveA) × time elapsed
TWAP = (cumulative_price_now - cumulative_price_snapshot) / time_diff
```

### 15_FlashLoanDemo.sol - Attack Demo

**Three contracts**:

| Contract | Purpose | Security |
|----------|---------|----------|
| `VulnerableLending` | Lending protocol using spot price | ❌ Vulnerable |
| `SafeLending` | Lending protocol using TWAP price | ✅ Attack-resistant |
| `PriceAttacker` | Demonstrates attack flow | Demo only |

**Attack Principle**:
```
1. Flash loan borrows large amount of TKB
2. Use TKB to buy TKA → pumps TKA price
3. Borrow more TKB at inflated price
4. Repay flash loan, keep profit
```

---

## Development Environment

### Solidity Compiler
```javascript
version: "0.8.20"
optimizer: { enabled: true, runs: 200 }
```

### Network Configuration
- **Hardhat Local**: ChainID 1337
- **Sepolia Testnet**: Configured via .env

### Common Commands
```bash
npm run compile     # Compile contracts
npm run test        # Run tests
npm run node        # Start local node
npm run deploy      # Deploy contracts
```

---

## Learning Path

### Beginner
1. [01_BasicStorage.sol](contracts/01_BasicStorage.sol) - State variables, events
2. [02_Counter.sol](contracts/02_Counter.sol) - msg.sender, modifier

### Intermediate
3. [03_SimpleToken.sol](contracts/03_SimpleToken.sol) - ERC20
4. [04_VotingSystem.sol](contracts/04_VotingSystem.sol) - Voting system

### Advanced
5. [14_SimpleDEX.sol](contracts/14_SimpleDEX.sol) - AMM, TWAP
6. [15_FlashLoanDemo.sol](contracts/15_FlashLoanDemo.sol) - Price oracle attacks

---

## Important Documentation

| File | Content |
|------|---------|
| [README.md](README.md) | Project overview |
| [CONCEPTS.md](CONCEPTS.md) | Core concepts reference |
| [SECURITY.md](SECURITY.md) | Security best practices |
| [DEFI_LEARNING_GUIDE.md](DEFI_LEARNING_GUIDE.md) | DeFi learning guide |
