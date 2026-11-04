/**
 * Calendarios del dashboard.
 *
 * Única fuente de verdad: nombres, colores y de qué fuente se lee cada uno.
 * - `google`: calendario público, se consulta con la Calendar API (y sería
 *   embebible, pero la vista semanal es nativa para poder mezclarlo con MCP).
 * - `mcp`: calendario privado; se lee con el MCP de n8n, que sí tiene sesión
 *   de Google. No puede pasar por la API key ni por el embed.
 *
 * Requisito para los `google`: estar publicados en Google Calendar (Ajustes →
 * Permisos de acceso → «Hacer disponible públicamente» + «Ver todos los
 * detalles»). Si no, la API responde 401/403.
 */

export type CalendarFeed = 'google' | 'ical' | 'mcp';

export interface DashboardCalendar {
  id: string;
  name: string;
  color: string;
  feed: CalendarFeed;
  /** URL del feed ICS público (solo para feed: 'ical'). */
  icalUrl?: string;
}

/** Maestro es privado: lo sirve el MCP, no la API pública. */
export const MAESTRO_CALENDAR_ID =
  '70270b22bd26c93d5ef7355bec419653bc8bda5a455ffd2164fb05deb6df9e2f@group.calendar.google.com';
export const MAESTRO_CALENDAR_NAME = 'Maestro';

export const DASHBOARD_CALENDARS: DashboardCalendar[] = [
  {
    id: 'e15r6fn6lekjg8fccbuecvstjdknoi06@import.calendar.google.com',
    name: 'F1',
    color: '#e10600',
    feed: 'ical',
    icalUrl:
      'https://calendar.google.com/calendar/ical/e15r6fn6lekjg8fccbuecvstjdknoi06%40import.calendar.google.com/public/basic.ics',
  },
  {
    id: MAESTRO_CALENDAR_ID,
    name: MAESTRO_CALENDAR_NAME,
    color: '#3b82f6',
    feed: 'mcp',
  },
];

/** Calendarios que se leen con la API pública de Google. */
export const GOOGLE_FEED_CALENDARS = DASHBOARD_CALENDARS.filter(
  (calendar) => calendar.feed === 'google',
);

/** Calendarios que se leen desde un feed ICS público. */
export const ICAL_FEED_CALENDARS = DASHBOARD_CALENDARS.filter(
  (calendar) => calendar.feed === 'ical',
);

/** Zona horaria con la que se muestran y expanden los eventos. */
export const CALENDAR_TIMEZONE = 'Europe/Madrid';

/** Color configurado para un calendario, o `undefined` si no está en la lista. */
export function configuredCalendarColor(id: string): string | undefined {
  return DASHBOARD_CALENDARS.find((calendar) => calendar.id === id)?.color;
}
