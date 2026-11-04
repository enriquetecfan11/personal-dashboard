import { TrendingUp } from 'lucide-react';
import { useMarkets } from '../../hooks/useMarkets';
import { QuoteRow, type QuoteRowData } from './QuoteRow';
import { DataMeta } from '../ui/DataMeta';
import { Card } from '../ui/Card';
import { cn } from '../../lib/cn';

/** Fila inferior de la Home: 7 magníficas (Finnhub) + cripto (CoinPaprika). */
export function StockTicker() {
  const { stocks, cryptos, loading, error, updatedAt, refresh } = useMarkets();

  const stockRows: QuoteRowData[] = stocks.map((q) => ({
    symbol: q.symbol,
    name: q.name,
    price: q.price,
    changePct: q.changePct,
    decimals: 2,
    spark: q.spark,
    variant: 'stock',
  }));

  const cryptoRows: QuoteRowData[] = cryptos.map((c) => ({
    symbol: c.symbol,
    name: c.name,
    price: c.priceUsd,
    changePct: c.change24h,
    decimals: c.decimals,
    spark: c.spark,
    variant: 'crypto',
  }));

  return (
    <Card className="dashboard-widget dashboard-stock-ticker relative flex min-h-0 items-stretch gap-2 px-6 py-4">
      <DataMeta
        className="absolute right-4 top-3"
        updatedAt={updatedAt}
        loading={loading}
        error={error}
        onRefresh={refresh}
      />

      {/* 7 magníficas */}
      <div className="flex min-w-0 flex-1 flex-col justify-center gap-2">
        <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-muted">
          Bolsa · 7 Magníficas
        </p>
        {stockRows.length > 0 ? (
          <div className="grid flex-1 grid-cols-7 gap-3">
            {stockRows.map((q) => (
              <QuoteRow key={q.symbol} quote={q} />
            ))}
          </div>
        ) : (
          <TickerPlaceholder count={7} cols={7} loading={loading} error={error} />
        )}
      </div>

      {/* Separador */}
      <div className="w-px bg-line" />

      {/* Cripto */}
      <div className="flex shrink-0 flex-col justify-center gap-2 pl-2" style={{ width: '32%' }}>
        <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.22em] text-accent">
          Cripto · USD
        </p>
        {cryptoRows.length > 0 ? (
          <div className="grid flex-1 grid-cols-3 gap-3">
            {cryptoRows.map((q) => (
              <QuoteRow key={q.symbol} quote={q} />
            ))}
          </div>
        ) : (
          <TickerPlaceholder count={3} cols={3} loading={loading} error={error} />
        )}
      </div>
    </Card>
  );
}

/** Esqueleto de carga / aviso de error mientras no haya datos que pintar. */
function TickerPlaceholder({
  count,
  cols,
  loading,
  error,
}: {
  count: number;
  cols: number;
  loading: boolean;
  error: string | null;
}) {
  if (!loading && error) {
    return <p className="flex-1 truncate text-xs text-muted">Mercados no disponibles — {error}</p>;
  }
  return (
    <div className={cn('grid flex-1 gap-3', cols === 7 ? 'grid-cols-7' : 'grid-cols-3')}>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="animate-pulse space-y-2.5">
          <div className="h-3 w-12 rounded bg-elevated" />
          <div className="h-3.5 w-16 rounded bg-elevated" />
        </div>
      ))}
    </div>
  );
}

export function StockTickerTitle() {
  return (
    <span className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-muted">
      <TrendingUp className="h-3.5 w-3.5" />
      Mercados
    </span>
  );
}
