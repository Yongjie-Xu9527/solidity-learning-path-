# SimpleDEX Frontend

Frontend application for the SimpleDEX decentralized exchange, built with React + ethers.js + TailwindCSS.

## Features

- **Token Swap**: Supports bidirectional TokenA/TokenB swapping
- **Liquidity Management**: Add/remove liquidity
- **Pool Information**: Real-time view of reserves, prices, and K value
- **Protocol Fee Info**: View accumulated protocol fees
- **TWAP Oracle**: Time-Weighted Average Price calculation

## Tech Stack

- **React 18**: UI framework
- **ethers.js v6**: Web3 interaction library
- **TailwindCSS**: Styling framework
- **Vite**: Build tool

## Install Dependencies

```bash
cd frontend
npm install
```

## Configuration

Contract addresses are configured in `src/utils/contracts.js`:

- **Sepolia Testnet**: Default configuration
- **Hardhat Local**: Local development

## Run Development Server

```bash
npm run dev
```

Visit `http://localhost:3000`

## Build

```bash
npm run build
```

## Preview Build Result

```bash
npm run preview
```

## Usage Guide

### 1. Connect Wallet

Click the "Connect Wallet" button. Make sure your MetaMask is connected to the Sepolia testnet or Hardhat local network.

### 2. Add Liquidity

For first-time use, you need to add liquidity:
- Enter the amounts of TokenA and TokenB
- Set slippage protection (optional)
- Click "Add Liquidity"

### 3. Token Swap

- Select swap direction (TokenA -> TokenB or TokenB -> TokenA)
- Enter the swap amount
- View expected output and price impact
- Set minimum output amount (slippage protection)
- Click "Execute Swap"

### 4. Remove Liquidity

- Enter the amount of LP Tokens to remove
- View estimated token amounts you will receive
- Set slippage protection (optional)
- Click "Remove Liquidity"

### 5. TWAP Price Oracle

- Click "Get Snapshot" to save the current price state
- Wait for some time (recommended at least a few minutes)
- Click "Calculate TWAP" to get the time-weighted average price

## Project Structure

```
frontend/
├── src/
│   ├── components/       # React components
│   │   ├── Header.jsx
│   │   ├── WalletSection.jsx
│   │   ├── BalanceCard.jsx
│   │   ├── PoolInfoCard.jsx
│   │   ├── SwapCard.jsx
│   │   ├── LiquidityCard.jsx
│   │   ├── ProtocolFeeCard.jsx
│   │   └── TWAPCard.jsx
│   ├── contexts/         # React Context
│   │   └── Web3Context.jsx
│   ├── hooks/            # Custom Hooks
│   │   └── useContractData.js
│   ├── utils/            # Utility functions
│   │   ├── contracts.js  # Contract config and ABI
│   │   └── formatters.js # Formatting functions
│   ├── App.jsx           # Main application component
│   ├── main.jsx          # Entry file
│   └── index.css         # Stylesheet
├── index.html
├── package.json
├── vite.config.js
├── tailwind.config.js
└── postcss.config.js
```

## Security Notice

**For learning purposes only** - This is an educational project and is not recommended for production use.

- Only run on Sepolia testnet or Hardhat local network
- Do not use real assets on mainnet
- Code has not been security audited

## Learning Resources

- [Uniswap V2 Documentation](https://docs.uniswap.org/contracts/v2/overview)
- [ethers.js Documentation](https://docs.ethers.org/v6/)
- [React Documentation](https://react.dev/)
- [TailwindCSS Documentation](https://tailwindcss.com/docs)

## License

MIT
