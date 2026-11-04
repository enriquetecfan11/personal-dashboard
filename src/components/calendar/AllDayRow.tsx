import type { CalendarEvent, CalendarSource } from '../../types';
import type { DayBucket } from '../../lib/events';
import { dayKey } from '../../lib/events';
import { cn } from '../../lib/cn';

interface AllDayRowProps {
  days: Date[];
  buckets: Map<string, DayBucket>;
  sources: CalendarSource[];
  maxLanes?: number;
  onSelect: (event: CalendarEvent) => void;
  onOpenDay?: (day: Date) => void;
}

/** Fila superior para eventos de día completo (Google Calendar style). */
export function AllDayRow({
  days,
  buckets,
  sources,
  maxLanes = 2,
  onSelect,
  onOpenDay,
}: AllDayRowProps) {
  const maxCount = Math.max(
    0,
    ...days.map((day) => buckets.get(dayKey(day))?.allDay.length ?? 0),
  );
  if (maxCount === 0) return null;

  const lanes = Math.min(maxLanes, maxCount);
  const colorOf = (event: CalendarEvent) =>
    sources.find((source) => source.id === event.calendarId)?.color ?? '#64748b';

  return (
    <div className="flex shrink-0 border-b border-line bg-card">
      <div className="flex w-14 shrink-0 items-start justify-end pr-2 pt-1.5">
        <span className="text-right text-[9px] font-medium leading-tight text-muted">
          todo
          <br />
          el día
        </span>
      </div>
      <div
        className="grid flex-1"
        style={{ gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))` }}
      >
        {days.map((day) => {
          const events = buckets.get(dayKey(day))?.allDay ?? [];
          const visible = events.slice(0, lanes);
          const hidden = events.length - visible.length;
          return (
            <div
              key={day.getTime()}
              className="flex flex-col gap-1 border-r border-line/50 px-1 py-1 last:border-r-0"
              style={{ minHeight: lanes * 21 + 8 }}
            >
              {visible.map((event) => {
                const color = colorOf(event);
                return (
                  <button
                    key={event.id}
                    type="button"
                    onClick={() => onSelect(event)}
                    title={`${event.title} · Todo el día`}
                    className="flex h-[18px] w-full items-center gap-1 overflow-hidden rounded border-l-2 px-1 text-left text-[9.5px] font-medium text-content transition-opacity hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/70"
                    style={{ borderLeftColor: color, backgroundColor: `${color}1f` }}
                  >
                    <span className="truncate">{event.title}</span>
                  </button>
                );
              })}
              {hidden > 0 && (
                <button
                  type="button"
                  onClick={onOpenDay ? () => onOpenDay(day) : undefined}
                  className={cn(
                    'w-full rounded px-1 text-left text-[9px] font-semibold text-muted',
                    onOpenDay ? 'hover:bg-elevated hover:text-content' : 'cursor-default',
                  )}
                >
                  +{hidden} más
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
