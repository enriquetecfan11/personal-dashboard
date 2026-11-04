import { useCallback } from 'react';
import type { CryptoQuote, Quote } from '../types';
import { useRemoteData } from './useRemoteData';
import { fetchMagnificent7 } from '../services/finnhub';
import { fetchCryptos } from '../services/coinpaprika';

/** Requisito: cotizaciones cada 60 minutos. */
const TTL_MS = 60 * 60 * 1000;

export interface MarketData {
  stocks: Quote[];
  cryptos: CryptoQuote[];
  loading: boolean;
  error: string | null;
  updatedAt: Date | null;
  refresh: () => void;
}

/** Mercados: 7 magníficas (Finnhub) + cripto (CoinPaprika), refresco conjunto. */
export function useMarkets(): MarketData {
  const stocks = useRemoteData<Quote[]>({ cacheKey: 'finnhub:mag7', ttlMs: TTL_MS, fetcher: fetchMagnificent7 });
  const cryptos = useRemoteData<CryptoQuote[]>({ cacheKey: 'coinpaprika:cripto', ttlMs: TTL_MS, fetcher: fetchCryptos });

  const refresh = useCallback(() => {
    stocks.refresh();
    cryptos.refresh();
  }, [stocks.refresh, cryptos.refresh]);

  const errors = [stocks.error, cryptos.error].filter((e): e is string => !!e);
  const stamps = [stocks.updatedAt, cryptos.updatedAt].filter((d): d is Date => d instanceof Date);

  return {
    stocks: stocks.data ?? [],
    cryptos: cryptos.data ?? [],
    loading: stocks.loading || cryptos.loading,
    error: errors.join(' · ') || null,
    updatedAt: stamps.sort((a, b) => b.getTime() - a.getTime())[0] ?? null,
    refresh,
  };
}
