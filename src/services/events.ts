import type { CalendarEvent, RemotePayload } from '../types';
import { env } from '../config/env';
import { MAESTRO_CALENDAR_ID, MAESTRO_CALENDAR_NAME } from '../config/calendars';
import { mcpToolCall } from './mcpClient';
import { normalizeEvents } from './calendarNormalize';
import { type DateRange } from './googleCalendar';
import { fetchICalEvents } from './icalCalendar';

export type { DateRange };

/**
 * Agenda unificada del dashboard.
 *
 * Dos fuentes conviven porque no todas tienen el mismo acceso:
 *  - **Maestro** es privado: lo sirve el MCP de n8n (SSE), que consulta con la
 *    sesión de Google del workflow.
 *  - **F1 / MotoGP** son públicos: se leen con la API key de Google Calendar.
 *
 * Se piden en paralelo con `Promise.allSettled`: si una fuente falla, la otra
 * sigue pintando. Solo se lanza error cuando fallan las dos.
 */

/** Ventana por defecto cuando el consumidor no indica rango (Home). */
const HORIZON_DAYS = 14;

/** Rango por defecto: desde hoy a las 00:00 hasta dentro de 14 días. */
export function defaultRange(): DateRange {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(end.getDate() + HORIZON_DAYS);
  return { start, end };
}

/** Eventos de Maestro vía MCP de n8n (transporte SSE). */
async function fetchMaestroEvents(): Promise<CalendarEvent[]> {
  if (!env.n8nMcpUrl) return [];

  const raw = await mcpToolCall({
    url: env.n8nMcpUrl,
    token: env.n8nMcpToken || undefined,
    tool: env.n8nCalendarTool,
    args: { Limit: env.n8nCalendarLimit },
    transport: 'sse',
  });

  // El MCP puede devolver el nombre de calendario que quiera (o ninguno): se
  // fuerza el id/nombre configurados para que toggles, colores y recuentos
  // casen con la entrada de `DASHBOARD_CALENDARS`.
  return normalizeEvents(raw).map((event) => ({
    ...event,
    calendarId: MAESTRO_CALENDAR_ID,
    calendarName: MAESTRO_CALENDAR_NAME,
  }));
}

/** Deduplica por calendario + id + inicio, conservando el orden temporal. */
function dedupe(events: CalendarEvent[]): CalendarEvent[] {
  const seen = new Set<string>();
  const result: CalendarEvent[] = [];

  for (const event of events) {
    const key = `${event.calendarId}::${event.id}::${event.start.getTime()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(event);
  }

  return result.sort((a, b) => a.start.getTime() - b.start.getTime());
}

function messageOf(reason: unknown): string {
  return reason instanceof Error ? reason.message : String(reason);
}

/**
 * Eventos del rango indicado, mezclando MCP (Maestro) y Google (F1/MotoGP).
 * Si no se indica rango se usa la ventana de Home (hoy → +14 días).
 */
export async function fetchEvents(range: DateRange = defaultRange()): Promise<RemotePayload<CalendarEvent[]>> {
  const [maestro, ical] = await Promise.allSettled([
    fetchMaestroEvents(),
    fetchICalEvents(range),
  ]);

  const failures: string[] = [];
  const events: CalendarEvent[] = [];

  if (maestro.status === 'fulfilled') events.push(...maestro.value);
  else failures.push(messageOf(maestro.reason));

  if (ical.status === 'fulfilled') events.push(...ical.value);
  else failures.push(messageOf(ical.reason));

  // Solo es un error de la integración si no queda ninguna fuente viva.
  if (maestro.status === 'rejected' && ical.status === 'rejected') {
    throw new Error(failures[0] ?? 'No se pudo leer ningún calendario');
  }
  if (failures.length > 0) {
    console.warn('[calendar] fuente omitida:', failures.join(' · '));
  }

  return { data: dedupe(events) };
}
