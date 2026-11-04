import type { CalendarEvent, CalendarSource } from '../types';
import { configuredCalendarColor } from '../config/calendars';
import { addDays, isSameDay, minutesOfDay, startOfDay, startOfWeek } from './format';

/* ------------------------------------------------------------------ */
/* Colores y fuentes                                                   */
/* ------------------------------------------------------------------ */

/** Paleta estable para calendarios (funciona en tema claro y oscuro). */
export const CALENDAR_COLORS = [
  '#4285f4',
  '#0f9d58',
  '#f4b400',
  '#a142f4',
  '#db4437',
  '#00acc1',
  '#ff7043',
  '#7986cb',
] as const;

/** Color determinista a partir del id, para que no cambie entre cargas. */
export function colorForCalendar(id: string): string {
  const configured = configuredCalendarColor(id);
  if (configured) return configured;

  let hash = 0;
  for (let i = 0; i < id.length; i += 1) {
    hash = (hash * 31 + id.charCodeAt(i)) | 0;
  }
  return CALENDAR_COLORS[Math.abs(hash) % CALENDAR_COLORS.length];
}

/** Color asociado a un calendario según su fuente o la configuración global. */
export function calendarColor(sources: CalendarSource[], id: string): string {
  return sources.find((s) => s.id === id)?.color ?? configuredCalendarColor(id) ?? '#64748b';
}

/** Construye las fuentes a partir de los eventos reales. */
export function buildCalendarSources(
  events: CalendarEvent[],
  enabled: Record<string, boolean> = {},
): CalendarSource[] {
  const map = new Map<string, CalendarSource>();
  for (const event of events) {
    const current = map.get(event.calendarId);
    if (current) {
      if (!current.name && event.calendarName) current.name = event.calendarName;
      continue;
    }
    map.set(event.calendarId, {
      id: event.calendarId,
      name: event.calendarName || event.calendarId,
      color: colorForCalendar(event.calendarId),
      enabled: enabled[event.calendarId] ?? true,
    });
  }
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name, 'es'));
}

/* ------------------------------------------------------------------ */
/* Consultas sobre eventos                                             */
/* ------------------------------------------------------------------ */

/** Eventos de un día concreto, ordenados por hora de inicio. */
export function eventsOnDay(events: CalendarEvent[], day: Date): CalendarEvent[] {
  return events
    .filter((e) => isSameDay(e.start, day))
    .sort((a, b) => a.start.getTime() - b.start.getTime());
}

export function isOngoing(ev: CalendarEvent, now: Date): boolean {
  return ev.start.getTime() <= now.getTime() && now.getTime() < ev.end.getTime();
}

/**
 * Próximo evento relevante para "próxima reunión":
 * prioriza el evento en curso; si no hay, el más cercano que empieza después.
 */
export function nextRelevantEvent(
  events: CalendarEvent[],
  now: Date,
): { event: CalendarEvent; ongoing: boolean } | null {
  const upcoming = events
    .filter((e) => e.start.getTime() > now.getTime())
    .sort((a, b) => a.start.getTime() - b.start.getTime());
  const ongoing = events.find((e) => isOngoing(e, now));
  if (ongoing) return { event: ongoing, ongoing: true };
  return upcoming[0] ? { event: upcoming[0], ongoing: false } : null;
}

export function eventOverlapsRange(event: CalendarEvent, start: Date, end: Date): boolean {
  return event.start.getTime() < end.getTime() && event.end.getTime() > start.getTime();
}

export function eventsInRange(events: CalendarEvent[], start: Date, end: Date): CalendarEvent[] {
  return events.filter((event) => eventOverlapsRange(event, start, end));
}

/* ------------------------------------------------------------------ */
/* Segmentos por día (eventos que cruzan medianoche)                   */
/* ------------------------------------------------------------------ */

export interface EventSegment {
  event: CalendarEvent;
  start: Date;
  end: Date;
  allDay: boolean;
  continuesBefore: boolean;
  continuesAfter: boolean;
}

export interface PositionedEvent extends EventSegment {
  col: number;
  cols: number;
}

/** Recorta un evento al día indicado; `null` si no lo toca. */
export function segmentForDay(event: CalendarEvent, day: Date): EventSegment | null {
  const dayStart = startOfDay(day);
  const dayEnd = addDays(dayStart, 1);
  if (event.end.getTime() <= dayStart.getTime() || event.start.getTime() >= dayEnd.getTime()) {
    return null;
  }
  const start = new Date(Math.max(event.start.getTime(), dayStart.getTime()));
  const end = new Date(Math.min(event.end.getTime(), dayEnd.getTime()));
  if (end.getTime() <= start.getTime()) return null;
  return {
    event,
    start,
    end,
    allDay: !!event.allDay,
    continuesBefore: event.start.getTime() < dayStart.getTime(),
    continuesAfter: event.end.getTime() > dayEnd.getTime(),
  };
}

/* ----- Layout de eventos solapados (algoritmo de columnas estilo Google) ----- */

export function layoutSegments(segments: EventSegment[]): PositionedEvent[] {
  const sorted = [...segments]
    .filter((segment) => !segment.allDay)
    .sort((a, b) => a.start.getTime() - b.start.getTime() || b.end.getTime() - a.end.getTime());

  const result: PositionedEvent[] = [];
  let groupEnd = 0;
  let group: PositionedEvent[] = [];
  let columns: number[] = [];

  const flush = () => {
    if (!group.length) return;
    const cols = columns.length;
    for (const positioned of group) positioned.cols = cols;
    result.push(...group);
    group = [];
    columns = [];
    groupEnd = 0;
  };

  for (const segment of sorted) {
    const start = segment.start.getTime();
    const end = segment.end.getTime();
    if (group.length && start >= groupEnd) flush();

    let col = columns.findIndex((columnEnd) => columnEnd <= start);
    if (col === -1) {
      col = columns.length;
      columns.push(end);
    } else {
      columns[col] = end;
    }

    group.push({ ...segment, col, cols: 1 });
    groupEnd = Math.max(groupEnd, end);
  }
  flush();
  return result;
}

