import { useClock } from '../../hooks/useClock';
import { pad2 } from '../../lib/format';
import { Card } from '../ui/Card';

/** Reloj protagonista de la Home, con fecha y progreso del día. */
export function BigClock() {
  const now = useClock();

  const dateLabel = now.toLocaleDateString('es-ES', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  const dayPct = ((minutesOfDay(now) / (24 * 60)) * 100).toFixed(1);

  return (
    <Card className="dashboard-widget dashboard-big-clock flex h-full min-h-0 flex-col p-8">
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-muted">
          {dateLabel}
        </p>
        <div className="flex flex-1 items-center">
          <div className="flex w-full items-baseline gap-3">
            <time className="text-[8.5rem] font-semibold leading-none tracking-tighter tabular-nums text-content">
              {pad2(now.getHours())}:{pad2(now.getMinutes())}
            </time>
            <span className="text-3xl font-medium tabular-nums text-muted">
              {pad2(now.getSeconds())}
            </span>
          </div>
        </div>
      </div>

      <div>
        <div className="mb-2 flex items-center justify-between text-[11px] text-muted">
          <span className="uppercase tracking-[0.18em]">Progreso del día</span>
          <span className="tabular-nums">{dayPct} %</span>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-elevated">
          <div
            className="h-full rounded-full bg-accent transition-all duration-700"
            style={{ width: `${dayPct}%` }}
          />
        </div>
      </div>
    </Card>
  );
}

function minutesOfDay(d: Date): number {
  return d.getHours() * 60 + d.getMinutes();
}
