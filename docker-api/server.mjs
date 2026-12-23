import http from 'node:http';
import fs from 'node:fs';
import crypto from 'node:crypto';
import https from 'node:https';

const HOST = process.env.DOCKER_API_HOST || '127.0.0.1';
const PORT = Number(process.env.DOCKER_API_PORT || 8787);
const SOCKET = process.env.DOCKER_SOCKET || '/var/run/docker.sock';
const TOKEN = process.env.DOCKER_API_TOKEN;
const PVE_URL = process.env.PVE_API_URL || 'https://192.168.1.99:8006';
const PVE_TOKEN = process.env.PVE_API_TOKEN || '';
const PVE_TLS_INSECURE = process.env.PVE_TLS_INSECURE === 'true';
const HOMELAB_FILE = process.env.HOMELAB_CONFIG_FILE || '/data/homelab.json';
const WINDOW_MS = 60_000;
const MAX_REQUESTS_PER_WINDOW = 60;
const requestLog = new Map();

if (!TOKEN) {
  console.error('DOCKER_API_TOKEN is required');
  process.exit(1);
}

function json(response, status, body) {
  response.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
  });
  response.end(JSON.stringify(body));
}

function authorized(request) {
  const value = request.headers.authorization || '';
  const supplied = value.startsWith('Bearer ') ? value.slice(7) : '';
  const expected = Buffer.from(TOKEN);
  const actual = Buffer.from(supplied);
  return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
}

function rateLimited(request) {
  const key = request.socket.remoteAddress || 'unknown';
  const now = Date.now();
  const recent = (requestLog.get(key) || []).filter(timestamp => now - timestamp < WINDOW_MS);
  recent.push(now);
  requestLog.set(key, recent);
  return recent.length > MAX_REQUESTS_PER_WINDOW;
}

function dockerRequest(path) {
  return new Promise((resolve, reject) => {
    const request = http.request({ socketPath: SOCKET, path, method: 'GET', timeout: 5_000 }, response => {
      let body = '';
      response.setEncoding('utf8');
      response.on('data', chunk => { body += chunk; });
      response.on('end', () => {
        if ((response.statusCode || 500) >= 400) return reject(new Error(`Docker API HTTP ${response.statusCode}`));
        try { resolve(JSON.parse(body)); } catch { reject(new Error('Docker API returned invalid JSON')); }
      });
    });
    request.on('timeout', () => request.destroy(new Error('Docker API timeout')));
    request.on('error', reject);
    request.end();
  });
}

function proxmoxRequest(path) {
  if (!PVE_TOKEN) return Promise.reject(new Error('proxmox_token_missing'));
  const target = new URL(`/api2/json${path}`, PVE_URL);
  return new Promise((resolve, reject) => {
    const request = https.request(target, {
      method: 'GET',
      timeout: 8_000,
      rejectUnauthorized: !PVE_TLS_INSECURE,
      headers: { Authorization: `PVEAPIToken=${PVE_TOKEN}` },
    }, response => {
      let body = '';
      response.setEncoding('utf8');
      response.on('data', chunk => { body += chunk; });
      response.on('end', () => {
        if ((response.statusCode || 500) >= 400) return reject(new Error(`proxmox_http_${response.statusCode}`));
        try { resolve(JSON.parse(body).data); } catch { reject(new Error('proxmox_invalid_json')); }
      });
    });
    request.on('timeout', () => request.destroy(new Error('proxmox_timeout')));
    request.on('error', reject);
    request.end();
  });
}

async function proxmoxSummary() {
  const nodes = await proxmoxRequest('/nodes');
  const resources = await proxmoxRequest('/cluster/resources?type=vm');
  const guests = await Promise.all(resources.map(async resource => {
    let ip = null;
    if (resource.type === 'lxc') {
      try {
        const config = await proxmoxRequest(`/nodes/${encodeURIComponent(resource.node)}/lxc/${resource.vmid}/config`);
        const net0 = String(config.net0 || '');
        const candidate = net0.match(/(?:^|,)ip=([^,/]+)/)?.[1] || '';
        ip = /^(?:\d{1,3}\.){3}\d{1,3}$/.test(candidate) ? candidate : null;
      } catch { /* IP may be DHCP or guest config inaccessible. */ }
    }
    return {
      vmid: resource.vmid,
      name: resource.name,
      type: resource.type,
      node: resource.node,
      status: resource.status,
      cpuPercent: typeof resource.cpu === 'number' ? resource.cpu * 100 : null,
      memoryBytes: resource.mem ?? null,
      memoryLimitBytes: resource.maxmem ?? null,
      diskBytes: resource.disk ?? null,
      diskLimitBytes: resource.maxdisk ?? null,
      ip,
    };
  }));
  return { nodes: nodes.map(node => node.node), guests, collectedAt: new Date().toISOString() };
}

async function readJsonBody(request, limit = 1_000_000) {
  let body = '';
  for await (const chunk of request) {
    body += chunk;
    if (body.length > limit) throw new Error('body_too_large');
  }
  return JSON.parse(body);
}

