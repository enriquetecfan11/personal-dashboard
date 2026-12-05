import { CalendarDays, Check } from 'lucide-react';
import type { CalendarSource } from '../../types';
import { Card } from '../ui/Card';
import { cn } from '../../lib/cn';

interface CalendarPanelProps {
  sources: CalendarSource[];
  /** Recuento por calendario; se omite cuando la fuente no expone eventos. */
  counts?: Map<string, number>;
  /** Total en el rango; se omite cuando la fuente no expone eventos. */
  total?: number;
  loading?: boolean;
  onToggle: (id: string) => void;
  onSetAll: (enabled: boolean) => void;
}

/** Panel lateral para activar/desactivar calendarios. */
export function CalendarPanel({
  sources,
  counts,
  total,
  loading = false,
  onToggle,
  onSetAll,
}: CalendarPanelProps) {
  const allEnabled = sources.length > 0 && sources.every((source) => source.enabled);
  const allDisabled = sources.length > 0 && sources.every((source) => !source.enabled);

  return (
    <Card className="calendar-panel flex w-60 shrink-0 flex-col p-4 xl:w-64">
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-muted">
          <CalendarDays className="h-3.5 w-3.5" />
          Calendarios
        </h2>
        <span className="rounded-full border border-line bg-elevated px-2 py-0.5 text-[10px] font-semibold tabular-nums text-muted">
          {sources.length}
        </span>
      </div>

      {sources.length > 0 && (
        <div className="mt-2 flex items-center gap-1.5 text-[10px] font-medium text-muted">
          <button
            type="button"
            onClick={() => onSetAll(true)}
            disabled={allEnabled}
            className="rounded px-1 py-0.5 transition-colors hover:bg-elevated hover:text-content disabled:opacity-40"
          >
            Todos
          </button>
          <span className="text-line">·</span>
          <button
            type="button"
            onClick={() => onSetAll(false)}
            disabled={allDisabled}
            className="rounded px-1 py-0.5 transition-colors hover:bg-elevated hover:text-content disabled:opacity-40"
          >
            Ninguno
          </button>
        </div>
      )}

      <div className="calendar-sources mt-2 flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto scroll-slim pr-0.5">
        {loading && sources.length === 0
          ? Array.from({ length: 3 }).map((_, index) => (
              <div key={index} className="animate-pulse rounded-lg px-2 py-2">
                <div className="h-3 w-28 rounded bg-elevated" />
              </div>
            ))
          : sources.map((source) => {
              const count = counts?.get(source.id) ?? 0;
              return (
                <button
                  key={source.id}
                  type="button"
                  role="switch"
                  aria-checked={source.enabled}
                  onClick={() => onToggle(source.id)}
                  className="group flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
                >
                  <span
                    className="flex h-4 w-4 shrink-0 items-center justify-center rounded-[4px] border transition-colors"
                    style={{
                      borderColor: source.color,
                      backgroundColor: source.enabled ? source.color : 'transparent',
                    }}
                  >
                    {source.enabled && (
                      <Check className="h-3 w-3 text-white" strokeWidth={3.2} />
                    )}
                  </span>
                  <span
                    className={cn(
                      'min-w-0 flex-1 truncate text-xs',
                      source.enabled ? 'text-content' : 'text-muted',
                    )}
                    title={source.name}
                  >
                    {source.name}
                  </span>
                  <span
                    className={cn(
                      'shrink-0 text-[10px] tabular-nums',
                      count > 0 ? 'text-muted' : 'text-muted/40',
                    )}
                  >
                    {counts ? count : ''}
                  </span>
                </button>
              );
            })}
        {!loading && sources.length === 0 && (
          <div className="flex flex-1 flex-col items-center justify-center gap-2 py-8 text-center">
            <div className="flex h-9 w-9 items-center justify-center rounded-full border border-line bg-elevated">
              <CalendarDays className="h-4 w-4 text-muted" />
            </div>
            <p className="text-xs font-medium text-content">Sin calendarios</p>
            <p className="max-w-[150px] text-[10px] leading-relaxed text-muted">
              Activa los calendarios que quieras ver en la semana.
            </p>
          </div>
        )}
      </div>

      <div className="calendar-summary mt-auto shrink-0 border-t border-line pt-3">
        {total !== undefined && (
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-[10px] uppercase tracking-[0.16em] text-muted">En el rango</span>
            <span className="text-sm font-semibold tabular-nums">{total}</span>
          </div>
        )}
        <p className="mt-1 text-[10px] text-muted/80">Google Calendar · n8n MCP</p>
      </div>
    </Card>
  );
}
