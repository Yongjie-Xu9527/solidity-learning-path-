import React from 'react';
import { useWeb3 } from '../contexts/Web3Context';
import { usePoolInfo } from '../hooks/useContractData';

export default function PoolInfoCard() {
  const { isConnected } = useWeb3();
  const { poolInfo, isLoading, refetch } = usePoolInfo();

  if (!isConnected) {
    return (
      <div className="glass-card">
        <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
          <span>📊</span>
          Pool Info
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
          <span>📊</span>
          Pool Info
        </h2>
        <button
          onClick={refetch}
          disabled={isLoading}
          className="text-xs text-white/50 hover:text-white/80 transition-colors"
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
        </button>
      </div>

      <div className="space-y-3">
        <div className="flex justify-between items-center py-2 border-b border-white/5">
          <span className="text-white/60 text-sm">TokenA Reserve</span>
          <span className="font-semibold">{poolInfo.reserveA}</span>
        </div>
        <div className="flex justify-between items-center py-2 border-b border-white/5">
          <span className="text-white/60 text-sm">TokenB Reserve</span>
          <span className="font-semibold">{poolInfo.reserveB}</span>
        </div>
        <div className="flex justify-between items-center py-2 border-b border-white/5">
          <span className="text-white/60 text-sm">LP Total Supply</span>
          <span className="font-semibold">{poolInfo.totalSupply}</span>
        </div>
        <div className="flex justify-between items-center py-2 border-b border-white/5">
          <span className="text-white/60 text-sm">K Value (A×B)</span>
          <span className="font-semibold text-accent-400">{poolInfo.kValue}</span>
        </div>

        <div className="bg-gradient-to-r from-primary-500/10 to-accent-500/10 rounded-xl p-4 mt-4">
          <div className="text-white/60 text-sm text-center mb-1">Current Price</div>
          <div className="text-2xl font-bold text-center text-accent-400">
            {poolInfo.priceBPerA}
          </div>
          <div className="text-white/50 text-xs text-center mt-1">
            1 TokenA = {poolInfo.priceBPerA} TokenB
          </div>
        </div>
      </div>
    </div>
  );
}
