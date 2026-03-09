import React, { useState } from 'react';
import { useWeb3 } from '../contexts/Web3Context';
import { useTWAPInfo } from '../hooks/useContractData';
import { formatTokenAmount, formatTimestamp } from '../utils/formatters';

export default function TWAPCard() {
  const { isConnected } = useWeb3();
  const { twapInfo, isLoading, refetch, getSnapshot, calculateTWAP } = useTWAPInfo();
  const [snapshot, setSnapshot] = useState(null);
  const [twapResult, setTwapResult] = useState(null);
  const [isCalculating, setIsCalculating] = useState(false);
  const [elapsedTime, setElapsedTime] = useState('');
  const [twapError, setTwapError] = useState('');

  const handleGetSnapshot = async () => {
    const snap = await getSnapshot();
    if (snap) {
      setSnapshot(snap);
      setTwapResult(null);
      setElapsedTime('');
      setTwapError('');
    }
  };

  const handleCalculateTWAP = async () => {
    if (!snapshot) return;

    setIsCalculating(true);
    setTwapError('');
    const result = await calculateTWAP(snapshot);
    if (result) {
      setTwapResult(result);

      // Calculate elapsed time
      const now = Math.floor(Date.now() / 1000);
      const elapsed = now - Number(snapshot.timestamp);
      if (elapsed < 60) {
        setElapsedTime(`${elapsed} seconds`);
      } else if (elapsed < 3600) {
        setElapsedTime(`${Math.floor(elapsed / 60)} minutes`);
      } else {
        setElapsedTime(`${(elapsed / 3600).toFixed(1)} hours`);
      }
    } else {
      setTwapError('No time elapsed since snapshot. Please perform a swap or add liquidity first, then try again.');
    }
    setIsCalculating(false);
  };

  if (!isConnected) {
    return (
      <div className="glass-card">
        <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
          <span>📈</span>
          TWAP Price Oracle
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
          <span>📈</span>
          TWAP Price Oracle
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
          <span className="text-white/60 text-sm">Price A Cumulative</span>
          <span className="font-mono text-xs text-accent-400">{twapInfo.priceACumulative}</span>
        </div>
        <div className="flex justify-between items-center py-2 border-b border-white/5">
          <span className="text-white/60 text-sm">Price B Cumulative</span>
          <span className="font-mono text-xs text-accent-400">{twapInfo.priceBCumulative}</span>
        </div>
        <div className="flex justify-between items-center py-2 border-b border-white/5">
          <span className="text-white/60 text-sm">Last Updated</span>
          <span className="text-xs">{formatTimestamp(parseInt(twapInfo.blockTimestampLast))}</span>
        </div>

        <div className="bg-white/5 rounded-xl p-4 mt-4">
          <div className="text-white/60 text-xs mb-3">📊 How TWAP Works</div>
          <div className="text-white/70 text-xs space-y-2">
            <div>
              <span className="text-accent-400">Cumulative Price</span> += Price × Time Elapsed
            </div>
            <div>
              <span className="text-accent-400">TWAP</span> = (Cumulative Difference) / Time Difference
            </div>
            <div className="text-white/50 pt-2">
              Time-Weighted Average Price effectively prevents flash loan attacks and price manipulation
            </div>
          </div>
        </div>

        <div className="flex gap-2">
          <button
            onClick={handleGetSnapshot}
            disabled={isLoading}
            className="btn-secondary flex-1 text-sm"
          >
            Get Snapshot
          </button>
          <button
            onClick={handleCalculateTWAP}
            disabled={!snapshot || isCalculating}
            className="btn-primary flex-1 text-sm"
          >
            {isCalculating ? 'Calculating...' : 'Calculate TWAP'}
          </button>
        </div>

        {snapshot && (
          <div className="bg-green-500/10 border border-green-500/30 rounded-xl p-3">
            <div className="text-green-400 text-xs mb-1">✓ Snapshot saved</div>
            <div className="text-white/60 text-xs">
              Time: {formatTimestamp(snapshot.timestamp)}
            </div>
          </div>
        )}

        {twapError && (
          <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-3">
            <div className="text-red-400 text-xs">{twapError}</div>
          </div>
        )}

        {twapResult && (
          <div className="bg-accent-500/10 border border-accent-500/30 rounded-xl p-4">
            <div className="text-accent-400 text-sm font-semibold mb-2">📈 TWAP Price</div>
            <div className="space-y-1">
              <div className="flex justify-between text-sm">
                <span className="text-white/60">1 TokenA =</span>
                <span className="font-semibold">{twapResult.twapA} TokenB</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-white/60">1 TokenB =</span>
                <span className="font-semibold">{twapResult.twapB} TokenA</span>
              </div>
              {elapsedTime && (
                <div className="text-white/50 text-xs mt-2 pt-2 border-t border-white/10">
                  Observation window: {elapsedTime}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
