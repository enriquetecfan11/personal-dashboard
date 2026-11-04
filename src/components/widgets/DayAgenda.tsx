import { ArrowRight, ListTree } from 'lucide-react';
import { Fragment, useMemo } from 'react';
import type { CalendarEvent } from '../../types';
import type { Page } from '../../types';
import { calendarColor, capitalize, eventsOnDay, isOngoing } from '../../lib/events';
import { useClock } from '../../hooks/useClock';
import { useEvents } from '../../hooks/useEvents';
import { Card } from '../ui/Card';
import { EmptyState } from '../ui/EmptyState';
import { DataMeta } from '../ui/DataMeta';
import { cn } from '../../lib/cn';

const TIME_FMT = new Intl.DateTimeFormat('es-ES', { hour: '2-digit', minute: '2-digit', hour12: false });
const DAY_FMT  = new Intl.DateTimeFormat('es-ES', { weekday: 'short', day: 'numeric', month: 'short' });

function dayLabel(day: Date, todayMs: number): string {
  const diff = Math.round((day.getTime() - todayMs) / 86_400_000);
  if (diff === 0) return 'Hoy';
  if (diff === 1) return 'Mañana';
  return capitalize(DAY_FMT.format(day).replace(/\./g, ''));
}

function fmtTime(ev: CalendarEvent): string {
  return ev.allDay ? 'Todo el día' : TIME_FMT.format(ev.start);
}

function isUrl(str?: string): boolean {
  return typeof str === 'string' && /^https?:\/\//i.test(str.trim());
}

