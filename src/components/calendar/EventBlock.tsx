import { memo } from 'react';
import type { CalendarEvent } from '../../types';
import type { PositionedEvent } from '../../lib/events';
import { fmtEventRange } from '../../lib/events';
import { fmtTime } from '../../lib/format';
import { cn } from '../../lib/cn';

interface EventBlockProps {
  segment: PositionedEvent;
  color: string;
  calendarName?: string;
  /** Altura de una hora en px. */
  hourHeight: number;
  /** Minutos de la primera hora visible. */
  dayStartMin: number;
  onSelect: (event: CalendarEvent) => void;
}

function EventBlockBase({
  segment,
  color,
  calendarName,
  hourHeight,
  dayStartMin,
  onSelect,
}: EventBlockProps) {
  const startMin = segment.start.getHours() * 60 + segment.start.getMinutes();
  const endMin = segment.end.getHours() * 60 + segment.end.getMinutes();
  const top = ((startMin - dayStartMin) / 60) * hourHeight;
  const height = Math.max(((endMin - startMin) / 60) * hourHeight - 2, 13);

  const cols = Math.max(1, segment.cols);
  const widthPct = 100 / cols;
  const leftPct = (segment.col * 100) / cols;

  const compact = height < 30;
  const showMeta = !compact && cols <= 2;
  const showLocation = !compact && height >= 62 && cols <= 2;

  const timeRange = `${fmtTime(segment.start)}–${fmtTime(segment.end)}`;
  const borderLeftColor = color;
  const backgroundColor = segment.event.free ? `${color}0f` : `${color}1f`;

  return (
    <button
      type="button"
      onClick={() => onSelect(segment.event)}
      title={`${segment.event.title} · ${fmtEventRange(segment.event)}${
        calendarName ? ` · ${calendarName}` : ''
      }`}
      aria-label={`${segment.event.title}, ${timeRange}${calendarName ? `, ${calendarName}` : ''}`}
      className={cn(
        'absolute z-10 block overflow-hidden rounded-md border-l-[3px] text-left text-content shadow-sm transition-[filter,opacity] duration-150 hover:brightness-105 focus-visible:z-30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/70',
        compact ? 'px-1 py-0.5' : 'px-1.5 py-1',
      )}
      style={{
        top,
        height,
        left: `calc(${leftPct}% + 2px)`,
        width: `calc(${widthPct}% - 4px)`,
        borderLeftColor,
        backgroundColor,
        borderTopLeftRadius: segment.continuesBefore ? 0 : 6,
        borderBottomLeftRadius: segment.continuesBefore ? 0 : 6,
        borderTopRightRadius: segment.continuesAfter ? 0 : 6,
        borderBottomRightRadius: segment.continuesAfter ? 0 : 6,
      }}
    >
      {showMeta && (
        <p
          className="truncate text-[9px] font-semibold leading-3 tabular-nums opacity-90"
          style={{ color: `color-mix(in srgb, ${color} 72%, var(--color-content))` }}
        >
          {segment.continuesBefore ? '↳ ' : ''}
          {timeRange}
          {segment.continuesAfter ? ' →' : ''}
          {calendarName ? <span className="font-medium opacity-80"> · {calendarName}</span> : null}
        </p>
      )}
      <p
        className={cn(
          'truncate font-medium leading-tight',
          compact ? 'text-[9.5px]' : 'text-[10.5px]',
        )}
      >
        {segment.event.title}
      </p>
      {showLocation && segment.event.location && (
        <p className="mt-0.5 truncate text-[9px] leading-3 text-muted">{segment.event.location}</p>
      )}
    </button>
  );
}

export const EventBlock = memo(EventBlockBase);
