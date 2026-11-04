import { Loader2 } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { CalendarEvent, CalendarSource } from '../../types';
import {
  buildDayBuckets,
  dayKey,
  minutesOfDay,
} from '../../lib/events';
import { cn } from '../../lib/cn';
import { useClock } from '../../hooks/useClock';
import { EventBlock } from './EventBlock';
import { TimeGutter, DayHeaderRow } from './TimeGutter';
import { AllDayRow } from './AllDayRow';

interface TimeGridProps {
  days: Date[];
  events: CalendarEvent[];
  sources: CalendarSource[];
  todayKey: string;
  loading?: boolean;
  onSelect: (event: CalendarEvent) => void;
  onOpenDay?: (day: Date) => void;
  /** Texto del aviso cuando no hay eventos que pintar. */
  emptyLabel?: string;
}

const HOURS = Array.from({ length: 24 }, (_, hour) => hour);

/** Vista semanal/diaria estilo Google Calendar. */
export function TimeGrid({
  days,
  events,
  sources,
  todayKey,
  loading = false,
  onSelect,
  onOpenDay,
  emptyLabel = 'Sin eventos en este periodo',
}: TimeGridProps) {
  const now = useClock(30_000);
  const nowMin = minutesOfDay(now);
  const todayIndex = days.findIndex((day) => dayKey(day) === todayKey);
  const showNow = todayIndex >= 0;

  const buckets = useMemo(() => buildDayBuckets(events, days), [events, days]);
  const colorMap = useMemo(
    () => new Map(sources.map((source) => [source.id, source.color])),
    [sources],
  );
  const nameMap = useMemo(
    () => new Map(sources.map((source) => [source.id, source.name])),
    [sources],
  );

  const scrollRef = useRef<HTMLDivElement>(null);
  const [viewportH, setViewportH] = useState(0);
  /** Mientras el usuario no toque el scroll, la vista se recentra al cambiar el alto. */
  const autoScroll = useRef(true);
  const programmaticScroll = useRef(false);
  const nowMinRef = useRef(nowMin);
  nowMinRef.current = nowMin;

  useEffect(() => {
    const node = scrollRef.current;
    if (!node) return;
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry) setViewportH(entry.contentRect.height);
    });
    observer.observe(node);
    setViewportH(node.clientHeight);
    return () => observer.disconnect();
  }, []);

  // Ajusta el día completo a la altura disponible; si no cabe, permite scroll.
  // El mínimo de 34 px/h mantiene legibles la hora y el calendario en cada
  // evento de una hora (por debajo, la vista pasa a hacer scroll).
  const hourHeight = viewportH > 0 ? Math.min(64, Math.max(34, Math.floor(viewportH / 24))) : 34;
  const contentHeight = hourHeight * 24;

  useEffect(() => {
    const node = scrollRef.current;
    if (!node || viewportH === 0 || contentHeight <= viewportH || !autoScroll.current) {
      return;
    }
    const focusMin = showNow ? nowMinRef.current : 8 * 60;
    const target = Math.max(
      0,
      Math.min(contentHeight - viewportH, (focusMin / 60) * hourHeight - viewportH / 2 + hourHeight),
    );
    if (Math.abs(node.scrollTop - target) < 4) return;
    programmaticScroll.current = true;
    node.scrollTop = target;
    // La fila de «todo el día» aparece al cargar y cambia el alto: sin esto,
    // el primer desplazamiento quedaría desalineado.
    const timer = setTimeout(() => {
      programmaticScroll.current = false;
    }, 250);
    return () => clearTimeout(timer);
  }, [viewportH, contentHeight, hourHeight, showNow]);

  const handleScroll = () => {
    if (programmaticScroll.current) {
      programmaticScroll.current = false;
      return;
    }
    autoScroll.current = false;
  };

  const nowTop = (nowMin / 60) * hourHeight;
  const nowLabel = now.toLocaleTimeString('es-ES', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

  const lines = useMemo(() => {
    const out: Array<{ top: number; half: boolean }> = [];
    for (let hour = 0; hour <= 24; hour += 1) {
      out.push({ top: hour * hourHeight, half: false });
      if (hour < 24 && hourHeight >= 34) {
        out.push({ top: (hour + 0.5) * hourHeight, half: true });
      }
    }
    return out;
  }, [hourHeight]);

  return (
    <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-line bg-card">
      <DayHeaderRow
        days={days}
        todayKey={todayKey}
        onOpenDay={days.length > 1 ? onOpenDay : undefined}
      />

      <AllDayRow
        days={days}
        buckets={buckets}
        sources={sources}
        maxLanes={days.length === 1 ? 6 : 2}
        onSelect={onSelect}
        onOpenDay={onOpenDay}
      />

      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="scroll-slim relative min-h-0 flex-1 overflow-y-auto overflow-x-hidden"
      >
        <div className="relative flex" style={{ height: contentHeight }}>
          <TimeGutter
            hours={HOURS}
            hourHeight={hourHeight}
            nowTop={showNow ? nowTop : undefined}
            nowLabel={showNow ? nowLabel : undefined}
          />

          <div className="relative min-w-0 flex-1">
            {/* Líneas horarias y medias horas */}
            <div className="pointer-events-none absolute inset-0 z-0">
              {lines.map((line) => (
                <div
                  key={`${line.top}-${line.half ? 'half' : 'hour'}`}
                  className={cn(
                    'absolute inset-x-0 border-t',
                    line.half ? 'border-line/25' : 'border-line/60',
                  )}
                  style={{ top: line.top }}
                />
              ))}
            </div>

            <div
              className="grid h-full"
              style={{ gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))` }}
            >
              {days.map((day) => {
                const bucket = buckets.get(dayKey(day));
                const isToday = dayKey(day) === todayKey;
                return (
                  <div
                    key={day.getTime()}
                    className={cn(
                      'relative h-full border-r border-line/60 last:border-r-0',
                      isToday && 'bg-accent/[0.035]',
                    )}
                  >
                    {bucket?.timed.map((segment) => (
                      <EventBlock
                        key={`${segment.event.id}-${segment.start.getTime()}`}
                        segment={segment}
                        color={colorMap.get(segment.event.calendarId) ?? '#64748b'}
                        calendarName={nameMap.get(segment.event.calendarId)}
                        hourHeight={hourHeight}
                        dayStartMin={0}
                        onSelect={onSelect}
                      />
                    ))}
                  </div>
                );
              })}
            </div>

            {showNow && (
              <div
                className="pointer-events-none absolute inset-x-0 z-20"
                style={{ top: nowTop }}
              >
                <div className="border-t-2 border-red-500/90" />
                <span
                  className="absolute -top-[5px] h-2 w-2 -translate-x-1/2 rounded-full border border-card bg-red-500 shadow-sm"
                  style={{ left: `${(todayIndex / days.length) * 100}%` }}
                />
              </div>
            )}
          </div>
        </div>
      </div>

      {!loading && events.length === 0 && (
        <div className="pointer-events-none absolute inset-x-0 bottom-10 z-20 flex justify-center">
          <span className="rounded-full border border-line bg-card/90 px-3 py-1 text-[11px] text-muted shadow-sm">
            {emptyLabel}
          </span>
        </div>
      )}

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