async function saveHomelabConfig(request) {
  const payload = await readJsonBody(request);
  if (!payload || !payload.config || !Array.isArray(payload.config.devices) || !Array.isArray(payload.config.apps)) {
    throw new Error('invalid_homelab_config');
  }
  await fs.promises.mkdir(new URL('.', `file://${HOMELAB_FILE}`).pathname, { recursive: true });
  const temporary = `${HOMELAB_FILE}.${process.pid}.tmp`;
  await fs.promises.writeFile(temporary, JSON.stringify(payload.config), { mode: 0o600 });
  await fs.promises.rename(temporary, HOMELAB_FILE);
}

function cpuPercent(stats) {
  const cpu = stats.cpu_stats?.cpu_usage?.total_usage;
  const previousCpu = stats.precpu_stats?.cpu_usage?.total_usage;
  const system = stats.cpu_stats?.system_cpu_usage;
  const previousSystem = stats.precpu_stats?.system_cpu_usage;
  const onlineCpus = stats.cpu_stats?.online_cpus || stats.cpu_stats?.cpu_usage?.percpu_usage?.length || 1;
  const cpuDelta = Number(cpu || 0) - Number(previousCpu || 0);
  const systemDelta = Number(system || 0) - Number(previousSystem || 0);
  return systemDelta > 0 ? Math.max(0, (cpuDelta / systemDelta) * onlineCpus * 100) : null;
}

function containerUptime(state, now) {
  if (state?.Status !== 'running' || !state.StartedAt) return 0;
  const started = Date.parse(state.StartedAt);
  return Number.isFinite(started) ? Math.max(0, Math.floor((now - started) / 1000)) : 0;
}

async function readContainers() {
  const containers = await dockerRequest('/containers/json?all=1&size=1');
  const now = Date.now();
  return Promise.all(containers.map(async container => {
    const id = String(container.Id || '').slice(0, 64);
    const inspected = await dockerRequest(`/containers/${encodeURIComponent(id)}/json`);
    let stats = null;
    if (inspected.State?.Status === 'running') {
      try { stats = await dockerRequest(`/containers/${encodeURIComponent(id)}/stats?stream=false`); } catch { /* container may stop while being sampled */ }
    }
    const health = inspected.State?.Health?.Status || 'not_configured';
    return {
      id,
      name: String(inspected.Name || container.Names?.[0] || id).replace(/^\//, ''),
      state: inspected.State?.Status === 'running' ? 'running' : 'stopped',
      health,
      startedAt: inspected.State?.StartedAt || null,
      uptimeSeconds: containerUptime(inspected.State, now),
      cpuPercent: stats ? cpuPercent(stats) : 0,
      memoryBytes: Number(stats?.memory_stats?.usage || 0),
      memoryLimitBytes: Number(stats?.memory_stats?.limit || 0),
      memoryPercent: stats?.memory_stats?.limit ? (Number(stats.memory_stats.usage || 0) / Number(stats.memory_stats.limit)) * 100 : 0,
      diskBytes: Number(container.SizeRw || 0),
    };
  }));
}

const server = http.createServer(async (request, response) => {
  const url = new URL(request.url || '/', `http://${request.headers.host || 'localhost'}`);
  if (rateLimited(request)) return json(response, 429, { error: 'rate_limited' });
  if (!authorized(request)) return json(response, 401, { error: 'unauthorized' });
  if (url.pathname === '/api/homelab/config') {
    if (request.method === 'GET') {
      try { return json(response, 200, { config: JSON.parse(await fs.promises.readFile(HOMELAB_FILE, 'utf8')) }); }
      catch (error) {
        if (error.code === 'ENOENT') return json(response, 404, { error: 'not_configured' });
        return json(response, 500, { error: 'config_read_failed' });
      }
    }
    if (request.method === 'PUT') {
      try { await saveHomelabConfig(request); return json(response, 200, { saved: true }); }
      catch (error) { return json(response, error.message === 'body_too_large' ? 413 : 400, { error: error.message || 'config_save_failed' }); }
    }
    return json(response, 405, { error: 'method_not_allowed' });
  }
  if (url.pathname === '/api/proxmox/inventory' && request.method === 'GET') {
    try { return json(response, 200, await proxmoxSummary()); }
    catch (error) {
      if (error.message === 'proxmox_token_missing') return json(response, 503, { error: 'proxmox_token_missing' });
      console.error(error.message);
      return json(response, 502, { error: error.message || 'proxmox_query_failed' });
    }
  }
  if (url.pathname !== '/api/docker/containers' || request.method !== 'GET') return json(response, 404, { error: 'not_found' });
  if (!fs.existsSync(SOCKET)) return json(response, 503, { error: 'docker_unavailable' });
  try { return json(response, 200, { containers: await readContainers(), collectedAt: new Date().toISOString() }); }
  catch (error) { console.error(error.message); return json(response, 502, { error: 'docker_query_failed' }); }
});

server.listen(PORT, HOST, () => console.log(`Docker read-only API listening on http://${HOST}:${PORT}`));