export interface DayBucket {
  timed: PositionedEvent[];
  allDay: CalendarEvent[];
}

/** Índice día → eventos, con el layout de solapamientos ya calculado. */
export function buildDayBuckets(
  events: CalendarEvent[],
  days: Date[],
): Map<string, DayBucket> {
  const raw = new Map<string, { segments: EventSegment[]; allDay: CalendarEvent[] }>();
  for (const day of days) raw.set(dayKey(day), { segments: [], allDay: [] });

  for (const event of events) {
    for (const day of days) {
      const segment = segmentForDay(event, day);
      if (!segment) continue;
      const bucket = raw.get(dayKey(day));
      if (!bucket) continue;
      if (event.allDay) bucket.allDay.push(event);
      else bucket.segments.push(segment);
    }
  }

  const buckets = new Map<string, DayBucket>();
  for (const [key, bucket] of raw) {
    buckets.set(key, {
      timed: layoutSegments(bucket.segments),
      allDay: bucket.allDay.sort(
        (a, b) => a.start.getTime() - b.start.getTime() || a.title.localeCompare(b.title, 'es'),
      ),
    });
  }
  return buckets;
}

/** Índice día → eventos para la vista mensual (sin layout de columnas). */
export function buildEventsByDay(
  events: CalendarEvent[],
  days: Date[],
): Map<string, CalendarEvent[]> {
  const map = new Map<string, CalendarEvent[]>();
  for (const day of days) map.set(dayKey(day), []);

  for (const event of events) {
    for (const day of days) {
      if (!segmentForDay(event, day)) continue;
      map.get(dayKey(day))?.push(event);
    }
  }

  for (const list of map.values()) {
    list.sort((a, b) => {
      if (!!a.allDay !== !!b.allDay) return a.allDay ? -1 : 1;
      return a.start.getTime() - b.start.getTime();
    });
  }
  return map;
}

/* ------------------------------------------------------------------ */
/* Fechas y etiquetas                                                  */
/* ------------------------------------------------------------------ */

const MONTH_SHORT = new Intl.DateTimeFormat('es-ES', { month: 'short' });
const MONTH_LONG = new Intl.DateTimeFormat('es-ES', { month: 'long' });
const WEEKDAY_SHORT = new Intl.DateTimeFormat('es-ES', { weekday: 'short' });

export function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export function pad2(n: number): string {
  return n.toString().padStart(2, '0');
}

/** Clave local estable de un día: `YYYY-MM-DD`. */
export function dayKey(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function startOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

/** Primer día del mes siguiente (límite exclusivo). */
export function endOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth() + 1, 1);
}

export function addMonths(date: Date, amount: number): Date {
  const day = date.getDate();
  const first = new Date(date.getFullYear(), date.getMonth() + amount, 1);
  const lastDay = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  first.setDate(Math.min(day, lastDay));
  return first;
}

export function isSameMonth(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth();
}

export function weekDays(anchor: Date): Date[] {
  const start = startOfWeek(anchor);
  return Array.from({ length: 7 }, (_, index) => addDays(start, index));
}

/** Matriz de 6×7 días que cubre el mes, empezando en lunes. */
export function monthMatrix(anchor: Date): Date[] {
  const start = startOfWeek(startOfMonth(anchor));
  return Array.from({ length: 42 }, (_, index) => addDays(start, index));
}

export function fmtWeekdayShort(date: Date): string {
  return WEEKDAY_SHORT.format(date).replace('.', '');
}

export function fmtShortDate(date: Date): string {
  return `${date.getDate()} ${MONTH_SHORT.format(date).replace('.', '')}`;
}

export function fmtWeekRange(start: Date): string {
  const end = addDays(start, 6);
  if (start.getFullYear() !== end.getFullYear()) {
    return `${fmtShortDate(start)} ${start.getFullYear()} – ${fmtShortDate(end)} ${end.getFullYear()}`;
  }
  if (start.getMonth() === end.getMonth()) {
    return `${start.getDate()} – ${end.getDate()} de ${MONTH_LONG.format(start)} de ${start.getFullYear()}`;
  }
  return `${start.getDate()} ${MONTH_SHORT.format(start).replace('.', '')} – ${end.getDate()} ${MONTH_SHORT.format(end).replace('.', '')} ${end.getFullYear()}`;
}

export function fmtMonthLabel(date: Date): string {
  return capitalize(MONTH_LONG.format(date) + ' de ' + date.getFullYear());
}

export function fmtLongDay(date: Date): string {
  return capitalize(
    new Intl.DateTimeFormat('es-ES', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(date),
  );
}

export function fmtDuration(minutes: number): string {
  const total = Math.max(0, Math.round(minutes));
  if (total < 60) return `${total} min`;
  const hours = Math.floor(total / 60);
  const rest = total % 60;
  return rest > 0 ? `${hours} h ${rest} min` : `${hours} h`;
}

/** Rango formateado "09:30–10:15" */
export function fmtRange(ev: CalendarEvent): string {
  const fmt = (d: Date) =>
    d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit', hour12: false });
  return `${fmt(ev.start)}–${fmt(ev.end)}`;
}

/** Horario legible para la UI de calendario. */
export function fmtEventRange(ev: CalendarEvent): string {
  if (ev.allDay) return 'Todo el día';
  return fmtRange(ev);
}

export { minutesOfDay };
