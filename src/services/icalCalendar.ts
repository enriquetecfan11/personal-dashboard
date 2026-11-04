import type { CalendarEvent } from '../types';
import { ICAL_FEED_CALENDARS } from '../config/calendars';
import { env } from '../config/env';
import type { DateRange } from './googleCalendar';

/**
 * Calendarios públicos via feed ICS (sin API key).
 *
 * Google Calendar bloquea CORS en sus feeds ICS. La petición se enruta por:
 *   1. `VITE_ICS_CORS_PROXY` (si está configurada): p. ej. un webhook de n8n.
 *   2. `/api/ics/…` (por defecto): el dev server de Vite (y `vite preview`)
 *      hacen de reverse proxy hacia calendar.google.com. En producción con
 *      nginx/Caddy, añade un `proxy_pass /api/ics →
 *      https://calendar.google.com/calendar/ical`.
 */

const GCAL_ICS_PREFIX = 'https://calendar.google.com/calendar/ical/';

// ─── Parser ICS ────────────────────────────────────────────────────────────

interface IcsProp {
  name: string;
  params: Record<string, string>;
  value: string;
}

interface VEvent {
  uid?: string;
  summary?: string;
  description?: string;
  location?: string;
  url?: string;
  status?: string;
  dtstart?: string;
  dtstartParams?: Record<string, string>;
  dtend?: string;
  dtendParams?: Record<string, string>;
}

function unfold(text: string): string {
  return text.replace(/\r?\n[ \t]/g, '');
}

function parseProp(line: string): IcsProp | null {
  const colonIdx = line.indexOf(':');
  if (colonIdx === -1) return null;

  const head = line.slice(0, colonIdx);
  const value = line.slice(colonIdx + 1);
  const parts = head.split(';');
  const name = (parts[0] ?? '').toUpperCase();
  const params: Record<string, string> = {};

  for (let i = 1; i < parts.length; i++) {
    const eq = parts[i].indexOf('=');
    if (eq !== -1) {
      params[(parts[i].slice(0, eq) ?? '').toUpperCase()] = parts[i].slice(eq + 1);
    }
  }

  return { name, params, value };
}

function unescapeIcs(value: string): string {
  return value.replace(/\\n/g, '\n').replace(/\\,/g, ',').replace(/\\;/g, ';').replace(/\\\\/g, '\\');
}

interface ParsedDate {
  date: Date;
  allDay: boolean;
}

function parseIcsDate(value: string, params: Record<string, string>): ParsedDate | null {
  const isDateOnly = params['VALUE'] === 'DATE' || /^\d{8}$/.test(value);

  if (isDateOnly) {
    const y = parseInt(value.slice(0, 4), 10);
    const m = parseInt(value.slice(4, 6), 10) - 1;
    const d = parseInt(value.slice(6, 8), 10);
    if (isNaN(y) || isNaN(m) || isNaN(d)) return null;
    return { date: new Date(y, m, d), allDay: true };
  }

  if (value.length >= 15) {
    const y = parseInt(value.slice(0, 4), 10);
    const mo = parseInt(value.slice(4, 6), 10) - 1;
    const d = parseInt(value.slice(6, 8), 10);
    const h = parseInt(value.slice(9, 11), 10);
    const mi = parseInt(value.slice(11, 13), 10);
    const s = parseInt(value.slice(13, 15), 10);
    if ([y, mo, d, h, mi, s].some(isNaN)) return null;

    const date = value.endsWith('Z')
      ? new Date(Date.UTC(y, mo, d, h, mi, s))
      : new Date(y, mo, d, h, mi, s);
    return { date, allDay: false };
  }

  return null;
}

