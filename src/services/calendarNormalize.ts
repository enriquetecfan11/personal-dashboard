import type { CalendarEvent } from '../types';

/**
 * Normalización tolerante de eventos.
 *
 * Acepta el formato de Google Calendar API v3 (`summary` + `start.dateTime`),
 * el de un webhook genérico (`title` + `start`) y respuestas agrupadas por
 * calendario. Se mantiene aislada del transporte para poder reutilizarla con
 * cualquier fuente.
 */

type UnknownRecord = Record<string, unknown>;

function isRecord(value: unknown): value is UnknownRecord {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function firstString(...values: unknown[]): string | undefined {
  for (const value of values) {
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return undefined;
}

/** Detecta un objeto-Evento suelto: título/summary + start parseable. */
function looksLikeEvent(obj: UnknownRecord): boolean {
  const title = obj.title ?? obj.summary ?? obj.name;
  const start = obj.start ?? obj.dateStart ?? obj.start_time;
  return !!title && !!start;
}

interface ParsedDate {
  date: Date;
  allDay: boolean;
}

/** Parsea fechas ISO, epoch y el formato Google `{ dateTime }` / `{ date }`. */
function parseDateValue(value: unknown): ParsedDate | null {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : { date: value, allDay: false };
  }

  if (typeof value === 'number') {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : { date, allDay: false };
  }

  if (typeof value === 'string') {
    const trimmed = value.trim();
    const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(trimmed);
    if (dateOnly) {
      const [year, month, day] = trimmed.split('-').map(Number);
      return { date: new Date(year, month - 1, day), allDay: true };
    }
    const date = new Date(trimmed);
    return Number.isNaN(date.getTime()) ? null : { date, allDay: false };
  }

  if (isRecord(value)) {
    const dateTime = firstString(value.dateTime);
    if (dateTime) {
      const date = new Date(dateTime);
      return Number.isNaN(date.getTime()) ? null : { date, allDay: false };
    }
    const dateOnly = firstString(value.date);
    if (dateOnly) {
      const parsed = parseDateValue(dateOnly);
      return parsed ? { ...parsed, allDay: true } : null;
    }
  }

  return null;
}

function nameFromCalendarId(id: string): string {
  const local = id.split('@')[0]?.trim();
  if (!local) return 'Calendario';
  if (local.length <= 22) return local;
  return `${local.slice(0, 10)}…${local.slice(-6)}`;
}

function normalizeEvent(item: unknown): CalendarEvent | null {
  if (!isRecord(item)) return null;

  const status = firstString(item.status);
  if (status === 'cancelled') return null;

  const title = firstString(item.title, item.summary, item.name);
  const start = parseDateValue(item.start ?? item.dateStart ?? item.start_time);
  if (!title || !start) return null;

  const endParsed = parseDateValue(item.end ?? item.dateEnd ?? item.end_time);
  const allDay = start.allDay || !!endParsed?.allDay;
  const end = endParsed?.date ?? new Date(start.date.getTime() + (allDay ? 86_400_000 : 3_600_000));
  const normalizedEnd =
    end.getTime() > start.date.getTime()
      ? end
      : new Date(start.date.getTime() + (allDay ? 86_400_000 : 1_800_000));

  const calendarObj = isRecord(item.calendar) ? item.calendar : null;
  const organizer = isRecord(item.organizer) ? item.organizer : null;
  const creator = isRecord(item.creator) ? item.creator : null;

  const calendarId =
    firstString(
      item.calendarId,
      item.calendar_id,
      calendarObj?.id,
      organizer?.email,
      creator?.email,
    ) ?? 'primary';

  const calendarName =
    firstString(
      item.calendarName,
      item.calendar_name,
      calendarObj?.name,
      calendarObj?.summary,
      organizer?.displayName,
      organizer?.name,
    ) ?? nameFromCalendarId(calendarId);

  const conference = isRecord(item.conferenceData) ? item.conferenceData : null;
  const entryPoints = Array.isArray(conference?.entryPoints) ? conference.entryPoints : [];
  const videoEntry = entryPoints.find(
    (entry) => isRecord(entry) && entry.entryPointType === 'video',
  ) as UnknownRecord | undefined;
  const location = firstString(item.location);
  const meetingUrl =
    firstString(item.hangoutLink, videoEntry?.uri) ??
    (location && /^https?:\/\//i.test(location) ? location : undefined);

  const startTime = start.date.getTime();
  const id = firstString(item.id, item.uid, item.eventId) ?? `${title}-${startTime}`;

  return {
    id,
    title,
    start: start.date,
    end: normalizedEnd,
    calendarId,
    calendarName,
    location,
    description: firstString(item.description),
    htmlLink: firstString(item.htmlLink, item.html_link),
    meetingUrl,
    allDay,
    free: item.transparency === 'transparent',
  };
}

/** Expande respuestas agrupadas por calendario, si la fuente las devuelve. */
function flattenResponse(raw: unknown): unknown[] {
  if (Array.isArray(raw)) return raw;
  if (!isRecord(raw)) return [];

  if (Array.isArray(raw.calendars)) {
    const grouped: unknown[] = [];
    for (const group of raw.calendars) {
      if (!isRecord(group) || !Array.isArray(group.events)) continue;
      const base = {
        calendarId: firstString(group.id, group.calendarId),
        calendarName: firstString(group.name, group.summary, group.displayName),
      };
      for (const event of group.events) {
        grouped.push(isRecord(event) ? { ...base, ...event } : event);
      }
    }
    if (grouped.length) return grouped;
  }

  for (const key of ['events', 'data', 'items', 'result', 'value']) {
    if (Array.isArray(raw[key])) return raw[key] as unknown[];
  }

  // Objeto-Evento individual (p. ej. una respuesta con un solo item).
  if (looksLikeEvent(raw)) return [raw];
  return [];
}

export function normalizeEvents(raw: unknown): CalendarEvent[] {
  const list = flattenResponse(raw);
  const seen = new Set<string>();
  const events: CalendarEvent[] = [];

  for (const item of list) {
    const event = normalizeEvent(item);
    if (!event) continue;
    // La misma instancia puede llegar repetida en consultas solapadas.
    const key = `${event.calendarId}::${event.id}::${event.start.getTime()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    events.push(event);
  }

  return events.sort((a, b) => a.start.getTime() - b.start.getTime());
}
