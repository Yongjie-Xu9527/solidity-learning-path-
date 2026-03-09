import React, { useState, useEffect, useCallback } from 'react';
import { useWeb3 } from '../contexts/Web3Context';
import { formatTokenAmount, formatAddress } from '../utils/formatters';

export default function TxHistoryCard() {
  const { isConnected, contracts, provider } = useWeb3();
  const [txList, setTxList] = useState([]);
  const [isLoading, setIsLoading] = useState(false);

  const fetchHistory = useCallback(async () => {
    if (!contracts || !provider) return;
    setIsLoading(true);
    try {
      const currentBlock = await provider.getBlockNumber();
      const fromBlock = Math.max(0, currentBlock - 10000);

      const [swapEvents, addEvents, removeEvents] = await Promise.all([
        contracts.dex.queryFilter(contracts.dex.filters.Swap(), fromBlock),
        contracts.dex.queryFilter(contracts.dex.filters.LiquidityAdded(), fromBlock),
        contracts.dex.queryFilter(contracts.dex.filters.LiquidityRemoved(), fromBlock),
      ]);

      const swaps = swapEvents.map(e => ({
        type: 'swap',
        label: 'Swap',
        color: 'text-blue-400',
        bg: 'bg-blue-500/10 border-blue-500/20',
        icon: '🔄',
        user: e.args.user,
        detail: `${formatTokenAmount(e.args.amountIn)} → ${formatTokenAmount(e.args.amountOut)}`,
        blockNumber: e.blockNumber,
        txHash: e.transactionHash,
      }));

      const adds = addEvents.map(e => ({
        type: 'add',
        label: 'Add Liquidity',
        color: 'text-green-400',
        bg: 'bg-green-500/10 border-green-500/20',
        icon: '💧',
        user: e.args.provider,
        detail: `+${formatTokenAmount(e.args.amountA)} TKA / +${formatTokenAmount(e.args.amountB)} TKB`,
        blockNumber: e.blockNumber,
        txHash: e.transactionHash,
      }));

      const removes = removeEvents.map(e => ({
        type: 'remove',
        label: 'Remove Liquidity',
        color: 'text-orange-400',
        bg: 'bg-orange-500/10 border-orange-500/20',
        icon: '🔓',
        user: e.args.provider,
        detail: `-${formatTokenAmount(e.args.amountA)} TKA / -${formatTokenAmount(e.args.amountB)} TKB`,
        blockNumber: e.blockNumber,
        txHash: e.transactionHash,
      }));

      const all = [...swaps, ...adds, ...removes]
        .sort((a, b) => b.blockNumber - a.blockNumber)
        .slice(0, 20);

      setTxList(all);
    } catch (err) {
      console.error('Error fetching tx history:', err);
    } finally {
      setIsLoading(false);
    }
  }, [contracts, provider]);

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  // Listen for new events and update in real time
  useEffect(() => {
    if (!contracts) return;

    const onSwap = () => fetchHistory();
    const onAdd = () => fetchHistory();
    const onRemove = () => fetchHistory();

    contracts.dex.on('Swap', onSwap);
    contracts.dex.on('LiquidityAdded', onAdd);
    contracts.dex.on('LiquidityRemoved', onRemove);

    return () => {
      contracts.dex.off('Swap', onSwap);
      contracts.dex.off('LiquidityAdded', onAdd);
      contracts.dex.off('LiquidityRemoved', onRemove);
    };
  }, [contracts, fetchHistory]);

  if (!isConnected) {
    return (
      <div className="glass-card">
        <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
          <span>📋</span>
          Transaction History
        </h2>
        <div className="text-center text-white/50 py-8">Please connect your wallet first</div>
      </div>
    );
  }

  return (
    <div className="glass-card">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold flex items-center gap-2">
          <span>📋</span>
          Transaction History
        </h2>
        <button
          onClick={fetchHistory}
          disabled={isLoading}
          className="text-xs text-white/50 hover:text-white/80 transition-colors"
        >
          {isLoading ? 'Loading...' : 'Refresh'}
        </button>
      </div>

      {txList.length === 0 ? (
        <div className="text-center text-white/40 py-8 text-sm">No transactions yet</div>
      ) : (
        <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
          {txList.map((tx, i) => (
            <div key={i} className={`rounded-xl px-3 py-2 border ${tx.bg} flex items-start gap-3`}>
              <span className="text-base mt-0.5">{tx.icon}</span>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className={`text-xs font-semibold ${tx.color}`}>{tx.label}</span>
                  <span className="text-xs text-white/30">#{tx.blockNumber}</span>
                </div>
                <div className="text-xs text-white/70 mt-0.5 truncate">{tx.detail}</div>
                <div className="text-xs text-white/30 mt-0.5">{formatAddress(tx.user)}</div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
