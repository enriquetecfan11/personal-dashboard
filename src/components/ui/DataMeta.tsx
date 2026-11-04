import { RefreshCw } from 'lucide-react';
import { useClock } from '../../hooks/useClock';
import { relTime } from '../../lib/format';
import { cn } from '../../lib/cn';

interface DataMetaProps {
  updatedAt: Date | null;
  loading?: boolean;
  error?: string | null;
  onRefresh?: () => void;
  className?: string;
}

/** Chip discreto con la última actualización, avisos y refresco manual. */
export function DataMeta({
  updatedAt,
  loading = false,
  error,
  onRefresh,
  className,
}: DataMetaProps) {
  const now = useClock(30_000);

  return (
    <div className={cn('flex items-center gap-2', className)}>
      {error && (
        <span
          title={error}
          className="rounded border border-red-500/30 bg-red-500/10 px-1.5 py-px text-[9px] font-semibold uppercase tracking-wider text-red-500 dark:text-red-400"
        >
          Sin datos
        </span>
      )}
      {updatedAt && <span className="text-[10px] tabular-nums text-muted">{relTime(updatedAt, now)}</span>}
      {onRefresh && (
        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          title="Actualizar ahora"
          aria-label="Actualizar ahora"
          className="text-muted transition-colors hover:text-content disabled:opacity-40"
        >
          <RefreshCw className={cn('h-3 w-3', loading && 'animate-spin')} />
        </button>
      )}
    </div>
  );
}
