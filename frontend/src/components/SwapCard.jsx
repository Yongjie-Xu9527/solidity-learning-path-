import React, { useState, useEffect } from 'react';
import { ethers } from 'ethers';
import { useWeb3 } from '../contexts/Web3Context';
import { parseTokenAmount, formatTokenAmount, formatBasisPoints } from '../utils/formatters';

export default function SwapCard() {
  const { isConnected, contracts, account } = useWeb3();
  const [swapDirection, setSwapDirection] = useState('A'); // 'A' or 'B'
  const [amountIn, setAmountIn] = useState('');
  const [amountOut, setAmountOut] = useState('');
  const [amountOutMin, setAmountOutMin] = useState('');
  const [priceImpact, setPriceImpact] = useState('0%');
  const [swapFee, setSwapFee] = useState('0');
  const [isLoading, setIsLoading] = useState(false);
  const [txHash, setTxHash] = useState('');
  const [error, setError] = useState('');

  // Calculate output amount
  useEffect(() => {
    const calculateOutput = async () => {
      if (!contracts || !amountIn || parseFloat(amountIn) <= 0) {
        setAmountOut('');
        setPriceImpact('0%');
        setSwapFee('0');
        return;
      }

      try {
        const tokenInAddr = swapDirection === 'A'
          ? await contracts.dex.tokenA()
          : await contracts.dex.tokenB();
        const amountInWei = parseTokenAmount(amountIn);

        const [output, impact] = await Promise.all([
          contracts.dex.getAmountOut(amountInWei, tokenInAddr),
          contracts.dex.getPriceImpact(amountInWei, tokenInAddr)
        ]);

        setAmountOut(formatTokenAmount(output));
        setPriceImpact(formatBasisPoints(impact));

        // Calculate fee (0.3%)
        const fee = (amountInWei * 3n) / 1000n;
        setSwapFee(formatTokenAmount(fee));
      } catch (err) {
        console.error('Calculate output error:', err);
      }
    };

    calculateOutput();
  }, [amountIn, swapDirection, contracts]);

  const handleSwap = async () => {
    setError('');
    setTxHash('');

    if (!contracts || !amountIn || parseFloat(amountIn) <= 0) {
      setError('Please enter a valid amount');
      return;
    }

    setIsLoading(true);
    try {
      const tokenInAddr = swapDirection === 'A'
        ? await contracts.dex.tokenA()
        : await contracts.dex.tokenB();
      const amountInWei = parseTokenAmount(amountIn);
      const amountOutMinWei = amountOutMin ? parseTokenAmount(amountOutMin) : 0n;
      const deadline = Math.floor(Date.now() / 1000) + 300; // 5 minutes

      // Get the correct token contract for approval
      const tokenContract = swapDirection === 'A' ? contracts.tokenA : contracts.tokenB;

      // Check allowance
      const allowance = await tokenContract.allowance(account, contracts.addresses.SimpleDEX);
      if (allowance < amountInWei) {
        // Approve
        const approveTx = await tokenContract.approve(contracts.addresses.SimpleDEX, ethers.MaxUint256);
        await approveTx.wait();
      }

      // Execute swap
      const tx = await contracts.dex.swap(tokenInAddr, amountInWei, amountOutMinWei, deadline);
      setTxHash(tx.hash);

      const receipt = await tx.wait();

      // Reset form
      setAmountIn('');
      setAmountOut('');
      setAmountOutMin('');
      setPriceImpact('0%');
      setSwapFee('0');

      setError('');
      setTimeout(() => setTxHash(''), 5000);
    } catch (err) {
      console.error('Swap error:', err);
      setError(err.reason || err.message);
    } finally {
      setIsLoading(false);
    }
  };

  if (!isConnected) {
    return (
      <div className="glass-card">
        <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
          <span>🔄</span>
          Token Swap
        </h2>
        <div className="text-center text-white/50 py-8">
          Please connect your wallet first
        </div>
      </div>
    );
  }

  return (
    <div className="glass-card">
      <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
        <span>🔄</span>
        Token Swap
      </h2>

      <div className="space-y-4">
        {/* Token Direction Selector */}
        <div className="flex gap-2">
          <button
            onClick={() => setSwapDirection('A')}
            className={`flex-1 py-2 px-4 rounded-xl text-sm font-medium transition-all ${
              swapDirection === 'A'
                ? 'bg-gradient-to-r from-primary-500 to-accent-500 text-white'
                : 'bg-white/5 text-white/60 hover:bg-white/10'
            }`}
          >
            TokenA → TokenB
          </button>
          <button
            onClick={() => setSwapDirection('B')}
            className={`flex-1 py-2 px-4 rounded-xl text-sm font-medium transition-all ${
              swapDirection === 'B'
                ? 'bg-gradient-to-r from-primary-500 to-accent-500 text-white'
                : 'bg-white/5 text-white/60 hover:bg-white/10'
            }`}
          >
            TokenB → TokenA
          </button>
        </div>

        {/* Input Amount */}
        <div>
          <label className="block text-sm text-white/60 mb-2">
            Input Amount ({swapDirection === 'A' ? 'TokenA' : 'TokenB'})
          </label>
          <input
            type="number"
            value={amountIn}
            onChange={(e) => setAmountIn(e.target.value)}
            placeholder="0"
            className="input-field"
            min="0"
            step="any"
          />
        </div>

        {/* Output Amount (Read-only) */}
        <div>
          <label className="block text-sm text-white/60 mb-2">
            Expected Output ({swapDirection === 'A' ? 'TokenB' : 'TokenA'})
          </label>
          <input
            type="text"
            value={amountOut}
            readOnly
            placeholder="0"
            className="input-field bg-white/5 cursor-not-allowed"
          />
        </div>

        {/* Minimum Output (Slippage Protection) */}
        <div>
          <label className="block text-sm text-white/60 mb-2">
            Minimum Output (Slippage Protection)
          </label>
          <input
            type="number"
            value={amountOutMin}
            onChange={(e) => setAmountOutMin(e.target.value)}
            placeholder="0"
            className="input-field"
            min="0"
            step="any"
          />
        </div>

        {/* Price Info */}
        <div className="bg-white/5 rounded-xl p-4 space-y-2">
          <div className="flex justify-between text-sm">
            <span className="text-white/60">Price Impact</span>
            <span className="font-semibold">{priceImpact}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-white/60">Fee (0.3%)</span>
            <span className="font-semibold text-accent-400">{swapFee}</span>
          </div>
        </div>

        {/* Error Message */}
        {error && (
          <div className="bg-red-500/20 border border-red-500/50 text-red-400 px-4 py-3 rounded-xl text-sm">
            {error}
          </div>
        )}

        {/* Success Message */}
        {txHash && (
          <div className="bg-green-500/20 border border-green-500/50 text-green-400 px-4 py-3 rounded-xl text-sm">
            Swap successful! Tx hash: {txHash.slice(0, 10)}...
          </div>
        )}

        {/* Execute Button */}
        <button
          onClick={handleSwap}
          disabled={isLoading || !amountIn}
          className="btn-primary w-full"
        >
          {isLoading ? (
            <span className="flex items-center justify-center gap-2">
              <svg className="animate-spin h-5 w-5" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
              </svg>
              Processing...
            </span>
          ) : 'Execute Swap'}
        </button>
      </div>
    </div>
  );
}
