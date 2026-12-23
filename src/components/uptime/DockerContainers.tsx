import { useCallback, useEffect, useState } from 'react';
import { Box, CheckCircle2, CircleSlash2, LockKeyhole, RefreshCw, ServerCrash } from 'lucide-react';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { DockerApiError, fetchDockerSnapshot, type DockerContainer } from '../../services/docker';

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
  return <Card className="flex min-w-0 flex-col gap-2 p-2.5"><div className="flex items-start justify-between gap-2"><div className="flex min-w-0 items-center gap-2"><span className={`h-2 w-2 shrink-0 rounded-full ${running ? 'bg-green-500' : 'bg-muted'}`} /><h3 className="truncate text-xs font-semibold" title={container.name}>{container.name}</h3></div><Badge variant={running ? 'green' : 'neutral'}>{running ? 'Running' : 'Stopped'}</Badge></div><div className="flex items-center gap-2"><Badge variant={healthTone}>{healthLabel}</Badge><span className="text-[10px] text-muted">Uptime {running ? formatUptime(container.uptimeSeconds) : '—'}</span></div><div className="grid grid-cols-2 gap-1.5"><Metric label="CPU" value={container.cpuPercent === null ? '—' : `${container.cpuPercent.toFixed(1)}%`} /><Metric label="RAM" value={running ? `${formatBytes(container.memoryBytes)} · ${container.memoryPercent.toFixed(1)}%` : '—'} /><Metric label="Disco writable" value={formatBytes(container.diskBytes)} /><Metric label="GPU" value="No disponible" /></div></Card>;
}

function Metric({ label, value }: { label: string; value: string }) { return <div className="rounded-xl border border-line bg-bg p-2.5"><p className="text-[10px] text-muted">{label}</p><p className="mt-1 truncate text-xs font-semibold">{value}</p></div>; }

export function DockerContainers() {
  const [containers, setContainers] = useState<DockerContainer[]>([]);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [denied, setDenied] = useState(false);
  const [loading, setLoading] = useState(false);

  // El token vive solo en el servidor: el proxy exige usuario y contraseña
  // (el navegador los pide) y añade el Bearer a la API.
  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const snapshot = await fetchDockerSnapshot();
      setContainers(snapshot.containers); setLastUpdated(snapshot.collectedAt); setError(null); setDenied(false);
    } catch (reason) {
      if (reason instanceof DockerApiError && reason.status === 401) setDenied(true);
      else { setDenied(false); setError(reason instanceof Error ? reason.message : 'No se pudo consultar Docker.'); }
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { if (denied) return; void refresh(); const interval = window.setInterval(() => void refresh(), 15_000); return () => window.clearInterval(interval); }, [denied, refresh]);

  return <section className="flex flex-col gap-2"><div className="flex flex-wrap items-center justify-between gap-2"><div><h2 className="flex items-center gap-2 text-sm font-semibold"><Box className="h-4 w-4 text-accent" />Docker · ZimaBoard 2</h2><p className="mt-0.5 text-[10px] text-muted">Solo lectura · actualización automática cada 15 segundos · disco writable del contenedor</p></div><Button onClick={() => { setDenied(false); void refresh(); }} disabled={loading}><RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />Actualizar</Button></div>
    {denied ? <Card className="flex items-center gap-3 p-4 text-xs text-muted"><LockKeyhole className="h-5 w-5 shrink-0" /><div><p className="font-medium text-content">Acceso restringido</p><p className="mt-1">Inicia sesión cuando el navegador lo pida y pulsa Actualizar.</p></div></Card> : error ? <Card className="flex items-center gap-3 p-4 text-xs text-muted"><ServerCrash className="h-5 w-5 shrink-0 text-amber-500" /><div><p className="font-medium text-content">Docker no disponible</p><p className="mt-1">{error}</p></div></Card> : containers.length === 0 ? <Card className="flex items-center gap-3 p-4 text-xs text-muted"><CircleSlash2 className="h-5 w-5" />No hay contenedores Docker.</Card> : <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">{containers.map(container => <DockerTile key={container.id} container={container} />)}</div>}
    {!denied && lastUpdated && <p className="flex items-center gap-1.5 text-[10px] text-muted"><CheckCircle2 className="h-3 w-3 text-green-500" />Última lectura: {new Date(lastUpdated).toLocaleTimeString()}</p>}
  </section>;
}
