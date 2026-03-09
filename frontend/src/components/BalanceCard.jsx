import React from 'react';
import { useWeb3 } from '../contexts/Web3Context';
import { useBalances } from '../hooks/useContractData';

export default function BalanceCard() {
  const { isConnected } = useWeb3();
  const { balances, isLoading, refetch } = useBalances();

  if (!isConnected) {
    return (
      <div className="glass-card">
        <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
          <span>💰</span>
          Your Balance
        </h2>
        <div className="text-center text-white/50 py-8">
          Please connect your wallet first
        </div>
      </div>
    );
  }

  return (
    <div className="glass-card">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold flex items-center gap-2">
          <span>💰</span>
          Your Balance
        </h2>
        <button
          onClick={refetch}
          disabled={isLoading}
          className="text-xs text-white/50 hover:text-white/80 transition-colors flex items-center gap-1"
        >
          {isLoading ? (
            <svg className="animate-spin h-4 w-4" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
            </svg>
          ) : (
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
          )}
          Refresh
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="stat-card">
          <div className="text-xs text-white/50 mb-1">TokenA</div>
          <div className="text-xl font-bold text-accent-400">{balances.tokenA}</div>
        </div>
        <div className="stat-card">
          <div className="text-xs text-white/50 mb-1">TokenB</div>
          <div className="text-xl font-bold text-accent-400">{balances.tokenB}</div>
        </div>
        <div className="stat-card">
          <div className="text-xs text-white/50 mb-1">LP Tokens</div>
          <div className="text-xl font-bold text-primary-400">{balances.lp}</div>
        </div>
        <div className="stat-card">
          <div className="text-xs text-white/50 mb-1">ETH</div>
          <div className="text-xl font-bold text-yellow-400">{balances.eth}</div>
        </div>
      </div>
    </div>
  );
}
