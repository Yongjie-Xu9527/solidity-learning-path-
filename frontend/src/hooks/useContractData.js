import { useState, useEffect, useCallback } from 'react';
import { useWeb3 } from '../contexts/Web3Context';
import { formatTokenAmount } from '../utils/formatters';

export function useBalances() {
  const { contracts, account } = useWeb3();
  const [balances, setBalances] = useState({
    tokenA: '0',
    tokenB: '0',
    lp: '0',
    eth: '0'
  });
  const [isLoading, setIsLoading] = useState(false);

  const fetchBalances = useCallback(async () => {
    if (!contracts || !account) return;

    setIsLoading(true);
    try {
      const [balanceA, balanceB, balanceLP, provider] = await Promise.all([
        contracts.tokenA.balanceOf(account),
        contracts.tokenB.balanceOf(account),
        contracts.dex.balanceOf(account),
        contracts.tokenA.runner.provider
      ]);

      const ethBalance = await provider.getBalance(account);

      setBalances({
        tokenA: formatTokenAmount(balanceA),
        tokenB: formatTokenAmount(balanceB),
        lp: formatTokenAmount(balanceLP),
        eth: formatTokenAmount(ethBalance)
      });
    } catch (error) {
      console.error('Error fetching balances:', error);
    } finally {
      setIsLoading(false);
    }
  }, [contracts, account]);

  useEffect(() => {
    fetchBalances();
  }, [fetchBalances]);

  return { balances, isLoading, refetch: fetchBalances };
}

export function usePoolInfo() {
  const { contracts } = useWeb3();
  const [poolInfo, setPoolInfo] = useState({
    reserveA: '0',
    reserveB: '0',
    totalSupply: '0',
    kValue: '0',
    priceAPerB: '0',
    priceBPerA: '0'
  });
  const [isLoading, setIsLoading] = useState(false);

  const fetchPoolInfo = useCallback(async () => {
    if (!contracts) return;

    setIsLoading(true);
    try {
      const totalSupply = await contracts.dex.totalSupply();
      if (totalSupply === 0n) {
        return;
      }
      const reserves = await contracts.dex.getReserves();
      const reserveA = reserves[0];
      const reserveB = reserves[1];
      const kValue = await contracts.dex.getK();
      const prices = await contracts.dex.getPrice();
      const priceAPerB = prices[0];
      const priceBPerA = prices[1];

      setPoolInfo({
        reserveA: formatTokenAmount(reserveA),
        reserveB: formatTokenAmount(reserveB),
        totalSupply: formatTokenAmount(totalSupply),
        kValue: formatTokenAmount(kValue),
        priceAPerB: formatTokenAmount(priceAPerB),
        priceBPerA: formatTokenAmount(priceBPerA)
      });
    } catch (error) {
      if (!error?.message?.includes('No liquidity')) {
        console.error('Error fetching pool info:', error);
      }
    } finally {
      setIsLoading(false);
    }
  }, [contracts]);

  useEffect(() => {
    fetchPoolInfo();
  }, [fetchPoolInfo]);

  return { poolInfo, isLoading, refetch: fetchPoolInfo };
}

export function useProtocolFee() {
  const { contracts } = useWeb3();
  const [feeInfo, setFeeInfo] = useState({
    feeA: '0',
    feeB: '0',
    feeRecipient: ''
  });
  const [isLoading, setIsLoading] = useState(false);

  const fetchProtocolFee = useCallback(async () => {
    if (!contracts) return;

    setIsLoading(true);
    try {
      const feeResult = await contracts.dex.getProtocolFee();
      const feeA = feeResult[0];
      const feeB = feeResult[1];
      const feeRecipient = await contracts.dex.feeRecipient();

      setFeeInfo({
        feeA: formatTokenAmount(feeA),
        feeB: formatTokenAmount(feeB),
        feeRecipient
      });
    } catch (error) {
      console.error('Error fetching protocol fee:', error);
    } finally {
      setIsLoading(false);
    }
  }, [contracts]);

  useEffect(() => {
    fetchProtocolFee();
  }, [fetchProtocolFee]);

  return { feeInfo, isLoading, refetch: fetchProtocolFee };
}

export function useTWAPInfo() {
  const { contracts } = useWeb3();
  const [twapInfo, setTwapInfo] = useState({
    priceACumulative: '0',
    priceBCumulative: '0',
    blockTimestampLast: '0'
  });
  const [isLoading, setIsLoading] = useState(false);

  const fetchTWAPInfo = useCallback(async () => {
    if (!contracts) return;

    setIsLoading(true);
    try {
      const [priceACumulative, priceBCumulative, blockTimestampLast] = await Promise.all([
        contracts.dex.priceACumulativeLast(),
        contracts.dex.priceBCumulativeLast(),
        contracts.dex.blockTimestampLast()
      ]);

      setTwapInfo({
        priceACumulative: priceACumulative.toString(),
        priceBCumulative: priceBCumulative.toString(),
        blockTimestampLast: blockTimestampLast.toString()
      });
    } catch (error) {
      console.error('Error fetching TWAP info:', error);
    } finally {
      setIsLoading(false);
    }
  }, [contracts]);

  useEffect(() => {
    fetchTWAPInfo();
  }, [fetchTWAPInfo]);

  const getSnapshot = useCallback(async () => {
    if (!contracts) return null;

    try {
      const snapshot = await contracts.dex.getSnapshot();
      return {
        priceACumulative: snapshot.priceACumulative,
        priceBCumulative: snapshot.priceBCumulative,
        timestamp: snapshot.timestamp
      };
    } catch (error) {
      console.error('Error getting snapshot:', error);
      return null;
    }
  }, [contracts]);

  const calculateTWAP = useCallback(async (snapshot) => {
    if (!contracts || !snapshot) return null;

    try {
      const result = await contracts.dex.getTWAP(snapshot);
      const twapA = result[0];
      const twapB = result[1];
      return {
        twapA: formatTokenAmount(twapA),
        twapB: formatTokenAmount(twapB)
      };
    } catch (error) {
      console.error('Error calculating TWAP:', error);
      return null;
    }
  }, [contracts]);

  return { twapInfo, isLoading, refetch: fetchTWAPInfo, getSnapshot, calculateTWAP };
}
