import type { CalendarEvent } from '../types';
import { env } from '../config/env';
import { CALENDAR_TIMEZONE, GOOGLE_FEED_CALENDARS } from '../config/calendars';
import { normalizeEvents } from './calendarNormalize';

/**
 * Eventos de los calendarios públicos vía Google Calendar API v3.
 *
 * Se consulta directamente desde el navegador con una **API key** (la API
 * responde con CORS). Las claves de API solo dan acceso a calendarios
 * públicos; si alguno no lo está, Google responde 401/403 y ese calendario
 * se omite sin tumbar el resto.
 *
 * `singleEvents=true` expande las recurrencias y `orderBy=startTime` permite
 * pintar la agenda directamente; el normalizador tolerante se encarga del
 * resto del mapeo (`services/calendarNormalize.ts`).
 */

const API_BASE = 'https://www.googleapis.com/calendar/v3';
const PAGE_SIZE = 2500;
const MAX_PAGES = 5;

export interface DateRange {
  start: Date;
  end: Date;
}

interface EventsPage {
  items?: unknown[];
  nextPageToken?: string;
}

interface GoogleErrorBody {
  error?: { message?: string };
}

/** Lista los eventos de un calendario, siguiendo la paginación. */
async function listEvents(
  calendarId: string,
  apiKey: string,
  timeMin: string,
  timeMax: string,
): Promise<unknown[]> {
  const events: unknown[] = [];
  let pageToken: string | undefined;

  for (let page = 0; page < MAX_PAGES; page += 1) {
    const params = new URLSearchParams({
      key: apiKey,
      timeMin,
      timeMax,
      timeZone: CALENDAR_TIMEZONE,
      singleEvents: 'true',
      orderBy: 'startTime',
      maxResults: String(PAGE_SIZE),
      showDeleted: 'false',
    });
    if (pageToken) params.set('pageToken', pageToken);

    const res = await fetch(
      `${API_BASE}/calendars/${encodeURIComponent(calendarId)}/events?${params.toString()}`,
      { signal: AbortSignal.timeout(20_000) },
    );

    if (!res.ok) {
      let detail = '';
      try {
        const body = (await res.json()) as GoogleErrorBody;
        detail = body.error?.message ?? '';
      } catch {
        /* respuesta sin JSON */
      }
      throw new Error(`Google Calendar ${res.status}${detail ? `: ${detail}` : ''}`);
    }

    const body = (await res.json()) as EventsPage;
    if (Array.isArray(body.items)) events.push(...body.items);
    pageToken = body.nextPageToken;
    if (!pageToken) break;
  }

  return events;
}

/** Eventos de los calendarios públicos en el rango indicado. */
export async function fetchGoogleCalendarEvents(range: DateRange): Promise<CalendarEvent[]> {
  const apiKey = env.googleCalendarApiKey;
  // Sin clave no hay calendarios públicos que leer (Maestro va por MCP).
  if (!apiKey || GOOGLE_FEED_CALENDARS.length === 0) return [];

  const timeMin = range.start.toISOString();
  const timeMax = range.end.toISOString();

  const results = await Promise.allSettled(
    GOOGLE_FEED_CALENDARS.map(async (calendar) => {
      const items = await listEvents(calendar.id, apiKey, timeMin, timeMax);
      // El payload de Google no incluye el calendario de origen: se inyecta
      // antes de normalizar para conservar id y nombre en la UI.
      return items.map((item) =>
        item && typeof item === 'object'
          ? { ...(item as Record<string, unknown>), calendarId: calendar.id, calendarName: calendar.name }
          : item,
      );
    }),
  );

  const raw: unknown[] = [];
  const failures: string[] = [];

  for (const result of results) {
    if (result.status === 'fulfilled') raw.push(...result.value);
    else failures.push(result.reason instanceof Error ? result.reason.message : String(result.reason));
  }

  // Solo es un error si fallan todos los calendarios públicos.
  if (failures.length === GOOGLE_FEED_CALENDARS.length) {
    throw new Error(failures[0] ?? 'No se pudo leer Google Calendar');
  }
  if (failures.length > 0) {
    console.warn('[calendar] calendarios públicos omitidos:', failures.join(' · '));
  }

  return normalizeEvents(raw);
}
