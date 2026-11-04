import { useCallback, useEffect, useState } from 'react';
import { Activity, Box, CheckCircle2, CircleSlash2, LockKeyhole, RefreshCw, ServerCrash } from 'lucide-react';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { DockerApiError, fetchDockerSnapshot, type DockerContainer } from '../../services/docker';

const TOKEN_KEY = 'personal-dashboard.docker-api-token';

function formatBytes(bytes: number) {
  if (!bytes) return '0 MB';
  const units = ['B', 'KB', 'MB', 'GB'];
  const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / (1024 ** index)).toFixed(index > 1 ? 1 : 0)} ${units[index]}`;
}

function formatUptime(seconds: number) {
  if (!seconds) return '—';
  const days = Math.floor(seconds / 86400); const hours = Math.floor((seconds % 86400) / 3600); const minutes = Math.floor((seconds % 3600) / 60);
  if (days) return `${days}d ${hours}h`;
  if (hours) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

function DockerTile({ container }: { container: DockerContainer }) {
  const running = container.state === 'running';
  const healthLabel = container.health === 'not_configured' ? 'Sin healthcheck' : container.health;
  const healthTone = container.health === 'healthy' ? 'green' : container.health === 'unhealthy' ? 'red' : container.health === 'starting' ? 'amber' : 'neutral';
  return <Card className="flex min-w-0 flex-col gap-3 p-4"><div className="flex items-start justify-between gap-2"><div className="flex min-w-0 items-center gap-2"><span className={`h-2 w-2 shrink-0 rounded-full ${running ? 'bg-green-500' : 'bg-muted'}`} /><h3 className="truncate text-sm font-semibold" title={container.name}>{container.name}</h3></div><Badge variant={running ? 'green' : 'neutral'}>{running ? 'Running' : 'Stopped'}</Badge></div><div className="flex items-center gap-2"><Badge variant={healthTone}>{healthLabel}</Badge><span className="text-[10px] text-muted">Uptime {running ? formatUptime(container.uptimeSeconds) : '—'}</span></div><div className="grid grid-cols-2 gap-2"><Metric label="CPU" value={container.cpuPercent === null ? '—' : `${container.cpuPercent.toFixed(1)}%`} /><Metric label="RAM" value={running ? `${formatBytes(container.memoryBytes)} · ${container.memoryPercent.toFixed(1)}%` : '—'} /></div></Card>;
}

function Metric({ label, value }: { label: string; value: string }) { return <div className="rounded-xl border border-line bg-bg p-2.5"><p className="text-[10px] text-muted">{label}</p><p className="mt-1 truncate text-xs font-semibold">{value}</p></div>; }

export function DockerContainers() {
  const [token, setToken] = useState(() => sessionStorage.getItem(TOKEN_KEY) || '');
  const [input, setInput] = useState(token);
  const [containers, setContainers] = useState<DockerContainer[]>([]);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async (currentToken: string) => {
    if (!currentToken) return;
    setLoading(true); setError(null);
    try {
      const snapshot = await fetchDockerSnapshot(currentToken);
      setContainers(snapshot.containers); setLastUpdated(snapshot.collectedAt);
    } catch (reason) {
      if (reason instanceof DockerApiError && reason.status === 401) { sessionStorage.removeItem(TOKEN_KEY); setToken(''); setError('Token no válido.'); }
      else setError(reason instanceof Error ? reason.message : 'No se pudo consultar Docker.');
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { if (!token) return; void refresh(token); const interval = window.setInterval(() => void refresh(token), 15_000); return () => window.clearInterval(interval); }, [token, refresh]);

  function connect(event: React.FormEvent) { event.preventDefault(); const next = input.trim(); if (!next) return; sessionStorage.setItem(TOKEN_KEY, next); setToken(next); }

  return <section className="flex flex-col gap-3"><div className="flex flex-wrap items-center justify-between gap-2"><div><h2 className="flex items-center gap-2 text-sm font-semibold"><Box className="h-4 w-4 text-accent" />Docker · CHUWI HeroBox</h2><p className="mt-1 text-[11px] text-muted">Solo lectura · actualización automática cada 15 segundos</p></div>{token && <Button onClick={() => void refresh(token)} disabled={loading}><RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />Actualizar</Button>}</div>
    {!token ? <Card className="flex flex-wrap items-center gap-3 p-4"><LockKeyhole className="h-5 w-5 shrink-0 text-muted" /><form onSubmit={connect} className="flex min-w-0 flex-1 flex-wrap gap-2"><input type="password" value={input} onChange={event => setInput(event.target.value)} placeholder="Token de la API Docker" aria-label="Token de la API Docker" className="min-w-[220px] flex-1 rounded-xl border border-line bg-bg px-3 py-2.5 text-xs outline-none focus:border-accent" /><Button variant="primary" type="submit">Conectar</Button></form></Card> : error ? <Card className="flex items-center gap-3 p-4 text-xs text-muted"><ServerCrash className="h-5 w-5 shrink-0 text-amber-500" /><div><p className="font-medium text-content">Docker no disponible</p><p className="mt-1">{error}</p></div></Card> : containers.length === 0 ? <Card className="flex items-center gap-3 p-4 text-xs text-muted"><CircleSlash2 className="h-5 w-5" />No hay contenedores Docker.</Card> : <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">{containers.map(container => <DockerTile key={container.id} container={container} />)}</div>}
    {token && lastUpdated && <p className="flex items-center gap-1.5 text-[10px] text-muted"><CheckCircle2 className="h-3 w-3 text-green-500" />Última lectura: {new Date(lastUpdated).toLocaleTimeString()}</p>}
  </section>;
}
