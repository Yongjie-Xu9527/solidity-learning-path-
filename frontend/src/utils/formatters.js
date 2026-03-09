// Formatting utility functions

/**
 * Format token amount
 * @param {bigint|string|number} amount - Token amount
 * @param {number} decimals - Number of decimal places
 * @returns {string} Formatted string
 */
export function formatTokenAmount(amount, decimals = 18) {
  if (!amount) return '0';
  const num = typeof amount === 'bigint' ? Number(amount) : Number(amount);
  return (num / Math.pow(10, decimals)).toFixed(4);
}

/**
 * Parse token amount
 * @param {string|number} amount - Token amount string
 * @param {number} decimals - Number of decimal places
 * @returns {bigint} Parsed bigint
 */
export function parseTokenAmount(amount, decimals = 18) {
  if (!amount || amount === '') return 0n;
  const num = parseFloat(amount);
  if (isNaN(num)) return 0n;
  return BigInt(Math.floor(num * Math.pow(10, decimals)));
}

/**
 * Format address
 * @param {string} address - Ethereum address
 * @returns {string} Shortened address
 */
export function formatAddress(address) {
  if (!address) return '';
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
}

/**
 * Format timestamp
 * @param {number} timestamp - Unix timestamp
 * @returns {string} Formatted time
 */
export function formatTimestamp(timestamp) {
  if (!timestamp) return '';
  const date = new Date(Number(timestamp) * 1000);
  return date.toLocaleString('en-US', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  });
}

/**
 * Format percentage
 * @param {number} value - Value
 * @param {number} total - Total
 * @returns {string} Percentage string
 */
export function formatPercentage(value, total) {
  if (!total || total === 0n) return '0%';
  const num = typeof value === 'bigint' ? Number(value) : value;
  const denom = typeof total === 'bigint' ? Number(total) : total;
  return ((num / denom) * 100).toFixed(2) + '%';
}

/**
 * Format basis points to percentage
 * @param {number|string} basisPoints - Basis points (100 = 1%)
 * @returns {string} Percentage string
 */
export function formatBasisPoints(basisPoints) {
  if (!basisPoints) return '0%';
  const bp = typeof basisPoints === 'bigint' ? Number(basisPoints) : basisPoints;
  return (bp / 100).toFixed(2) + '%';
}

/**
 * Truncate hash
 * @param {string} hash - Transaction hash
 * @returns {string} Shortened hash
 */
export function formatHash(hash) {
  if (!hash) return '';
  return `${hash.slice(0, 10)}...${hash.slice(-8)}`;
}

/**
 * Calculate price impact
 * @param {bigint} idealOut - Ideal output
 * @param {bigint} actualOut - Actual output
 * @returns {string} Price impact percentage
 */
export function calculatePriceImpact(idealOut, actualOut) {
  if (!idealOut || idealOut === 0n) return '0%';
  const impact = (Number(idealOut - actualOut) / Number(idealOut)) * 100;
  return impact.toFixed(2) + '%';
}

/**
 * Delay function
 * @param {number} ms - Milliseconds
 * @returns {Promise}
 */
export function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Copy to clipboard
 * @param {string} text - Text to copy
 * @returns {Promise<boolean>}
 */
export async function copyToClipboard(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch (err) {
    console.error('Failed to copy:', err);
    return false;
  }
}
