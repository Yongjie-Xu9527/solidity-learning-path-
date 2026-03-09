import React from 'react';
import { Web3Provider } from './contexts/Web3Context';
import Header from './components/Header';
import WalletSection from './components/WalletSection';
import BalanceCard from './components/BalanceCard';
import PoolInfoCard from './components/PoolInfoCard';
import SwapCard from './components/SwapCard';
import LiquidityCard from './components/LiquidityCard';
import ProtocolFeeCard from './components/ProtocolFeeCard';
import TWAPCard from './components/TWAPCard';
import TxHistoryCard from './components/TxHistoryCard';

function App() {
  return (
    <Web3Provider>
      <div className="min-h-screen">
        <Header />

        <main className="container mx-auto px-4 py-8 max-w-7xl">
          <WalletSection />

          <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6 mt-8">
            <BalanceCard />
            <PoolInfoCard />
            <SwapCard />
            <LiquidityCard />
            <ProtocolFeeCard />
            <TWAPCard />
            <TxHistoryCard />
          </div>
        </main>

        <footer className="text-center py-8 text-white/40 text-sm">
          <p>SimpleDEX - A Decentralized Exchange Based on Uniswap V2 Principles</p>
          <p className="mt-2">For Learning Purposes Only | Solidity ^0.8.20</p>
        </footer>
      </div>
    </Web3Provider>
  );
}

export default App;
