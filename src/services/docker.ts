export type DockerState = 'running' | 'stopped';
export type DockerHealth = 'healthy' | 'unhealthy' | 'starting' | 'not_configured';

export interface DockerContainer {
  id: string;
  name: string;
  state: DockerState;
  health: DockerHealth;
  startedAt: string | null;
  uptimeSeconds: number;
  cpuPercent: number | null;
  memoryBytes: number;
  memoryLimitBytes: number;
  memoryPercent: number;
  diskBytes: number;
}

export interface DockerSnapshot {
  containers: DockerContainer[];
  collectedAt: string;
}

export class DockerApiError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
  }
}

export async function fetchDockerSnapshot(token?: string, signal?: AbortSignal): Promise<DockerSnapshot> {
  const response = await fetch('/api/docker/containers', {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    cache: 'no-store',
    signal,
  });
  if (!response.ok) throw new DockerApiError(response.status, response.status === 401 ? 'Token no válido' : `API Docker HTTP ${response.status}`);
  return response.json() as Promise<DockerSnapshot>;
}
