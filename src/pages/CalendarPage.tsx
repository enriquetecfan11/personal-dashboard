import { CalendarDays, CalendarOff, ChevronLeft, ChevronRight } from 'lucide-react';
import { useCallback, useMemo, useState } from 'react';
import type { CalendarEvent, CalendarSource } from '../types';
import { DASHBOARD_CALENDARS } from '../config/calendars';
import { addDays, startOfWeek } from '../lib/format';
import { dayKey, eventsInRange, fmtWeekRange, weekDays } from '../lib/events';
import { useWeekEvents } from '../hooks/useWeekEvents';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { DataMeta } from '../components/ui/DataMeta';
import { EmptyState } from '../components/ui/EmptyState';
import { CalendarPanel } from '../components/calendar/CalendarPanel';
import { EventDetailsModal } from '../components/calendar/EventDetailsModal';
import { TimeGrid } from '../components/calendar/TimeGrid';

const ENABLED_KEY = 'pd.calendar.enabled';

function readEnabledMap(): Record<string, boolean> {
  try {
    const raw = localStorage.getItem(ENABLED_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const result: Record<string, boolean> = {};
    for (const [key, value] of Object.entries(parsed)) {
      if (typeof value === 'boolean') result[key] = value;
    }
    return result;
  } catch {
    return {};
  }
}

function writeEnabledMap(value: Record<string, boolean>): void {
  try {
    localStorage.setItem(ENABLED_KEY, JSON.stringify(value));
  } catch {
    /* sin persistencia disponible */
  }
}

/**
 * Calendario semanal (lunes a domingo) con los tres calendarios superpuestos.
 *
 * Vista nativa (`TimeGrid`) porque las fuentes son mixtas: Maestro llega por
 * el MCP de n8n (calendario privado) y F1/MotoGP por la API pública de Google.
 * Un iframe de Google no puede mezclar ambas.
 */
export function CalendarPage() {
  const [anchor, setAnchor] = useState(() => startOfWeek(new Date()));
  const [enabledMap, setEnabledMap] = useState<Record<string, boolean>>(readEnabledMap);
  const [selected, setSelected] = useState<CalendarEvent | null>(null);

  const days = useMemo(() => weekDays(anchor), [anchor]);
  const rangeStart = days[0];
  const rangeEnd = useMemo(() => addDays(rangeStart, 7), [rangeStart]);

  const { events, loading, error, updatedAt, refresh } = useWeekEvents({
    start: rangeStart,
    end: rangeEnd,
  });

  const sources: CalendarSource[] = useMemo(
    () =>
      DASHBOARD_CALENDARS.map((calendar) => ({
        id: calendar.id,
        name: calendar.name,
        color: calendar.color,
        enabled: enabledMap[calendar.id] ?? true,
      })),
    [enabledMap],
  );

  const activeSources = useMemo(() => sources.filter((source) => source.enabled), [sources]);
  const activeIds = useMemo(() => new Set(activeSources.map((source) => source.id)), [activeSources]);

  /** Todos los eventos de la semana visible, antes de filtrar por visibilidad. */
  const rangeEvents = useMemo(
    () => eventsInRange(events, rangeStart, rangeEnd),
    [events, rangeStart, rangeEnd],
  );

  /** Eventos que pinta la rejilla (solo calendarios activos). */
  const weekEvents = useMemo(
    () => rangeEvents.filter((event) => activeIds.has(event.calendarId)),
    [rangeEvents, activeIds],
  );

  /** Recuento por calendario (aunque esté oculto) y total de los visibles. */
  const { counts, total } = useMemo(() => {
    const byCalendar = new Map<string, number>();
    for (const event of rangeEvents) {
      byCalendar.set(event.calendarId, (byCalendar.get(event.calendarId) ?? 0) + 1);
    }
    return { counts: byCalendar, total: weekEvents.length };
  }, [rangeEvents, weekEvents]);

  const rangeLabel = useMemo(() => fmtWeekRange(days[0]), [days]);
  const todayKey = useMemo(() => dayKey(new Date()), []);

  const shift = useCallback((delta: number) => {
    setAnchor((previous) => addDays(previous, delta * 7));
  }, []);

  const goToday = useCallback(() => setAnchor(startOfWeek(new Date())), []);

  const toggleSource = useCallback((id: string) => {
    setEnabledMap((previous) => {
      const next = { ...previous, [id]: !(previous[id] ?? true) };
      writeEnabledMap(next);
      return next;
    });
  }, []);

  const setAllSources = useCallback((enabled: boolean) => {
    setEnabledMap((previous) => {
      const next = { ...previous };
      for (const calendar of DASHBOARD_CALENDARS) next[calendar.id] = enabled;
      writeEnabledMap(next);
      return next;
    });
  }, []);

  const closeModal = useCallback(() => setSelected(null), []);

  const selectedSource = selected
    ? sources.find((source) => source.id === selected.calendarId)
    : undefined;

  return (
    <div className="page page-calendar scroll-slim flex h-full min-h-0 flex-col gap-4 p-6">
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold tracking-tight">Calendario</h1>
          <p className="mt-0.5 truncate text-xs text-muted">{rangeLabel}</p>
        </div>

        <div className="flex items-center gap-3">
          <DataMeta updatedAt={updatedAt} loading={loading} error={error} onRefresh={refresh} />
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              className="px-2"
              onClick={() => shift(-1)}
              aria-label="Semana anterior"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button variant="secondary" onClick={goToday}>
              <CalendarDays className="h-3.5 w-3.5" />
              Hoy
            </Button>
            <Button
              variant="ghost"
              className="px-2"
              onClick={() => shift(1)}
              aria-label="Semana siguiente"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </header>

      {error && (
        <div
          role="status"
          className="shrink-0 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11px] leading-relaxed text-amber-700 dark:text-amber-300"
        >
          No se pudo actualizar la agenda. Se muestran los últimos datos disponibles.
          <span className="ml-1 text-amber-700/70 dark:text-amber-300/70">({error})</span>
        </div>
      )}

      <div className="calendar-body flex min-h-0 flex-1 gap-4">
        <section className="calendar-grid scroll-slim flex min-h-0 min-w-0 flex-1 flex-col">
          {activeSources.length === 0 ? (
            <Card className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 p-6">
              <EmptyState
                icon={CalendarOff}
                title="Todos los calendarios están ocultos"
                subtitle="Marca al menos uno en el panel para ver la semana."
              />
              <Button variant="secondary" onClick={() => setAllSources(true)}>
                Mostrar todos
              </Button>
            </Card>
          ) : (
            <TimeGrid
              days={days}
              events={weekEvents}
              sources={activeSources}
              todayKey={todayKey}
              loading={loading}
              onSelect={setSelected}
              emptyLabel="Sin eventos esta semana"
            />
          )}
        </section>

        <CalendarPanel
          sources={sources}
          counts={counts}
          total={total}
          loading={loading}
          onToggle={toggleSource}
          onSetAll={setAllSources}
        />
      </div>

      {selected && (
        <EventDetailsModal event={selected} source={selectedSource} onClose={closeModal} />
      )}
    </div>
  );
}
