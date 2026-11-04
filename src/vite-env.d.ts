/// <reference types="vite/client" />

/** Variables de entorno expuestas al frontend (prefijo VITE_). */
interface ImportMetaEnv {
  /** Finnhub — cotizaciones (plan gratuito, https://finnhub.io) */
  readonly VITE_FINNHUB_API_KEY?: string;
  /** OpenWeather — meteorología (plan gratuito, https://openweathermap.org) */
  readonly VITE_OPENWEATHER_API_KEY?: string;
  /** Google Calendar API v3 — calendarios públicos (F1, MotoGP) */
  readonly VITE_GOOGLE_CALENDAR_API_KEY?: string;
  /** MCP de n8n — calendario privado Maestro */
  readonly VITE_N8N_MCP_URL?: string;
  readonly VITE_N8N_MCP_TOKEN?: string;
  /** Tool del MCP que lista los eventos de Maestro */
  readonly VITE_N8N_CALENDAR_TOOL?: string;
  /** Límite de eventos próximos solicitados al MCP (por defecto 500) */
  readonly VITE_N8N_CALENDAR_LIMIT?: string;
  /** AgentDesk MCP — solo si expone endpoint HTTP (tareas) */
  readonly VITE_AGENTDESK_MCP_URL?: string;
  readonly VITE_AGENTDESK_MCP_TOKEN?: string;
  readonly VITE_AGENTDESK_MCP_TOOL?: string;
  /** Opciones */
  readonly VITE_WEATHER_CITY?: string;
  /** Etiqueta fija de ubicación en el widget (opcional) */
  readonly VITE_WEATHER_LABEL?: string;
  readonly VITE_TASKS_PROJECT?: string;
  readonly VITE_TASKS_PROJECT_ID?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
