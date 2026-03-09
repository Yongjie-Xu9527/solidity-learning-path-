import React, { useState } from 'react';
import { useWeb3 } from '../contexts/Web3Context';
import { formatAddress } from '../utils/formatters';

export default function WalletSection() {
  const { isConnected, account, chainId, connectWallet, disconnectWallet, isLoading } = useWeb3();
  const [showAlert, setShowAlert] = useState(false);

  const handleConnect = async () => {
    try {
      await connectWallet();
    } catch (error) {
      console.error('Connection error:', error);
      setShowAlert(true);
      setTimeout(() => setShowAlert(false), 5000);
    }
  };

  const getNetworkName = (id) => {
    switch (id) {
      case 11155111: return 'Sepolia';
      case 1337: return 'Hardhat Local';
      default: return 'Unknown';
    }
  };

  return (
    <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
      {!isConnected ? (
        <button
          onClick={handleConnect}
          disabled={isLoading}
          className="btn-primary flex items-center gap-2"
        >
          {isLoading ? (
            <>
              <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
              </svg>
              Connecting...
            </>
          ) : (
            <>
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z" />
              </svg>
              Connect Wallet
            </>
          )}
        </button>
      ) : (
        <div className="flex flex-col sm:flex-row items-center gap-4">
          <div className="glass-card flex items-center gap-3 py-2 px-4">
            <div className="w-2 h-2 bg-green-500 rounded-full"></div>
            <div className="text-sm">
              <div className="text-white/50">Account</div>
              <div className="font-mono text-accent-400">{formatAddress(account)}</div>
            </div>
          </div>

          <div className="glass-card flex items-center gap-3 py-2 px-4">
            <div className="text-sm">
              <div className="text-white/50">Network</div>
              <div className="font-semibold">{getNetworkName(chainId)}</div>
            </div>
          </div>

          <button
            onClick={disconnectWallet}
            className="btn-secondary text-sm"
          >
            Disconnect
          </button>
        </div>
      )}

      {showAlert && (
        <div className="fixed top-4 right-4 bg-red-500/20 border border-red-500/50 text-red-400 px-4 py-3 rounded-xl">
          Please install MetaMask wallet
        </div>
      )}
    </div>
  );
}
