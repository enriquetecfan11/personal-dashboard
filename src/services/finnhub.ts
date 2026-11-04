import type { Quote } from '../types';
import { env } from '../config/env';

const BASE = 'https://finnhub.io/api/v1';

/** Las 7 magníficas en el orden de exposición. */
const SYMBOLS: { symbol: string; name: string }[] = [
  { symbol: 'AAPL', name: 'Apple' },
  { symbol: 'MSFT', name: 'Microsoft' },
  { symbol: 'NVDA', name: 'NVIDIA' },
  { symbol: 'GOOGL', name: 'Alphabet' },
  { symbol: 'AMZN', name: 'Amazon' },
  { symbol: 'META', name: 'Meta Platforms' },
  { symbol: 'TSLA', name: 'Tesla' },
];

interface FinnhubQuote {
  c: number; // precio actual
  d: number | null; // variación absoluta
  dp: number | null; // variación %
  pc: number; // cierre anterior
}

interface FinnhubCandles {
  s: 'ok' | 'no_data';
  c?: number[]; // cierres
}

async function getJson<T>(path: string): Promise<T> {
  const res = await fetch(`${BASE}${path}`, { signal: AbortSignal.timeout(15_000) });
  if (!res.ok) throw new Error(`Finnhub API error (${res.status})`);
  return (await res.json()) as T;
}

/** Cotización de un símbolo; la sparkline es lo último que falla en el plan gratis. */
async function fetchQuote(symbol: string): Promise<Quote> {
  const name = SYMBOLS.find((s) => s.symbol === symbol)?.name ?? symbol;
  const q = await getJson<FinnhubQuote>(`/quote?symbol=${symbol}&token=${env.finnhubKey}`);
  if (!q.c) throw new Error(`Finnhub sin precio para ${symbol}`);

  const changeAbs = q.d ?? q.c - q.pc;
  const changePct = q.dp ?? (q.pc ? (changeAbs / q.pc) * 100 : 0);

  // Serie diaria reciente para la sparkline; si el plan no la permite
  // (403/429) se degrada a [cierre anterior, actual] sin romper la UI.
  let spark = [q.pc || q.c, q.c];
  try {
    const to = Math.floor(Date.now() / 1000);
    const from = to - 14 * 86_400;
    const candles = await getJson<FinnhubCandles>(
      `/stock/candle?symbol=${symbol}&resolution=D&from=${from}&to=${to}&token=${env.finnhubKey}`,
    );
    if (candles.s === 'ok' && candles.c?.length) spark = candles.c.slice(-10);
  } catch {
    /* fallback silencioso */
  }

  return { symbol, name, price: q.c, changeAbs, changePct, spark };
}

/**
 * 7 magníficas vía Finnhub (plan gratuito: 60 llamadas/min — 14 por ciclo).
 * Sin clave configurada devuelve una lista vacía (estado vacío en la UI).
 */
export async function fetchMagnificent7(): Promise<{ data: Quote[] }> {
  if (!env.finnhubKey) return { data: [] };

  const results = await Promise.allSettled(SYMBOLS.map((s) => fetchQuote(s.symbol)));
  const quotes = results.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []));

  if (!quotes.length) throw new Error('Finnhub no disponible');
  return { data: quotes };
}
