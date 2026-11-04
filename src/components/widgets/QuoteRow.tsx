import { Sparkline } from '../ui/Sparkline';
import { fmtNum, fmtSignedPct } from '../../lib/format';
import { cn } from '../../lib/cn';

export interface QuoteRowData {
  symbol: string;
  name: string;
  price: number;
  changePct: number;
  decimals: number;
  spark: number[];
  /** Distinción visual en la fila (símbolo en accent para cripto). */
  variant?: 'stock' | 'crypto';
}

const UP = '#22c55e';
const DOWN = '#ef4444';

export function QuoteRow({ quote }: { quote: QuoteRowData }) {
  const up = quote.changePct >= 0;
  const color = up ? UP : DOWN;
  const crypto = quote.variant === 'crypto';

  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <div>
        <p className={cn('text-sm font-semibold tracking-tight', crypto && 'text-accent')}>{quote.symbol}</p>
        <p className="text-[10px] leading-tight text-muted">{quote.name}</p>
      </div>

      <div className="flex items-end justify-between gap-1.5">
        <div className="min-w-0">
          <p className="text-base font-semibold tabular-nums leading-none">
            {fmtNum(quote.price, quote.decimals)}
          </p>
          <p className={cn('mt-1 text-[11px] font-semibold tabular-nums leading-none', up ? 'text-green-500' : 'text-red-400')}>
            {fmtSignedPct(quote.changePct)}
          </p>
        </div>
        {quote.spark.length >= 2 && <Sparkline data={quote.spark} color={color} width={40} height={22} strokeWidth={1.4} />}
      </div>
    </div>
  );
}
