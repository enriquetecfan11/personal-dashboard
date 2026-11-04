import type { CryptoQuote, RemotePayload } from '../types';

const BASE = 'https://api.coinpaprika.com/v1';

/** Cripto objetivo: BTC, ETH y SOL (orden de exposición). CoinPaprika no
 * admite varios ids por llamada: una petición por moneda, en paralelo. */
const COINS: { id: string; symbol: string; name: string; decimals: number }[] = [
  { id: 'btc-bitcoin', symbol: 'BTC', name: 'Bitcoin', decimals: 0 },
  { id: 'eth-ethereum', symbol: 'ETH', name: 'Ethereum', decimals: 2 },
  { id: 'sol-solana', symbol: 'SOL', name: 'Solana', decimals: 2 },
];

interface PaprikaTicker {
  id: string;
  name: string;
  symbol: string;
  quotes: {
    USD: {
      price: number;
      percent_change_24h: number | null;
    };
  };
}

/**
 * Cripto vía CoinPaprika (API pública, sin clave, CORS abierto — plan
 * gratuito: ~25.000 llamadas/mes; 3 por ciclo aquí).
 *
 * Sin sparkline: el plan gratuito no incluye `/historical` (402), y el equipo
 * decidió no simularla. `Sparkline` degrada a `null` con menos de 2 puntos.
 */
export async function fetchCryptos(): Promise<RemotePayload<CryptoQuote[]>> {
  const results = await Promise.allSettled(
    COINS.map(async (coin): Promise<CryptoQuote> => {
      const res = await fetch(`${BASE}/tickers/${coin.id}`, { signal: AbortSignal.timeout(15_000) });
      if (!res.ok) throw new Error(`CoinPaprika API error (${res.status}) para ${coin.symbol}`);

      const t = (await res.json()) as PaprikaTicker;
      const price = t.quotes?.USD?.price;
      if (typeof price !== 'number') throw new Error(`CoinPaprika sin precio para ${coin.symbol}`);

      return {
        id: coin.id,
        symbol: coin.symbol,
        name: coin.name,
        priceUsd: price,
        change24h: t.quotes.USD.percent_change_24h ?? 0,
        decimals: coin.decimals,
        spark: [],
      };
    }),
  );

  const quotes = results.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []));
  if (!quotes.length) throw new Error('CoinPaprika no disponible');

  return { data: quotes };
}
