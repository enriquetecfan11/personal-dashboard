export type HomelabBrandIcon = 'openmediavault' | 'agentdesk' | 'gitea' | 'personal-dashboard' | 'vaultwarden' | 'n8n' | 'zennotes';
export type HomelabGenericIcon = 'bot' | 'layout' | 'git' | 'server' | 'globe' | 'database' | 'box' | 'home';
export type HomelabIcon = HomelabBrandIcon | HomelabGenericIcon;
export type HomelabStatus = 'online' | 'offline' | 'pending' | 'unknown';

export interface HomelabDevice {
  id: string;
  name: string;
  host?: string;
}

export interface HomelabApp {
  id: string;
  name: string;
  url: string;
  icon: HomelabIcon;
  deviceId: string;
  /** Servicio previsto pero aún no instalado. Un fallo de red se muestra como pendiente, no como incidencia. */
  pending: boolean;
}

export interface HomelabConfig {
  devices: HomelabDevice[];
  apps: HomelabApp[];
}

export const HOMELAB_BRAND_ICONS: HomelabBrandIcon[] = ['openmediavault', 'agentdesk', 'gitea', 'personal-dashboard', 'vaultwarden', 'n8n', 'zennotes'];
export const HOMELAB_GENERIC_ICONS: HomelabGenericIcon[] = ['bot', 'layout', 'git', 'server', 'globe', 'database', 'box', 'home'];
export const HOMELAB_ICONS: HomelabIcon[] = [...HOMELAB_BRAND_ICONS, ...HOMELAB_GENERIC_ICONS];

const STORAGE_KEY = 'personal-dashboard.homelab.v1';
const CATALOG_REV = 2;
const CHECK_TIMEOUT_MS = 8_000;
const ZIMA_DEVICE_ID = 'zimaboard-2';
const ZIMA_HOST = '192.168.1.103';

export const DEFAULT_HOMELAB: HomelabConfig = {
  devices: [{ id: ZIMA_DEVICE_ID, name: 'ZimaBoard 2', host: ZIMA_HOST }],
  apps: [
    { id: 'openmediavault', name: 'OpenMediaVault', url: `http://${ZIMA_HOST}`, icon: 'openmediavault', deviceId: ZIMA_DEVICE_ID, pending: false },
    { id: 'agentdesk', name: 'AgentDesk', url: `http://${ZIMA_HOST}:3000`, icon: 'agentdesk', deviceId: ZIMA_DEVICE_ID, pending: false },
    { id: 'gitea', name: 'Gitea', url: `http://${ZIMA_HOST}:3001`, icon: 'gitea', deviceId: ZIMA_DEVICE_ID, pending: false },
    { id: 'personal-dashboard', name: 'Personal Dashboard', url: `http://${ZIMA_HOST}:8081`, icon: 'personal-dashboard', deviceId: ZIMA_DEVICE_ID, pending: false },
    { id: 'vaultwarden', name: 'Vaultwarden', url: `http://${ZIMA_HOST}:8082`, icon: 'vaultwarden', deviceId: ZIMA_DEVICE_ID, pending: true },
    { id: 'n8n', name: 'n8n', url: `http://${ZIMA_HOST}:5678`, icon: 'n8n', deviceId: ZIMA_DEVICE_ID, pending: true },
    { id: 'zennotes', name: 'ZenNotes', url: `http://${ZIMA_HOST}:7878`, icon: 'zennotes', deviceId: ZIMA_DEVICE_ID, pending: true },
  ],
};

const CATALOG_IDS = new Set(DEFAULT_HOMELAB.apps.map(app => app.id));

export function isHomelabIcon(value: unknown): value is HomelabIcon {
  return typeof value === 'string' && (HOMELAB_ICONS as string[]).includes(value);
}

export function isBrandIcon(value: HomelabIcon): value is HomelabBrandIcon {
  return (HOMELAB_BRAND_ICONS as string[]).includes(value);
}

export function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

export function shortUrl(value: string): string {
  try {
    const url = new URL(value);
    return `${url.host}${url.pathname === '/' ? '' : url.pathname}`;
  } catch {
    return value;
  }
}

function isDevice(value: unknown): value is HomelabDevice {
  if (!value || typeof value !== 'object') return false;
  const device = value as Partial<HomelabDevice>;
  return typeof device.id === 'string' && device.id.length > 0
    && typeof device.name === 'string' && device.name.trim().length > 0
    && (device.host === undefined || typeof device.host === 'string');
}

function isApp(value: unknown, deviceIds: Set<string>): value is HomelabApp {
  if (!value || typeof value !== 'object') return false;
  const app = value as Partial<HomelabApp>;
  return typeof app.id === 'string' && app.id.length > 0
    && typeof app.name === 'string' && app.name.trim().length > 0
    && typeof app.url === 'string' && isHttpUrl(app.url)
    && isHomelabIcon(app.icon)
    && typeof app.deviceId === 'string' && deviceIds.has(app.deviceId)
    && (app.pending === undefined || typeof app.pending === 'boolean');
}

