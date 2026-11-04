/**
 * Configuración centralizada por variables de entorno (Vite).
 *
 * ⚠️ Nota de seguridad: Vite incrusta las variables VITE_* en el bundle del
 * navegador. Pensado para un dashboard personal servido en red local (Raspberry
 * Pi); no publicar el build en Internet con claves de pago dentro.
 */

const raw = import.meta.env;

/** Límite positivo para las consultas al MCP de agenda. */
function safeLimit(value: string | undefined, fallback: number): number {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback;
}

export const env = {
  /* --- Mercados --- */
  finnhubKey: raw.VITE_FINNHUB_API_KEY ?? '',

  /* --- Meteorología --- */
  openweatherKey: raw.VITE_OPENWEATHER_API_KEY ?? '',
  weatherCity: raw.VITE_WEATHER_CITY ?? 'Madrid,ES',
  /** Etiqueta fija de ubicación (la API puede devolver barrios, p. ej. «Sol»). */
  weatherLabel: raw.VITE_WEATHER_LABEL ?? '',

  /* --- Agenda: Google Calendar API (calendarios públicos) --- */
  googleCalendarApiKey: raw.VITE_GOOGLE_CALENDAR_API_KEY ?? '',

  /* --- Agenda: proxy CORS para feeds ICS ---
   * En dev/preview, Vite hace de proxy en /api/ics (no hace falta configurar).
   * En producción (nginx, Caddy…) añadir proxy_pass /api/ics →
   *   https://calendar.google.com/calendar/ical.
   * Como alternativa puedes apuntar a un webhook de n8n que devuelva el ICS:
   *   VITE_ICS_CORS_PROXY=https://tu-n8n.host/webhook/ics-proxy?url=
   */
  icsCorsProxy: raw.VITE_ICS_CORS_PROXY ?? '',

  /* --- Agenda: MCP de n8n (Maestro, calendario privado) --- */
  /** Endpoint del MCP trigger de n8n. Sin URL, Maestro no se consulta. */
  n8nMcpUrl: raw.VITE_N8N_MCP_URL ?? '',
  n8nMcpToken: raw.VITE_N8N_MCP_TOKEN ?? '',
  /** Tool que lista los eventos de Maestro. */
  n8nCalendarTool: raw.VITE_N8N_CALENDAR_TOOL ?? 'Get_all_Events',
  /** Máximo de eventos próximos solicitados al tool. */
  n8nCalendarLimit: safeLimit(raw.VITE_N8N_CALENDAR_LIMIT, 500),

  /* --- Tareas vía MCP de AgentDesk (requiere endpoint HTTP) --- */
  agentdeskMcpUrl: raw.VITE_AGENTDESK_MCP_URL ?? '',
  agentdeskMcpToken: raw.VITE_AGENTDESK_MCP_TOKEN ?? '',
  agentdeskMcpTool: raw.VITE_AGENTDESK_MCP_TOOL ?? 'list_tasks',
  /** Id del proyecto en AgentDesk (el filtro server-side fiable). */
  tasksProjectId: raw.VITE_TASKS_PROJECT_ID ?? '',
  /** Nombre de proyecto como fallback y etiqueta; vacío = sin filtro por nombre. */
  tasksProject: raw.VITE_TASKS_PROJECT ?? '',
} as const;
