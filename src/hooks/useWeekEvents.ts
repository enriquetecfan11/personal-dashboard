import { useCallback, useEffect, useRef, useState } from 'react';
import type { CalendarEvent } from '../types';
import { fetchEvents, type DateRange } from '../services/events';

/** Refresco automático de la agenda (ms). */
const REFRESH_MS = 5 * 60_000;

export interface WeekEvents {
  events: CalendarEvent[];
  loading: boolean;
  error: string | null;
  updatedAt: Date | null;
  refresh: () => void;
}

/**
 * Eventos del rango visible.
 *
 * A diferencia de `useRemoteData` (pensado para datos que no cambian de
 * consulta), aquí el rango sí cambia al navegar por semanas. Cada petición
 * lleva un número de secuencia: las respuestas viejas se descartan para que
 * una semana lenta no sobrescriba la que el usuario está mirando.
 */
export function useWeekEvents(range: DateRange): WeekEvents {
  const startMs = range.start.getTime();
  const endMs = range.end.getTime();

  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);

  const requestId = useRef(0);
  /** Rango vigente, para que `refresh` no dependa de objetos recreados. */
  const rangeRef = useRef<DateRange>(range);
  rangeRef.current = range;

  const load = useCallback(() => {
    const id = (requestId.current += 1);
    setLoading(true);

    fetchEvents(rangeRef.current)
      .then((payload) => {
        if (id !== requestId.current) return;
        setEvents(payload.data);
        setError(null);
        setUpdatedAt(new Date());
      })
      .catch((err: unknown) => {
        if (id !== requestId.current) return;
        // Se conservan los eventos previos y se marca el error.
        setError(err instanceof Error ? err.message : String(err));
      })
      .finally(() => {
        if (id === requestId.current) setLoading(false);
      });
  }, []);

  // Carga al entrar y cada vez que cambia la semana visible.
  useEffect(() => {
    load();
    const timer = window.setInterval(load, REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [startMs, endMs, load]);

  return { events, loading, error, updatedAt, refresh: load };
}
