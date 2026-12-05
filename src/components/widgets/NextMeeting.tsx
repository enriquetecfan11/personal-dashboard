import { Bell, MapPin, Video } from 'lucide-react';
import { useMemo } from 'react';
import type { CalendarEvent } from '../../types';
import { calendarColor } from '../../lib/events';
import { capitalize, fmtRange, nextRelevantEvent } from '../../lib/events';
import { fmtDue } from '../../lib/format';
import { useClock } from '../../hooks/useClock';
import { useEvents } from '../../hooks/useEvents';
import { Card } from '../ui/Card';
import { EmptyState } from '../ui/EmptyState';
import { DataMeta } from '../ui/DataMeta';
import { cn } from '../../lib/cn';

function countdownLabel(start: Date, now: Date): string {
  const diffMin = Math.round((start.getTime() - now.getTime()) / 60_000);
  if (diffMin <= 0) return 'ahora';
  if (diffMin < 60) return `en ${diffMin} min`;
  if (diffMin >= 24 * 60) {
    const days = Math.floor(diffMin / (24 * 60));
    const hours = Math.floor((diffMin % (24 * 60)) / 60);
    return hours > 0 ? `en ${days} d ${hours} h` : `en ${days} d`;
  }
  const h = Math.floor(diffMin / 60);
  const m = diffMin % 60;
  return m > 0 ? `en ${h} h ${m} min` : `en ${h} h`;
}

export function NextMeeting({ compact = false }: { compact?: boolean }) {
  const now = useClock(5000);
  const { data: events, loading, updatedAt, refresh } = useEvents();
  const next = useMemo(() => nextRelevantEvent(events ?? [], now), [events, now]);

  const shell = compact ? 'compact-card justify-center' : 'dashboard-widget dashboard-next-meeting flex min-h-0 flex-col';

  if (loading && !events) {
    return (
      <Card className={cn(shell, !compact && 'p-6')}>
        <div className="animate-pulse space-y-3">
          <div className="h-3 w-28 rounded bg-elevated" />
          <div className="h-6 w-52 rounded bg-elevated" />
          <div className="h-9 w-24 rounded bg-elevated" />
          <div className="h-2 w-full rounded bg-elevated" />
        </div>
      </Card>
    );
  }

  if (!next) {
    return (
      <Card className={cn(shell, !compact && 'justify-center p-6')}>
        <EmptyState icon={Bell} title="Sin más reuniones" subtitle="Disfruta del día" />
      </Card>
    );
  }

  const { event, ongoing } = next as { event: CalendarEvent; ongoing: boolean };
  // Fuentes de calendario vendrán con la integración de agenda; sin ellas, color neutro.
  const color = calendarColor([], event.calendarId);

  if (compact) {
    return (
      <Card className="compact-card compact-event" style={{ borderLeft: `3px solid ${color}` }}>
        <div className="compact-card-header">
          <p className="compact-label">{ongoing ? 'En curso' : 'Próximo evento'}</p>
          <DataMeta updatedAt={null} loading={loading} onRefresh={refresh} />
        </div>
        <p className="compact-title">{event.title}</p>
        <p className="compact-detail tabular-nums">
          <span>{capitalize(fmtDue(event.start, now))}</span>
          {' · '}
          <span className="whitespace-nowrap">{event.allDay ? 'Todo el día' : fmtRange(event)}</span>
        </p>
        <p className={cn('compact-countdown', ongoing && 'text-accent')}>
          {ongoing ? `Termina ${countdownLabel(event.end, now)}` : `Empieza ${countdownLabel(event.start, now)}`}
        </p>
      </Card>
    );
  }

  /* Barra de progreso:
   * - En curso → fracción transcurrida del evento.
   * - Próximo → acercamiento a la hora de inicio (se completa en la última hora). */
  const foreseenMs = event.end.getTime() - event.start.getTime();
  const elapsedPct = Math.min(100, Math.max(0, ((now.getTime() - event.start.getTime()) / foreseenMs) * 100));
  const minsToStart = Math.round((event.start.getTime() - now.getTime()) / 60_000); // negativo si en curso
  const startPct = Math.min(100, Math.max(0, 100 - (minsToStart / 60) * 100));

  return (
    <Card className="dashboard-widget dashboard-next-meeting flex flex-col justify-between gap-4 p-6" style={{ borderLeft: `3px solid ${color}` }}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-[0.22em] text-muted">
          {ongoing ? 'En curso' : 'Próxima reunión'}
        </span>
        <DataMeta updatedAt={updatedAt} loading={loading} onRefresh={refresh} />
        {event.location?.toLowerCase().includes('meet') ? (
          <Video className="h-4 w-4 text-muted" />
        ) : (
          <Bell className="h-4 w-4 text-muted" />
        )}
      </div>

      <div>
        <p className="truncate text-2xl font-semibold leading-tight tracking-tight">{event.title}</p>
        <p className="mt-1 flex items-center gap-1.5 text-sm text-muted">
          <span className="tabular-nums">{fmtRange(event)}</span>
          {event.location && (
            <>
              <span aria-hidden="true">·</span>
              <MapPin className="h-3.5 w-3.5" />
              <span className="truncate">{event.location}</span>
            </>
          )}
        </p>
      </div>

      <div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-elevated">
          <div
            className={cn('h-full rounded-full transition-all duration-700', ongoing ? 'bg-accent' : 'bg-accent/50')}
            style={{ width: `${ongoing ? elapsedPct : startPct}%` }}
          />
        </div>
        <div className="mt-1.5 flex items-baseline justify-between">
          <span className="text-[10px] uppercase tracking-[0.18em] text-muted">
            {ongoing ? 'Queda' : 'Empieza'}
          </span>
          <span
            className={cn(
              'text-base font-semibold tabular-nums tracking-tight',
              ongoing ? 'text-accent' : 'text-content',
            )}
          >
            {countdownLabel(ongoing ? event.end : event.start, now)}
          </span>
        </div>
      </div>
    </Card>
  );
}
