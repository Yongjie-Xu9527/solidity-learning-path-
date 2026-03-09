import React from 'react';

export default function Header() {
  return (
    <header className="border-b border-white/10 py-6">
      <div className="container mx-auto px-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-gradient-to-br from-primary-500 to-accent-500 rounded-xl flex items-center justify-center text-xl">
              🔄
            </div>
            <div>
              <h1 className="text-2xl font-bold bg-gradient-to-r from-primary-400 to-accent-400 bg-clip-text text-transparent">
                SimpleDEX
              </h1>
              <p className="text-xs text-white/50">Decentralized Exchange</p>
            </div>
          </div>

          <div className="flex items-center gap-4 text-sm text-white/60">
            <div className="hidden sm:flex items-center gap-2">
              <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></span>
              <span>Sepolia Testnet</span>
            </div>
            <a
              href="https://github.com"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-white/80 transition-colors"
            >
              GitHub
            </a>
            <a
              href="https://docs.uniswap.org/contracts/v2/overview"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-white/80 transition-colors"
            >
              Docs
            </a>
          </div>
        </div>
      </div>
    </header>
  );
}
