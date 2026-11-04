export type Page = 'home' | 'calendar' | 'tasks' | 'uptime' | 'services' | 'tradingview';

type Theme = 'dark' | 'light';

/* ---------- Calendario ---------- */

export interface CalendarSource {
  id: string;
  name: string;
  color: string;
  enabled: boolean;
}

export interface CalendarEvent {
  id: string;
  title: string;
  start: Date;
  end: Date;
  /** Identificador estable del calendario de origen. */
  calendarId: string;
  /** Nombre visible del calendario (organizer.displayName en Google). */
  calendarName?: string;
  location?: string;
  description?: string;
  /** Enlace al evento en Google Calendar. */
  htmlLink?: string;
  /** Enlace de videollamada (Google Meet, Zoom…). */
  meetingUrl?: string;
  /** Evento de día completo (`start.date` en Google Calendar). */
  allDay?: boolean;
  /** Evento marcado como «disponible» / transparente en Google Calendar. */
  free?: boolean;
}

/* ---------- Tareas ---------- */

export type TaskStatus = 'todo' | 'in_progress' | 'review' | 'done';
export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent';
export type TaskSource = 'local' | 'agentdesk';

export interface Task {
  id: string;
  title: string;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate?: Date;
  source: TaskSource;
  /** Id del proyecto en AgentDesk, si la fuente lo aporta. */
  projectId?: string;
  project?: string;
}

/* ---------- Uptime ---------- */

export type ServiceStatus = 'up' | 'degraded' | 'down';

export interface Service {
  id: string;
  name: string;
  url: string;
  status: ServiceStatus;
  latencyMs: number;
  lastCheck: Date;
  /** Latencias de los últimos checks (ms). */
  history: number[];
}

/* ---------- Enlaces de Servicios ---------- */

export type ServiceLinkIcon = 'bot' | 'brain' | 'link';
export type ServiceLinkAccess = 'public' | 'private';

export interface ServiceLink {
  id: string;
  name: string;
  description: string;
  url: string;
  icon: ServiceLinkIcon;
  access: ServiceLinkAccess;
  enabled: boolean;
}

/* ---------- Finanzas ---------- */

export interface Quote {
  symbol: string;
  name: string;
  price: number;
  changeAbs: number;
  changePct: number;
  spark: number[];
}

export interface CryptoQuote {
  id: string;
  symbol: string;
  name: string;
  priceUsd: number;
  change24h: number;
  decimals: number;
  spark: number[];
}

/* ---------- Meteo ---------- */

export type WeatherCondition = 'clear' | 'partly' | 'cloudy' | 'rain' | 'storm' | 'snow';

export interface WeatherDaily {
  day: string;
  condition: WeatherCondition;
  hi: number;
  lo: number;
}

export interface Weather {
  location: string;
  temp: number;
  condition: WeatherCondition;
  hi: number;
  lo: number;
  humidity: number;
  wind: number;
  daily: WeatherDaily[];
}

/* ---------- Carga remota genérica ---------- */

/** Contrato común de los servicios de datos. */
export interface RemotePayload<T> {
  data: T;
}
