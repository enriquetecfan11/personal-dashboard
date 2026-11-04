import { cn } from '../../lib/cn';
import { dayKey, fmtWeekdayShort } from '../../lib/events';

interface TimeGutterProps {
  hours: number[];
  hourHeight: number;
  /** Posición de la línea de "ahora" dentro del contenido (px). */
  nowTop?: number;
  nowLabel?: string;
}

/** Columna de horas a la izquierda de la vista semanal/diaria. */
export function TimeGutter({ hours, hourHeight, nowTop, nowLabel }: TimeGutterProps) {
  return (
    <div
      className="relative w-14 shrink-0 pr-2 text-right"
      style={{ height: hours.length * hourHeight }}
    >
      {hours.map((hour, index) => (
        <div
          key={hour}
          className="relative text-[10px] font-medium text-muted"
          style={{ height: hourHeight }}
        >
          <span
            className={cn(
              'absolute right-2 tabular-nums',
              index === 0 ? 'top-0' : 'top-0 -translate-y-1/2',
            )}
          >
            {hour.toString().padStart(2, '0')}:00
          </span>
        </div>
      ))}

      {nowTop !== undefined && nowLabel && (
        <span
          className="absolute right-0.5 z-30 -translate-y-1/2 rounded bg-red-500 px-1 py-px text-[9px] font-semibold tabular-nums text-white shadow-sm"
          style={{ top: Math.max(7, nowTop) }}
        >
          {nowLabel}
        </span>
      )}
    </div>
  );
}

interface DayHeaderRowProps {
  days: Date[];
  todayKey: string;
  /** Al pulsar un día se puede saltar a la vista diaria. */
  onOpenDay?: (day: Date) => void;
}

/** Cabecera de días alineada con la rejilla. */
export function DayHeaderRow({ days, todayKey, onOpenDay }: DayHeaderRowProps) {
  return (
    <div className="flex shrink-0 border-b border-line bg-card">
      <div className="w-14 shrink-0" />
      <div
        className="grid flex-1"
        style={{ gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))` }}
      >
        {days.map((day) => {
          const isToday = dayKey(day) === todayKey;
          return (
            <button
              key={day.getTime()}
              type="button"
              onClick={onOpenDay ? () => onOpenDay(day) : undefined}
              aria-current={isToday ? 'date' : undefined}
              aria-label={`Ver día ${day.toLocaleDateString('es-ES', {
                weekday: 'long',
                day: 'numeric',
                month: 'long',
              })}`}
              className={cn(
                'flex flex-col items-center justify-end gap-0.5 border-r border-line/50 pb-2 last:border-r-0',
                isToday && 'bg-accent/[0.05]',
                onOpenDay ? 'cursor-pointer hover:bg-elevated/60' : 'cursor-default',
              )}
            >
              <span className="text-[10px] font-semibold uppercase tracking-widest text-muted">
                {fmtWeekdayShort(day)}
              </span>
              <span
                className={cn(
                  'flex h-7 w-7 items-center justify-center rounded-full text-sm font-semibold tabular-nums',
                  isToday ? 'bg-accent text-white' : 'text-content',
                )}
              >
                {day.getDate()}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