function parseVEvents(icsText: string): VEvent[] {
  const lines = unfold(icsText).split(/\r?\n/);
  const events: VEvent[] = [];
  let inEvent = false;
  let current: VEvent | null = null;

  for (const line of lines) {
    if (line === 'BEGIN:VEVENT') {
      inEvent = true;
      current = {};
      continue;
    }
    if (line === 'END:VEVENT') {
      inEvent = false;
      if (current) events.push(current);
      current = null;
      continue;
    }
    if (!inEvent || !current) continue;

    const prop = parseProp(line);
    if (!prop) continue;

    switch (prop.name) {
      case 'UID':         current.uid         = prop.value; break;
      case 'SUMMARY':     current.summary     = unescapeIcs(prop.value); break;
      case 'DESCRIPTION': current.description = unescapeIcs(prop.value); break;
      case 'LOCATION':    current.location    = unescapeIcs(prop.value); break;
      case 'URL':         current.url         = prop.value; break;
      case 'STATUS':      current.status      = prop.value.toUpperCase(); break;
      case 'DTSTART':
        current.dtstart       = prop.value;
        current.dtstartParams = prop.params;
        break;
      case 'DTEND':
        current.dtend       = prop.value;
        current.dtendParams = prop.params;
        break;
    }
  }

  return events;
}

function veventToCalendarEvent(
  vevent: VEvent,
  calendarId: string,
  calendarName: string,
): CalendarEvent | null {
  if (!vevent.summary || !vevent.dtstart) return null;
  if (vevent.status === 'CANCELLED') return null;

  const startParsed = parseIcsDate(vevent.dtstart, vevent.dtstartParams ?? {});
  if (!startParsed) return null;

  const endParsed = vevent.dtend
    ? parseIcsDate(vevent.dtend, vevent.dtendParams ?? {})
    : null;

  const allDay = startParsed.allDay;
  const end =
    endParsed?.date ?? new Date(startParsed.date.getTime() + (allDay ? 86_400_000 : 3_600_000));

  return {
    id: vevent.uid ?? `${vevent.summary}-${startParsed.date.getTime()}`,
    title: vevent.summary,
    start: startParsed.date,
    end,
    calendarId,
    calendarName,
    description: vevent.description,
    location: vevent.location,
    htmlLink: vevent.url,
    allDay,
  };
}

// ─── Fetch ──────────────────────────────────────────────────────────────────

/** Resuelve la URL a usar para evitar CORS. */
function resolveProxyUrl(icsUrl: string): string {
  if (env.icsCorsProxy) {
    return `${env.icsCorsProxy}${encodeURIComponent(icsUrl)}`;
  }
  // Ruta local servida por el proxy de Vite (dev + vite preview).
  if (icsUrl.startsWith(GCAL_ICS_PREFIX)) {
    return `/api/ics/${icsUrl.slice(GCAL_ICS_PREFIX.length)}`;
  }
  return icsUrl;
}

async function fetchIcs(icsUrl: string): Promise<string> {
  const url = resolveProxyUrl(icsUrl);
  const res = await fetch(url, { signal: AbortSignal.timeout(20_000) });
  if (!res.ok) throw new Error(`ICS fetch error ${res.status}: ${icsUrl}`);
  return res.text();
}

/** Eventos de los calendarios ICS en el rango indicado. */
export async function fetchICalEvents(range: DateRange): Promise<CalendarEvent[]> {
  if (ICAL_FEED_CALENDARS.length === 0) return [];

  const results = await Promise.allSettled(
    ICAL_FEED_CALENDARS.map(async (calendar) => {
      if (!calendar.icalUrl) return [];

      const icsText = await fetchIcs(calendar.icalUrl);
      const vevents = parseVEvents(icsText);

      return vevents
        .map((v) => veventToCalendarEvent(v, calendar.id, calendar.name))
        .filter((e): e is CalendarEvent => e !== null)
        .filter((e) => e.end > range.start && e.start < range.end);
    }),
  );

  const events: CalendarEvent[] = [];
  const failures: string[] = [];

  for (const result of results) {
    if (result.status === 'fulfilled') events.push(...result.value);
    else failures.push(result.reason instanceof Error ? result.reason.message : String(result.reason));
  }

  if (failures.length === ICAL_FEED_CALENDARS.length) {
    throw new Error(failures[0] ?? 'No se pudo leer ningún calendario ICS');
  }
  if (failures.length > 0) {
    console.warn('[calendar] feeds ICS omitidos:', failures.join(' · '));
  }

  return events;
}