// Solo presentación: los datos originales del evento no se modifican.
const NOISE_PATTERNS: RegExp[] = [
  /<[^>]+>/g,
  /\b(?:https?:\/\/|www\.)\S+/gi,
  /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi,
  /\b[a-z]{3}-[a-z]{4}-[a-z]{3}\b/g,
  /\b(?:id|ref|uid)\s*[:#=]\s*\S+/gi,
  /\b(?=[a-z0-9_-]*\d)[a-z0-9_-]{20,}\b/gi,
  /[[(]\s*[)\]]/g,
];

function cleanText(str?: string): string {
  if (!str) return '';
  let out = str.replace(/&nbsp;/gi, ' ').replace(/&amp;/gi, '&');
  for (const re of NOISE_PATTERNS) out = out.replace(re, ' ');
  return out
    .replace(/\s+/g, ' ')
    .replace(/^[\s\-–—|·:,]+|[\s\-–—|·:,]+$/g, '')
    .trim();
}

function briefDescription(desc?: string): string {
  if (!desc) return '';
  const lines = desc.replace(/<br\s*\/?>|<\/p>/gi, '\n').split('\n');
  for (const line of lines) {
    const clean = cleanText(line);
    if (clean.length > 2) return clean;
  }
  return '';
}

export function DayAgenda({ onNavigate }: { onNavigate?: (p: Page) => void }) {
  const now = useClock(30_000);
  const { data: events, loading, error, updatedAt, refresh } = useEvents();

  const todayStart = useMemo(
    () => new Date(now.getFullYear(), now.getMonth(), now.getDate()),
    [now],
  );

  const days = useMemo(
    () =>
      Array.from({ length: 7 }, (_, i) => {
        const d = new Date(todayStart);
        d.setDate(todayStart.getDate() + i);
        return d;
      }),
    [todayStart],
  );

  const allWeekCount = useMemo(
    () => days.reduce((acc, day) => acc + eventsOnDay(events ?? [], day).length, 0),
    [events, days],
  );

  const grouped = useMemo(() => {
    const groups = days
      .map((day) => ({ day, events: eventsOnDay(events ?? [], day) }))
      .filter((g) => g.events.length > 0);

    let remaining = 5;
    return groups
      .map((g) => {
        const slice = g.events.slice(0, remaining);
        remaining -= slice.length;
        return { day: g.day, events: slice };
      })
      .filter((g) => g.events.length > 0);
  }, [events, days]);

  const shownCount = grouped.reduce((acc, g) => acc + g.events.length, 0);

  const nextId = useMemo(() => {
    for (const g of grouped) {
      for (const ev of g.events) {
        if (ev.end.getTime() > now.getTime()) return ev.id;
      }
    }
    return null;
  }, [grouped, now]);

  const hasData = shownCount > 0;

  return (
    <Card className="dashboard-widget dashboard-day-agenda flex h-full min-h-0 flex-col p-5">
      {/* Cabecera */}
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-[0.18em] text-muted">
          <ListTree className="h-4 w-4" />
          Agenda · 7 días
        </h2>
        <div className="flex items-center gap-2">
          <DataMeta updatedAt={updatedAt} loading={loading} error={error} onRefresh={refresh} />
          <span className="rounded-full border border-line bg-elevated px-2.5 py-0.5 text-xs font-semibold tabular-nums text-muted">
            {shownCount}
          </span>
        </div>
      </div>

      {/* Cuerpo */}
      {loading && !events ? (
        <AgendaSkeleton />
      ) : !events?.length && error ? (
        <EmptyState icon={ListTree} title="Agenda no disponible" subtitle={error} />
      ) : !hasData ? (
        <EmptyState icon={ListTree} title="Semana libre" subtitle="Sin eventos los próximos 7 días" />
      ) : (
        <div className="mt-3 mb-3 flex min-h-0 flex-1 flex-col gap-1.5 overflow-hidden">
          {grouped.map(({ day, events: dayEvents }) => (
            <Fragment key={day.toISOString()}>
              <div className="flex h-4 shrink-0 items-center gap-2">
                <span className="text-[10px] font-semibold uppercase leading-none tracking-[0.2em] text-muted/70">
                  {dayLabel(day, todayStart.getTime())}
                </span>
                <span className="h-px flex-1 bg-line" />
              </div>
              {dayEvents.map((ev) => (
                <EventRow
                  key={ev.id}
                  event={ev}
                  now={now}
                  color={calendarColor([], ev.calendarId)}
                  isNext={ev.id === nextId}
                />
              ))}
            </Fragment>
          ))}
        </div>
      )}

      {/* Pie */}
      {hasData && !loading && (
        <div className="mt-auto flex items-center justify-between border-t border-line pt-2.5">
          <span className="text-[11px] text-muted">
            {allWeekCount > shownCount
              ? `${shownCount} de ${allWeekCount} eventos`
              : `${allWeekCount} evento${allWeekCount !== 1 ? 's' : ''} esta semana`}
          </span>
          {onNavigate && (
            <button
              type="button"
              onClick={() => onNavigate('calendar')}
              className="flex items-center gap-1 text-[11px] font-medium text-accent transition-opacity hover:opacity-70"
            >
              Ver calendario
              <ArrowRight className="h-3 w-3" />
            </button>
          )}
        </div>
      )}
    </Card>
  );
}

function AgendaSkeleton() {
  return (
    <div className="mt-3 flex flex-1 flex-col gap-1.5">
      {Array.from({ length: 5 }).map((_, i) => (
        <div key={i} className="flex animate-pulse items-center gap-3 px-2.5 py-1.5">
          <div className="h-3 w-12 rounded bg-elevated" />
          <div className="h-4 w-0.5 rounded bg-elevated" />
          <div className={cn('h-3 rounded bg-elevated', i % 2 === 0 ? 'w-40' : 'w-28')} />
        </div>
      ))}
    </div>
  );
}

function EventRow({
  event,
  now,
  color,
  isNext,
}: {
  event: CalendarEvent;
  now: Date;
  color: string;
  isNext: boolean;
}) {
  const ongoing = isOngoing(event, now);
  const past = event.end.getTime() < now.getTime() && !ongoing;
  const highlighted = isNext && !past;
  const title = cleanText(event.title) || 'Sin título';
  const detail =
    briefDescription(event.description) ||
    (!isUrl(event.location) ? cleanText(event.location) : '') ||
    event.calendarName ||
    '';

  return (
    <div
      className={cn(
        'flex min-h-[44px] max-h-[120px] flex-1 basis-0 items-center gap-3 rounded-lg px-3 transition-colors',
        highlighted
          ? 'bg-blue-500/[0.07] ring-1 ring-inset ring-blue-500/20'
          : 'hover:bg-elevated/50',
        past && 'opacity-45',
      )}
    >
      {/* Hora */}
      <div className="w-[64px] shrink-0 text-right leading-tight tabular-nums">
        <p className={cn('text-[13px]', highlighted ? 'font-semibold text-content' : 'text-content/80')}>
          {fmtTime(event)}
        </p>
        {!event.allDay && (
          <p className="text-[11px] text-muted">{TIME_FMT.format(event.end)}</p>
        )}
      </div>

      {/* Indicador de calendario */}
      <div className="h-[70%] max-h-[44px] min-h-[24px] w-[3px] shrink-0 rounded-full" style={{ backgroundColor: color }} />

      {/* Título + descripción breve */}
      <div className="min-w-0 flex-1">
        <p
          className={cn(
            'truncate text-[14px] leading-snug',
            past ? 'text-muted line-through' : 'font-medium text-content',
          )}
          title={title}
        >
          {title}
        </p>
        {detail && (
          <p className="truncate text-[12px] leading-snug text-muted">{detail}</p>
        )}
      </div>

      {/* Badge "Ahora" */}
      {ongoing && (
        <span className="shrink-0 rounded-full bg-red-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-red-400">
          Ahora
        </span>
      )}
    </div>
  );
}
