import React, { useState, useEffect } from 'react';
import { ethers } from 'ethers';
import { useWeb3 } from '../contexts/Web3Context';
import { useBalances, usePoolInfo } from '../hooks/useContractData';
import { parseTokenAmount, formatTokenAmount } from '../utils/formatters';

export default function LiquidityCard() {
  const { isConnected, contracts, account } = useWeb3();
  const { balances } = useBalances();
  const { poolInfo } = usePoolInfo();
  const [activeTab, setActiveTab] = useState('add'); // 'add' or 'remove'
  const [isLoading, setIsLoading] = useState(false);
  const [txHash, setTxHash] = useState('');
  const [error, setError] = useState('');

  // Add Liquidity State
  const [addAmountA, setAddAmountA] = useState('');
  const [addAmountB, setAddAmountB] = useState('');
  const [addAmountAMin, setAddAmountAMin] = useState('');
  const [addAmountBMin, setAddAmountBMin] = useState('');
  const [expectedLP, setExpectedLP] = useState('-');

  // Remove Liquidity State
  const [removeLP, setRemoveLP] = useState('');
  const [removeAmountAMin, setRemoveAmountAMin] = useState('');
  const [removeAmountBMin, setRemoveAmountBMin] = useState('');
  const [expectedRemoveA, setExpectedRemoveA] = useState('-');
  const [expectedRemoveB, setExpectedRemoveB] = useState('-');

  // Calculate expected LP tokens when adding liquidity
  useEffect(() => {
    const calculateExpectedLP = async () => {
      if (!contracts || !addAmountA || !addAmountB) {
        setExpectedLP('-');
        return;
      }

      try {
        const [reserveA, reserveB] = await contracts.dex.getReserves();
        const totalSupply = await contracts.dex.totalSupply();

        let expectedLPValue;
        if (totalSupply === 0n) {
          // First liquidity provision
          expectedLPValue = BigInt(Math.floor(Math.sqrt(parseFloat(addAmountA) * parseFloat(addAmountB)) * 1e18)) - 1000n;
        } else {
          // Subsequent liquidity provision
          const ratioA = parseTokenAmount(addAmountA) * totalSupply / reserveA;
          const ratioB = parseTokenAmount(addAmountB) * totalSupply / reserveB;
          expectedLPValue = ratioA < ratioB ? ratioA : ratioB;
        }

        setExpectedLP(formatTokenAmount(expectedLPValue));
      } catch (err) {
        console.error('Calculate LP error:', err);
      }
    };

    calculateExpectedLP();
  }, [addAmountA, addAmountB, contracts]);

  // Calculate expected tokens when removing liquidity
  useEffect(() => {
    const calculateExpectedRemove = async () => {
      if (!contracts || !removeLP || parseFloat(removeLP) <= 0) {
        setExpectedRemoveA('-');
        setExpectedRemoveB('-');
        return;
      }

      try {
        const [reserveA, reserveB] = await contracts.dex.getReserves();
        const totalSupply = await contracts.dex.totalSupply();
        const liquidityWei = parseTokenAmount(removeLP);

        const amountA = liquidityWei * reserveA / totalSupply;
        const amountB = liquidityWei * reserveB / totalSupply;

        setExpectedRemoveA(formatTokenAmount(amountA));
        setExpectedRemoveB(formatTokenAmount(amountB));
      } catch (err) {
        console.error('Calculate remove error:', err);
      }
    };

    calculateExpectedRemove();
  }, [removeLP, contracts]);

  const handleAddLiquidity = async () => {
    setError('');
    setTxHash('');

    if (!contracts || !addAmountA || !addAmountB) {
      setError('Please enter a valid token amount');
      return;
    }

    setIsLoading(true);
    try {
      const amountAWei = parseTokenAmount(addAmountA);
      const amountBWei = parseTokenAmount(addAmountB);
      const amountAMinWei = addAmountAMin ? parseTokenAmount(addAmountAMin) : 0n;
      const amountBMinWei = addAmountBMin ? parseTokenAmount(addAmountBMin) : 0n;

      // Check and approve TokenA
      const allowanceA = await contracts.tokenA.allowance(account, contracts.addresses.SimpleDEX);
      if (allowanceA < amountAWei) {
        const approveTx = await contracts.tokenA.approve(contracts.addresses.SimpleDEX, ethers.MaxUint256);
        await approveTx.wait();
      }

      // Check and approve TokenB
      const allowanceB = await contracts.tokenB.allowance(account, contracts.addresses.SimpleDEX);
      if (allowanceB < amountBWei) {
        const approveTx = await contracts.tokenB.approve(contracts.addresses.SimpleDEX, ethers.MaxUint256);
        await approveTx.wait();
      }

      // Add liquidity
      const tx = await contracts.dex.addLiquidity(amountAWei, amountBWei, amountAMinWei, amountBMinWei);
      setTxHash(tx.hash);

      await tx.wait();

      // Reset form
      setAddAmountA('');
      setAddAmountB('');
      setAddAmountAMin('');
      setAddAmountBMin('');
      setExpectedLP('-');

      setError('');
      setTimeout(() => setTxHash(''), 5000);
    } catch (err) {
      console.error('Add liquidity error:', err);
      setError(err.reason || err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleRemoveLiquidity = async () => {
    setError('');
    setTxHash('');

    if (!contracts || !removeLP || parseFloat(removeLP) <= 0) {
      setError('Please enter a valid LP Token amount');
      return;
    }

    setIsLoading(true);
    try {
      const liquidityWei = parseTokenAmount(removeLP);
      const amountAMinWei = removeAmountAMin ? parseTokenAmount(removeAmountAMin) : 0n;
      const amountBMinWei = removeAmountBMin ? parseTokenAmount(removeAmountBMin) : 0n;

      // Check LP balance
      const lpBalance = await contracts.dex.balanceOf(account);
      if (lpBalance < liquidityWei) {
        setError('Insufficient LP Token balance');
        return;
      }

      // Remove liquidity
      const tx = await contracts.dex.removeLiquidity(liquidityWei, amountAMinWei, amountBMinWei);
      setTxHash(tx.hash);

      await tx.wait();

      // Reset form
      setRemoveLP('');
      setRemoveAmountAMin('');
      setRemoveAmountBMin('');
      setExpectedRemoveA('-');
      setExpectedRemoveB('-');

      setError('');
      setTimeout(() => setTxHash(''), 5000);
    } catch (err) {
      console.error('Remove liquidity error:', err);
      setError(err.reason || err.message);
    } finally {
      setIsLoading(false);
    }
  };

  if (!isConnected) {
    return (
      <div className="glass-card">
        <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
          <span>💧</span>
          Liquidity Management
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
        <span>💧</span>
        Liquidity Management
      </h2>

      {/* Tab Selector */}
      <div className="flex gap-2 mb-4">
        <button
          onClick={() => setActiveTab('add')}
          className={`flex-1 py-2 px-4 rounded-xl text-sm font-medium transition-all ${
            activeTab === 'add'
              ? 'bg-gradient-to-r from-primary-500 to-accent-500 text-white'
              : 'bg-white/5 text-white/60 hover:bg-white/10'
          }`}
        >
          Add Liquidity
        </button>
        <button
          onClick={() => setActiveTab('remove')}
          className={`flex-1 py-2 px-4 rounded-xl text-sm font-medium transition-all ${
            activeTab === 'remove'
              ? 'bg-gradient-to-r from-primary-500 to-accent-500 text-white'
              : 'bg-white/5 text-white/60 hover:bg-white/10'
          }`}
        >
          Remove Liquidity
        </button>
      </div>

      {activeTab === 'add' ? (
        <div className="space-y-4">
          <div className="bg-white/5 rounded-xl p-3 mb-4">
            <div className="text-xs text-white/50">Your Balance</div>
            <div className="text-sm">TokenA: <span className="text-accent-400 font-semibold">{balances.tokenA}</span></div>
            <div className="text-sm">TokenB: <span className="text-accent-400 font-semibold">{balances.tokenB}</span></div>
          </div>

          <div>
            <label className="block text-sm text-white/60 mb-2">TokenA Amount</label>
            <input
              type="number"
              value={addAmountA}
              onChange={(e) => setAddAmountA(e.target.value)}
              placeholder="0"
              className="input-field"
              min="0"
              step="any"
            />
          </div>

          <div>
            <label className="block text-sm text-white/60 mb-2">TokenB Amount</label>
            <input
              type="number"
              value={addAmountB}
              onChange={(e) => setAddAmountB(e.target.value)}
              placeholder="0"
              className="input-field"
              min="0"
              step="any"
            />
          </div>

          <div>
            <label className="block text-sm text-white/60 mb-2">Min TokenA (Slippage Protection)</label>
            <input
              type="number"
              value={addAmountAMin}
              onChange={(e) => setAddAmountAMin(e.target.value)}
              placeholder="0"
              className="input-field"
              min="0"
              step="any"
            />
          </div>

          <div>
            <label className="block text-sm text-white/60 mb-2">Min TokenB (Slippage Protection)</label>
            <input
              type="number"
              value={addAmountBMin}
              onChange={(e) => setAddAmountBMin(e.target.value)}
              placeholder="0"
              className="input-field"
              min="0"
              step="any"
            />
          </div>

          {expectedLP !== '-' && (
            <div className="bg-white/5 rounded-xl p-3">
              <div className="text-sm text-white/60">Expected LP Tokens</div>
              <div className="text-lg font-bold text-accent-400">{expectedLP}</div>
            </div>
          )}

          {error && (
            <div className="bg-red-500/20 border border-red-500/50 text-red-400 px-4 py-3 rounded-xl text-sm">
              {error}
            </div>
          )}

          {txHash && (
            <div className="bg-green-500/20 border border-green-500/50 text-green-400 px-4 py-3 rounded-xl text-sm">
              Added successfully! Tx hash: {txHash.slice(0, 10)}...
            </div>
          )}

          <button
            onClick={handleAddLiquidity}
            disabled={isLoading || !addAmountA || !addAmountB}
            className="btn-primary w-full"
          >
            {isLoading ? 'Processing...' : 'Add Liquidity'}
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="bg-white/5 rounded-xl p-3 mb-4">
            <div className="text-xs text-white/50">Your LP Token Balance</div>
            <div className="text-sm"><span className="text-primary-400 font-semibold">{balances.lp}</span> LP</div>
          </div>

          <div>
            <label className="block text-sm text-white/60 mb-2">LP Token Amount</label>
            <input
              type="number"
              value={removeLP}
              onChange={(e) => setRemoveLP(e.target.value)}
              placeholder="0"
              className="input-field"
              min="0"
              step="any"
            />
          </div>

          <div>
            <label className="block text-sm text-white/60 mb-2">Min TokenA (Slippage Protection)</label>
            <input
              type="number"
              value={removeAmountAMin}
              onChange={(e) => setRemoveAmountAMin(e.target.value)}
              placeholder="0"
              className="input-field"
              min="0"
              step="any"
            />
          </div>

          <div>
            <label className="block text-sm text-white/60 mb-2">Min TokenB (Slippage Protection)</label>
            <input
              type="number"
              value={removeAmountBMin}
              onChange={(e) => setRemoveAmountBMin(e.target.value)}
              placeholder="0"
              className="input-field"
              min="0"
              step="any"
            />
          </div>

          {(expectedRemoveA !== '-' || expectedRemoveB !== '-') && (
            <div className="bg-white/5 rounded-xl p-3">
              <div className="text-sm text-white/60 mb-2">Expected to Receive</div>
              <div className="flex justify-between">
                <span>TokenA: <span className="text-accent-400 font-semibold">{expectedRemoveA}</span></span>
                <span>TokenB: <span className="text-accent-400 font-semibold">{expectedRemoveB}</span></span>
              </div>
            </div>
          )}

          {error && (
            <div className="bg-red-500/20 border border-red-500/50 text-red-400 px-4 py-3 rounded-xl text-sm">
              {error}
            </div>
          )}

          {txHash && (
            <div className="bg-green-500/20 border border-green-500/50 text-green-400 px-4 py-3 rounded-xl text-sm">
              Removed successfully! Tx hash: {txHash.slice(0, 10)}...
            </div>
          )}

          <button
            onClick={handleRemoveLiquidity}
            disabled={isLoading || !removeLP}
            className="btn-primary w-full"
          >
            {isLoading ? 'Processing...' : 'Remove Liquidity'}
          </button>
        </div>
      )}
    </div>
  );
}
