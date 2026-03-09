import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { ethers } from 'ethers';
import { CONTRACT_ADDRESSES, ERC20_ABI, DEX_ABI } from '../utils/contracts';

const Web3Context = createContext();

export function useWeb3() {
  const context = useContext(Web3Context);
  if (!context) {
    throw new Error('useWeb3 must be used within Web3Provider');
  }
  return context;
}

export function Web3Provider({ children }) {
  const [provider, setProvider] = useState(null);
  const [signer, setSigner] = useState(null);
  const [account, setAccount] = useState(null);
  const [chainId, setChainId] = useState(null);
  const [isConnected, setIsConnected] = useState(false);
  const [contracts, setContracts] = useState(null);
  const [isLoading, setIsLoading] = useState(false);

  // Check if network is supported
  const isSupportedNetwork = useCallback((id) => {
    return CONTRACT_ADDRESSES[id] !== undefined;
  }, []);

  // Initialize contracts
  const initContracts = useCallback(async (signer, chainId) => {
    const addresses = CONTRACT_ADDRESSES[chainId];
    if (!addresses) return null;

    const tokenAContract = new ethers.Contract(addresses.TokenA, ERC20_ABI, signer);
    const tokenBContract = new ethers.Contract(addresses.TokenB, ERC20_ABI, signer);
    const dexContract = new ethers.Contract(addresses.SimpleDEX, DEX_ABI, signer);

    return {
      tokenA: tokenAContract,
      tokenB: tokenBContract,
      dex: dexContract,
      addresses
    };
  }, []);

  // Connect wallet
  const connectWallet = useCallback(async () => {
    if (!window.ethereum) {
      throw new Error('Please install MetaMask wallet!');
    }

    setIsLoading(true);
    try {
      const provider = new ethers.BrowserProvider(window.ethereum);
      const accounts = await provider.send('eth_requestAccounts', []);
      const signer = await provider.getSigner();
      const network = await provider.getNetwork();
      const chainId = Number(network.chainId);

      if (!isSupportedNetwork(chainId)) {
        throw new Error('Unsupported network! Please use Sepolia or Hardhat Local');
      }

      const contracts = await initContracts(signer, chainId);

      setProvider(provider);
      setSigner(signer);
      setAccount(accounts[0]);
      setChainId(chainId);
      setContracts(contracts);
      setIsConnected(true);

      return { account: accounts[0], chainId };
    } finally {
      setIsLoading(false);
    }
  }, [isSupportedNetwork, initContracts]);

  // Disconnect wallet
  const disconnectWallet = useCallback(() => {
    setProvider(null);
    setSigner(null);
    setAccount(null);
    setChainId(null);
    setContracts(null);
    setIsConnected(false);
  }, []);

  // Switch network
  const switchNetwork = useCallback(async (targetChainId) => {
    if (!window.ethereum) return;

    try {
      await window.ethereum.request({
        method: 'wallet_switchEthereumChain',
        params: [{ chainId: `0x${targetChainId.toString(16)}` }]
      });
    } catch (error) {
      // If network doesn't exist, try adding it
      if (error.code === 4902) {
        // Network addition logic can go here
        console.error('Network not found');
      }
    }
  }, []);

  // Listen for account changes
  useEffect(() => {
    if (window.ethereum) {
      const handleAccountsChanged = (accounts) => {
        if (accounts.length > 0) {
          setAccount(accounts[0]);
        } else {
          disconnectWallet();
        }
      };

      const handleChainChanged = () => {
        window.location.reload();
      };

      window.ethereum.on('accountsChanged', handleAccountsChanged);
      window.ethereum.on('chainChanged', handleChainChanged);

      return () => {
        window.ethereum.removeListener('accountsChanged', handleAccountsChanged);
        window.ethereum.removeListener('chainChanged', handleChainChanged);
      };
    }
  }, [disconnectWallet]);

  // Check if already connected
  useEffect(() => {
    const checkConnection = async () => {
      if (window.ethereum) {
        try {
          const provider = new ethers.BrowserProvider(window.ethereum);
          const accounts = await provider.listAccounts();

          if (accounts.length > 0) {
            const signer = await provider.getSigner();
            const network = await provider.getNetwork();
            const chainId = Number(network.chainId);

            if (isSupportedNetwork(chainId)) {
              const contracts = await initContracts(signer, chainId);
              setProvider(provider);
              setSigner(signer);
              setAccount(accounts[0].address);
              setChainId(chainId);
              setContracts(contracts);
              setIsConnected(true);
            }
          }
        } catch (error) {
          console.error('Check connection error:', error);
        }
      }
    };

    checkConnection();
  }, [isSupportedNetwork, initContracts]);

  const value = {
    provider,
    signer,
    account,
    chainId,
    isConnected,
    isLoading,
    contracts,
    connectWallet,
    disconnectWallet,
    switchNetwork,
    isSupportedNetwork
  };

  return (
    <Web3Context.Provider value={value}>
      {children}
    </Web3Context.Provider>
  );
}