function sanitizeConfig(value: unknown): HomelabConfig | null {
  if (!value || typeof value !== 'object') return null;
  const raw = value as Partial<HomelabConfig>;
  if (!Array.isArray(raw.devices) || !Array.isArray(raw.apps)) return null;
  const devices = raw.devices.filter(isDevice).map(device => ({
    id: device.id,
    name: device.name.trim(),
    ...(device.host?.trim() ? { host: device.host.trim() } : {}),
  }));
  const deviceIds = new Set(devices.map(device => device.id));
  const apps = raw.apps.filter(app => isApp(app, deviceIds)).map(app => ({
    id: app.id,
    name: app.name.trim(),
    url: app.url.trim(),
    icon: app.icon,
    deviceId: app.deviceId,
    pending: Boolean(app.pending),
  }));
  return { devices, apps };
}

function applyCatalog(config: HomelabConfig): HomelabConfig {
  const devices = config.devices.some(device => device.id === ZIMA_DEVICE_ID)
    ? config.devices.map(device => device.id === ZIMA_DEVICE_ID ? { ...device, name: device.name || 'ZimaBoard 2', host: device.host || ZIMA_HOST } : device)
    : [{ id: ZIMA_DEVICE_ID, name: 'ZimaBoard 2', host: ZIMA_HOST }, ...config.devices];

  const byId = new Map(config.apps.map(app => [app.id, app]));
  const catalogApps = DEFAULT_HOMELAB.apps.map(catalog => {
    const existing = byId.get(catalog.id);
    if (!existing) return catalog;
    return {
      ...existing,
      icon: catalog.icon,
      pending: existing.pending || catalog.pending,
      deviceId: devices.some(device => device.id === existing.deviceId) ? existing.deviceId : ZIMA_DEVICE_ID,
    };
  });
  const extras = config.apps.filter(app => !CATALOG_IDS.has(app.id));
  return { devices, apps: [...catalogApps, ...extras] };
}

interface StoredHomelab extends HomelabConfig {
  catalogRev?: number;
}

export function loadHomelab(): { config: HomelabConfig; storageError: string | null } {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored === null) {
      saveHomelab(DEFAULT_HOMELAB);
      return { config: DEFAULT_HOMELAB, storageError: null };
    }
    const parsedRaw = JSON.parse(stored) as StoredHomelab;
    const parsed = sanitizeConfig(parsedRaw);
    if (!parsed) return { config: DEFAULT_HOMELAB, storageError: 'La configuración guardada no es válida. Se muestra el inventario inicial.' };
    const catalogRev = typeof parsedRaw.catalogRev === 'number' ? parsedRaw.catalogRev : 1;
    const config = catalogRev < CATALOG_REV ? applyCatalog(parsed) : parsed;
    if (catalogRev < CATALOG_REV) saveHomelab(config);
    return { config, storageError: null };
  } catch {
    return { config: DEFAULT_HOMELAB, storageError: 'No se pudo leer la configuración de este navegador.' };
  }
}

export function saveHomelab(config: HomelabConfig): string | null {
  try {
    const payload: StoredHomelab = { ...config, catalogRev: CATALOG_REV };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    return null;
  } catch {
    return 'No se pudo guardar la configuración en este navegador.';
  }
}

export function newId(prefix: string): string {
  return `${prefix}-${crypto.randomUUID()}`;
}

export function appsForDevice(config: HomelabConfig, deviceId: string): HomelabApp[] {
  return config.apps.filter(app => app.deviceId === deviceId);
}

export function moveApp(config: HomelabConfig, appId: string, targetDeviceId: string, beforeAppId: string | null): HomelabConfig {
  const moving = config.apps.find(app => app.id === appId);
  if (!moving || !config.devices.some(device => device.id === targetDeviceId)) return config;
  if (beforeAppId === appId) return config;

  const remaining = config.apps.filter(app => app.id !== appId);
  const relocated = { ...moving, deviceId: targetDeviceId };
  if (!beforeAppId) {
    const lastIndex = remaining.reduce((found, app, index) => (app.deviceId === targetDeviceId ? index : found), -1);
    const insertAt = lastIndex === -1 ? remaining.length : lastIndex + 1;
    return { ...config, apps: [...remaining.slice(0, insertAt), relocated, ...remaining.slice(insertAt)] };
  }

  const beforeIndex = remaining.findIndex(app => app.id === beforeAppId);
  if (beforeIndex === -1) return { ...config, apps: [...remaining, relocated] };
  return { ...config, apps: [...remaining.slice(0, beforeIndex), relocated, ...remaining.slice(beforeIndex)] };
}

export function statusFromReachability(app: HomelabApp, reachable: boolean): HomelabStatus {
  if (reachable) return 'online';
  return app.pending ? 'pending' : 'offline';
}

/** Reachability from the browser. Opaque no-cors success means the host answered. */
export async function pingHomelabUrl(url: string): Promise<boolean> {
  if (!isHttpUrl(url)) return false;
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), CHECK_TIMEOUT_MS);
  try {
    await fetch(url, { method: 'GET', mode: 'no-cors', cache: 'no-store', redirect: 'follow', signal: controller.signal });
    return true;
  } catch {
    return false;
  } finally {
    window.clearTimeout(timeout);
  }
}
