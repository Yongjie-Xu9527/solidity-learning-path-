// Contract address configuration
export const CONTRACT_ADDRESSES = {
  11155111: { // Sepolia Testnet
    TokenA: '0x8F22c033422F990bCbdF23349019B9E9cf9B85e8',
    TokenB: '0x0D838cFB49d26d4bE27652D7E077C3F412f4d87C',
    SimpleDEX: '0x065b86FCACe472be9b88E68bFA12E9de3d92389A'
  },
  1337: { // Hardhat Local Network
    TokenA: '0x0165878A594ca255338adfa4d48449f69242Eb8F',
    TokenB: '0xa513E6E4b8f2a923D98304ec87F64353C4D5C853',
    SimpleDEX: '0x2279B7A0a67DB372996a5FaB50D91eAA73d2eBe6'
  }
};

// ERC20 ABI
export const ERC20_ABI = [
  'function balanceOf(address owner) view returns (uint256)',
  'function allowance(address owner, address spender) view returns (uint256)',
  'function approve(address spender, uint256 amount) returns (bool)',
  'function transfer(address to, uint256 amount) returns (bool)',
  'function totalSupply() view returns (uint256)',
  'function decimals() view returns (uint8)',
  'function symbol() view returns (string)',
  'function name() view returns (string)',
  'event Approval(address indexed owner, address indexed spender, uint256 value)',
  'event Transfer(address indexed from, address indexed to, uint256 value)'
];

// SimpleDEX ABI
export const DEX_ABI = [
  // Liquidity Functions
  'function addLiquidity(uint256 amountADesired, uint256 amountBDesired, uint256 amountAMin, uint256 amountBMin) external returns (uint256 amountA, uint256 amountB, uint256 liquidity)',
  'function removeLiquidity(uint256 liquidity, uint256 amountAMin, uint256 amountBMin) external returns (uint256 amountA, uint256 amountB)',

  // Swap Functions
  'function swap(address tokenIn, uint256 amountIn, uint256 amountOutMin, uint256 deadline) external returns (uint256 amountOut)',
  'function getAmountOut(uint256 amountIn, address tokenIn) external view returns (uint256 amountOut)',
  'function calculateSwapOutput(uint256 amountIn, address tokenIn) external view returns (uint256 amountOut)',
  'function calculateSwapInput(uint256 amountOut, address tokenOut) external view returns (uint256 amountIn)',

  // Query Functions
  'function getReserves() external view returns (uint256 reserveA, uint256 reserveB)',
  'function getPrice() external view returns (uint256 priceAPerB, uint256 priceBPerA)',
  'function getPriceImpact(uint256 amountIn, address tokenIn) external view returns (uint256 priceImpact)',
  'function getK() external view returns (uint256)',
  'function getSnapshot() external view returns (tuple(uint256 priceACumulative, uint256 priceBCumulative, uint32 timestamp) memory)',
  'function getTWAP(tuple(uint256 priceACumulative, uint256 priceBCumulative, uint32 timestamp) memory snapshot) external view returns (uint256 twapA, uint256 twapB)',

  // Protocol Fee Functions
  'function getProtocolFee() external view returns (uint256 feeA, uint256 feeB)',
  'function withdrawProtocolFee() external',
  'function setFeeRecipient(address newRecipient) external',
  'function feeRecipient() external view returns (address)',
  'function protocolFeeA() external view returns (uint256)',
  'function protocolFeeB() external view returns (uint256)',

  // State Variables
  'function tokenA() external view returns (address)',
  'function tokenB() external view returns (address)',
  'function reserveA() external view returns (uint256)',
  'function reserveB() external view returns (uint256)',
  'function totalSupply() external view returns (uint256)',
  'function balanceOf(address owner) external view returns (uint256)',
  'function priceACumulativeLast() external view returns (uint256)',
  'function priceBCumulativeLast() external view returns (uint256)',
  'function blockTimestampLast() external view returns (uint32)',

  // Emergency Functions
  'function pause() external',
  'function unpause() external',
  'function emergencyWithdraw(uint256 liquidity) external returns (uint256 amountA, uint256 amountB)',
  'function paused() external view returns (bool)',

  // Events
  'event LiquidityAdded(address indexed provider, uint256 amountA, uint256 amountB, uint256 liquidity)',
  'event LiquidityRemoved(address indexed provider, uint256 amountA, uint256 amountB, uint256 liquidity)',
  'event Swap(address indexed user, address indexed tokenIn, address indexed tokenOut, uint256 amountIn, uint256 amountOut)',
  'event Sync(uint256 reserveA, uint256 reserveB)',
  'event TWAPUpdated(uint256 priceACumulativeLast, uint256 priceBCumulativeLast, uint32 blockTimestampLast)',
  'event ProtocolFeeAccrued(uint256 feeA, uint256 feeB)',
  'event ProtocolFeeWithdrawn(address indexed recipient, uint256 amountA, uint256 amountB)'
];

// Network configuration
export const NETWORKS = {
  11155111: {
    name: 'Sepolia',
    rpcUrl: 'https://sepolia.infura.io/v3/',
    blockExplorer: 'https://sepolia.etherscan.io'
  },
  1337: {
    name: 'Hardhat Local',
    rpcUrl: 'http://127.0.0.1:8545',
    blockExplorer: ''
  }
};
