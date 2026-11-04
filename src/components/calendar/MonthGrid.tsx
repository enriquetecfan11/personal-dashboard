import { Loader2 } from 'lucide-react';
import { useMemo } from 'react';
import type { CalendarEvent, CalendarSource } from '../../types';
import {
  buildEventsByDay,
  dayKey,
  fmtShortDate,
  fmtWeekdayShort,
  isSameMonth,
} from '../../lib/events';
import { fmtTime } from '../../lib/format';
import { cn } from '../../lib/cn';

interface MonthGridProps {
  anchor: Date;
  days: Date[];
  events: CalendarEvent[];
  sources: CalendarSource[];
  todayKey: string;
  loading?: boolean;
  onSelect: (event: CalendarEvent) => void;
  onOpenDay: (day: Date) => void;
}

const MAX_VISIBLE = 3;

/** Vista mensual 6×7 que ocupa todo el alto disponible. */
export function MonthGrid({
  anchor,
  days,
  events,
  sources,
  todayKey,
  loading = false,
  onSelect,
  onOpenDay,
}: MonthGridProps) {
  const byDay = useMemo(() => buildEventsByDay(events, days), [events, days]);
  const colorOf = (event: CalendarEvent) =>
    sources.find((source) => source.id === event.calendarId)?.color ?? '#64748b';

  return (
    <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-line bg-card">
      <div className="grid shrink-0 grid-cols-7 border-b border-line bg-card">
        {days.slice(0, 7).map((day) => (
          <div
            key={day.getTime()}
            className="border-r border-line/50 py-2 text-center text-[10px] font-semibold uppercase tracking-widest text-muted last:border-r-0"
          >
            {fmtWeekdayShort(day)}
          </div>
        ))}
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-7 grid-rows-6 border-l border-t border-line/60">
        {days.map((day) => {
          const inMonth = isSameMonth(day, anchor);
          const isToday = dayKey(day) === todayKey;
          const dayEvents = byDay.get(dayKey(day)) ?? [];
          const visible = dayEvents.slice(0, MAX_VISIBLE);
          const hidden = dayEvents.length - visible.length;

          return (
            <div
              key={day.getTime()}
              className={cn(
                'flex min-h-0 flex-col gap-0.5 overflow-hidden border-b border-r border-line/60 p-1.5 transition-colors',
                !inMonth && 'bg-elevated/20',
                isToday && 'bg-accent/[0.045]',
                'hover:bg-elevated/40',
              )}
            >
              <div className="mb-0.5 flex shrink-0 items-center justify-between">
                <button
                  type="button"
                  onClick={() => onOpenDay(day)}
                  aria-label={`Ver día ${fmtShortDate(day)}`}
                  className={cn(
                    'flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-semibold tabular-nums transition-colors',
                    isToday
                      ? 'bg-accent text-white'
                      : inMonth
                        ? 'text-content hover:bg-elevated'
                        : 'text-muted hover:bg-elevated',
                  )}
                >
                  {day.getDate()}
                </button>
                {dayEvents.length > 0 && (
                  <span className="text-[9px] tabular-nums text-muted/70">{dayEvents.length}</span>
                )}
              </div>

              <div className="flex min-h-0 flex-1 flex-col gap-0.5 overflow-hidden">
                {visible.map((event) => {
                  const color = colorOf(event);
                  return (
                    <button
                      key={event.id}
                      type="button"
                      onClick={() => onSelect(event)}
                      title={`${event.title} · ${
                        event.allDay ? 'Todo el día' : `${fmtTime(event.start)}–${fmtTime(event.end)}`
                      }`}
                      className={cn(
                        'flex w-full shrink-0 items-center gap-1 overflow-hidden rounded px-1 py-[2px] text-left text-[9.5px] leading-tight transition-colors hover:bg-elevated',
                        !inMonth && 'opacity-55',
                        event.allDay && 'font-medium',
                      )}
                      style={
                        event.allDay
                          ? { backgroundColor: `${color}1f`, borderLeft: `2px solid ${color}` }
                          : undefined
                      }
                    >
                      {!event.allDay && (
                        <span
                          className="h-1.5 w-1.5 shrink-0 rounded-full"
                          style={{ backgroundColor: color }}
                        />
                      )}
                      {!event.allDay && (
                        <span className="shrink-0 tabular-nums text-muted">
                          {fmtTime(event.start)}
                        </span>
                      )}
                      <span className="truncate text-content">{event.title}</span>
                    </button>
                  );
                })}
                {hidden > 0 && (
                  <button
                    type="button"
                    onClick={() => onOpenDay(day)}
                    className="w-full shrink-0 rounded px-1 text-left text-[9px] font-semibold text-muted hover:bg-elevated hover:text-content"
                  >
                    +{hidden} más
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {loading && events.length === 0 && (
        <div className="pointer-events-none absolute inset-0 z-40 flex items-center justify-center bg-card/55">
          <span className="flex items-center gap-2 rounded-xl border border-line bg-card px-4 py-2 text-xs font-medium text-muted shadow-sm">
            <Loader2 className="h-4 w-4 animate-spin text-accent" />
            Cargando agenda…
          </span>
        </div>
      )}
    </div>
  );
}
