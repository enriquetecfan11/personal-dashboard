export type MonitorKind = 'website' | 'api' | 'mcp' | 'tcp' | 'internal';
export type MonitorStatus = 'online' | 'offline' | 'degraded' | 'unknown';
export interface MonitorCheck { at: number; latencyMs: number | null; status: MonitorStatus; message?: string }
export interface MonitoredService {
  id: string; name: string; url: string; kind: MonitorKind; category: string;
  intervalSeconds: number; enabled: boolean; status: MonitorStatus; latencyMs: number | null;
  lastCheck: number | null; error?: string; history: MonitorCheck[];
}

const STORAGE_KEY = 'personal-dashboard.monitors.v1';
const HISTORY_LIMIT = 48;
export function loadMonitors(): MonitoredService[] {
  try {
    const value = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]') as MonitoredService[];
    return Array.isArray(value) ? value : [];
  } catch { return []; }
}
export function saveMonitors(services: MonitoredService[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(services));
}
export function newMonitor(input: Pick<MonitoredService, 'name' | 'url' | 'kind' | 'category' | 'intervalSeconds'>): MonitoredService {
  return { ...input, id: crypto.randomUUID(), enabled: true, status: 'unknown', latencyMs: null, lastCheck: null, history: [] };
}

/** Browser checks can establish HTTP reachability only when the target permits CORS. */
export async function checkMonitor(service: MonitoredService): Promise<MonitorCheck> {
  const at = Date.now();
  if (service.kind === 'tcp' || service.kind === 'internal' || service.kind === 'mcp') {
    return { at, latencyMs: null, status: 'unknown', message: 'Requiere un monitor externo (Gatus/Uptime Kuma); el navegador no puede verificar este tipo de servicio.' };
  }
  const start = performance.now();
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 12_000);
  try {
    const response = await fetch(service.url, { method: 'GET', mode: 'cors', cache: 'no-store', signal: controller.signal });
    const latencyMs = Math.round(performance.now() - start);
    const status: MonitorStatus = response.status >= 500 ? 'offline' : response.status >= 400 ? 'degraded' : latencyMs > 1200 ? 'degraded' : 'online';
    return { at, latencyMs, status, message: `HTTP ${response.status}${response.statusText ? ` ${response.statusText}` : ''}` };
  } catch (error) {
    const message = error instanceof DOMException && error.name === 'AbortError' ? 'Tiempo de espera agotado. Puede ser una caída o un bloqueo de red/CORS.' : 'No se pudo leer la respuesta. Puede ser una caída, DNS, TLS o una restricción CORS; el navegador no permite distinguirlas.';
    return { at, latencyMs: null, status: 'unknown', message };
  } finally { window.clearTimeout(timeout); }
}
export function applyCheck(service: MonitoredService, check: MonitorCheck): MonitoredService {
  return { ...service, status: check.status, latencyMs: check.latencyMs, lastCheck: check.at, error: check.message, history: [...service.history, check].slice(-HISTORY_LIMIT) };
}
