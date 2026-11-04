import { Clock3, Globe } from 'lucide-react';
import type { Service, ServiceStatus } from '../../types';
import { relTime } from '../../lib/format';
import { cn } from '../../lib/cn';

const STATUS_META: Record<ServiceStatus, { label: string; color: string; bg: string; text: string }> = {
  up: { label: 'Operativo', color: '#22c55e', bg: 'bg-green-500/10', text: 'text-green-500 dark:text-green-400' },
  degraded: { label: 'Degradado', color: '#f59e0b', bg: 'bg-amber-500/10', text: 'text-amber-500 dark:text-amber-400' },
  down: { label: 'Caído', color: '#ef4444', bg: 'bg-red-500/10', text: 'text-red-500 dark:text-red-400' },
};

export function StatusDot({ status }: { status: ServiceStatus }) {
  const meta = STATUS_META[status];
  return (
    <span
      title={meta.label}
      className={cn('h-2.5 w-2.5 shrink-0 rounded-full', status !== 'up' && 'pulse-dot')}
      style={{ backgroundColor: meta.color }}
    />
  );
}

/** Barras de latencia de los últimos checks. */
export function LatencyBars({ history }: { history: number[] }) {
  const max = Math.max(...history, 1);
  return (
    <div className="flex h-8 items-end gap-[3px]">
      {history.map((ms, i) => {
        const down = ms === 0;
        const degraded = !down && ms > 300;
        return (
          <span
            key={i}
            title={`${ms || '—'} ms`}
            className="w-1.5 rounded-sm"
            style={{
              height: down ? 3 : Math.max(4, (ms / max) * 30),
              backgroundColor: down ? '#ef4444' : degraded ? '#f59e0b' : 'rgba(34,197,94,0.75)',
            }}
          />
        );
      })}
    </div>
  );
}

export function ServiceCard({ service, now }: { service: Service; now: Date }) {
  const meta = STATUS_META[service.status];

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-line bg-card p-5 transition-colors duration-150 hover:bg-elevated">
      {/* Cabecera: estado + nombre + dominio */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <StatusDot status={service.status} />
            <h2 className="truncate text-sm font-semibold text-content">{service.name}</h2>
          </div>
          <p className="mt-1 flex items-center gap-1 truncate pl-[18px] text-xs text-muted">
            <Globe className="h-3 w-3 shrink-0" />
            {service.url}
          </p>
        </div>
        <span className={cn('shrink-0 rounded-full px-2 py-1 text-[10px] font-semibold uppercase tracking-wide', meta.bg, meta.text)}>
          {meta.label}
        </span>
      </div>

      {/* Latencia + historial */}
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <p className={cn('text-2xl font-semibold tabular-nums leading-none', service.status === 'down' ? 'text-muted' : 'text-content')}>
            {service.status === 'down' ? (
              '—'
            ) : (
              <>
                {service.latencyMs}
                <span className="ml-1 text-sm font-medium text-muted">ms</span>
              </>
            )}
          </p>
          <p className="mt-1 text-[10px] font-medium uppercase tracking-widest text-muted">Latencia</p>
        </div>
        <LatencyBars history={service.history} />
      </div>

      {/* Última comprobación */}
      <p className="flex items-center gap-1.5 border-t border-line pt-3 text-[11px] tabular-nums text-muted">
        <Clock3 className="h-3.5 w-3.5" />
        Última comprobación {relTime(service.lastCheck, now)}
      </p>
    </div>
  );
}
