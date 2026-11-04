import http from 'node:http';
import fs from 'node:fs';
import crypto from 'node:crypto';

const HOST = process.env.DOCKER_API_HOST || '127.0.0.1';
const PORT = Number(process.env.DOCKER_API_PORT || 8787);
const SOCKET = process.env.DOCKER_SOCKET || '/var/run/docker.sock';
const TOKEN = process.env.DOCKER_API_TOKEN;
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
  const containers = await dockerRequest('/containers/json?all=1');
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
    };
  }));
}

const server = http.createServer(async (request, response) => {
  const url = new URL(request.url || '/', `http://${request.headers.host || 'localhost'}`);
  if (url.pathname !== '/api/docker/containers' || request.method !== 'GET') return json(response, 404, { error: 'not_found' });
  if (rateLimited(request)) return json(response, 429, { error: 'rate_limited' });
  if (!authorized(request)) return json(response, 401, { error: 'unauthorized' });
  if (!fs.existsSync(SOCKET)) return json(response, 503, { error: 'docker_unavailable' });
  try { return json(response, 200, { containers: await readContainers(), collectedAt: new Date().toISOString() }); }
  catch (error) { console.error(error.message); return json(response, 502, { error: 'docker_query_failed' }); }
});

server.listen(PORT, HOST, () => console.log(`Docker read-only API listening on http://${HOST}:${PORT}`));
