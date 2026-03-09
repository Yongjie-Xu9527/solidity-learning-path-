import React from 'react';
import { useWeb3 } from '../contexts/Web3Context';
import { useProtocolFee } from '../hooks/useContractData';
import { formatAddress, formatTimestamp } from '../utils/formatters';

export default function ProtocolFeeCard() {
  const { isConnected } = useWeb3();
  const { feeInfo, isLoading, refetch } = useProtocolFee();

  if (!isConnected) {
    return (
      <div className="glass-card">
        <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
          <span>🏛️</span>
          Protocol Fee Info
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
          <span>🏛️</span>
          Protocol Fee Info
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
          <span className="text-white/60 text-sm">Accumulated TokenA Fees</span>
          <span className="font-semibold text-yellow-400">{feeInfo.feeA}</span>
        </div>
        <div className="flex justify-between items-center py-2 border-b border-white/5">
          <span className="text-white/60 text-sm">Accumulated TokenB Fees</span>
          <span className="font-semibold text-yellow-400">{feeInfo.feeB}</span>
        </div>
        <div className="flex justify-between items-center py-2 border-b border-white/5">
          <span className="text-white/60 text-sm">Fee Recipient Address</span>
          <span className="font-mono text-sm text-accent-400">{formatAddress(feeInfo.feeRecipient)}</span>
        </div>

        <div className="bg-yellow-500/10 border border-yellow-500/30 rounded-xl p-4 mt-4">
          <div className="text-yellow-400 text-sm font-semibold mb-2">📌 Fee Distribution Details</div>
          <div className="text-white/70 text-xs space-y-1">
            <div>• Total trading fee: <span className="text-yellow-400">0.3%</span></div>
            <div>• Protocol fee: <span className="text-yellow-400">0.1%</span> (withdrawable by owner)</div>
            <div>• LP fee: <span className="text-accent-400">0.2%</span> (stays in the pool)</div>
          </div>
        </div>

        <div className="bg-white/5 rounded-xl p-4 mt-2">
          <div className="text-white/60 text-xs mb-2">💡 How to earn protocol fee revenue?</div>
          <div className="text-white/70 text-xs">
            Becoming a liquidity provider (LP) earns you 0.2% of trading fees.
            Fees are automatically accumulated in the pool and distributed proportionally when you remove liquidity.
          </div>
        </div>
      </div>
    </div>
  );
}
