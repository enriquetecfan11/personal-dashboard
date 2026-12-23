import { useCallback, useEffect, useRef, useState } from 'react';
import { Activity, Plus, Server } from 'lucide-react';
import {
  appsForDevice,
  loadHomelab,
  fetchHomelabConfig,
  moveApp,
  newId,
  pingHomelabUrl,
  saveHomelab,
  saveHomelabConfig,
  statusFromReachability,
  type HomelabApp,
  type HomelabConfig,
  type HomelabStatus,
} from '../services/homelab';
import { Button } from '../components/ui/Button';
import { HomelabDeviceGroup } from '../components/uptime/HomelabDeviceGroup';
import { HomelabModal } from '../components/uptime/HomelabModal';
import { HomelabServiceForm, type HomelabFormValues } from '../components/uptime/HomelabServiceForm';
import { DockerContainers } from '../components/uptime/DockerContainers';
import { ProxmoxHealth } from '../components/uptime/ProxmoxHealth';

const CHECK_INTERVAL_MS = 30_000;

export function UptimePage() {
  const [{ config: initialConfig, storageError: initialError }] = useState(loadHomelab);
  const [config, setConfig] = useState<HomelabConfig>(initialConfig);
  const [storageError, setStorageError] = useState<string | null>(initialError);
  const [statuses, setStatuses] = useState<Record<string, HomelabStatus>>(() => Object.fromEntries(initialConfig.apps.map(app => [app.id, app.pending ? 'pending' : 'unknown'])));
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<HomelabApp | null>(null);
  const [checking, setChecking] = useState(false);
  const [backendLoaded, setBackendLoaded] = useState(false);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dropTargetId, setDropTargetId] = useState<string | null>(null);
  const configRef = useRef(config);
  const inFlight = useRef(false);
  configRef.current = config;

  const persist = useCallback((next: HomelabConfig) => {
    setConfig(next);
    setStorageError(saveHomelab(next));
    void saveHomelabConfig(next).catch(error => setStorageError(error instanceof Error ? error.message : 'No se pudo guardar Homelab en el servidor.'));
  }, []);

  useEffect(() => {
    let active = true;
    void fetchHomelabConfig().then(async remote => {
      if (!active) return;
      if (remote) {
        setConfig(remote);
        setStorageError(saveHomelab(remote));
      } else {
        await saveHomelabConfig(configRef.current);
      }
    }).catch(error => {
      if (active) setStorageError(error instanceof Error ? `Backend de Homelab: ${error.message}` : 'No se pudo cargar Homelab desde el servidor.');
    }).finally(() => {
      if (active) setBackendLoaded(true);
    });
    return () => { active = false; };
  }, []);

  const runChecks = useCallback(async (apps: HomelabApp[]) => {
    if (inFlight.current || apps.length === 0) return;
    inFlight.current = true;
    setChecking(true);
    try {
      const results = await Promise.all(apps.map(async app => [app.id, await pingHomelabUrl(app.url)] as const));
      const reachable = new Map(results);
      setStatuses(current => {
        const next = { ...current };
        for (const app of apps) next[app.id] = statusFromReachability(app, reachable.get(app.id) === true);
        return next;
      });
      const installed = apps.filter(app => app.pending && reachable.get(app.id) === true);
      if (installed.length) {
        persist({
          ...configRef.current,
          apps: configRef.current.apps.map(app => installed.some(item => item.id === app.id) ? { ...app, pending: false } : app),
        });
      }
    } finally {
      inFlight.current = false;
      setChecking(false);
    }
  }, [persist]);

  useEffect(() => {
    if (!backendLoaded) return;
    void runChecks(config.apps);
    const timer = window.setInterval(() => { void runChecks(configRef.current.apps); }, CHECK_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [backendLoaded, config.apps, runChecks]);

  function resolveDevice(data: HomelabFormValues, current: HomelabConfig): { config: HomelabConfig; deviceId: string } {
    if (data.deviceId !== '__new__') return { config: current, deviceId: data.deviceId };
    const device = { id: newId('device'), name: data.newDeviceName };
    return { config: { ...current, devices: [...current.devices, device] }, deviceId: device.id };
  }

  function saveForm(data: HomelabFormValues, target?: HomelabApp) {
    const resolved = resolveDevice(data, config);
    if (target) {
      persist({
        ...resolved.config,
        apps: resolved.config.apps.map(app => app.id === target.id ? { ...app, name: data.name, url: data.url, icon: data.icon, deviceId: resolved.deviceId, pending: data.pending } : app),
      });
      setStatuses(current => ({ ...current, [target.id]: data.pending ? 'pending' : 'unknown' }));
    } else {
      persist({
        ...resolved.config,
        apps: [...resolved.config.apps, { id: newId('app'), name: data.name, url: data.url, icon: data.icon, deviceId: resolved.deviceId, pending: data.pending }],
      });
    }
    setAdding(false);
    setEditing(null);
  }

  function deleteApp(app: HomelabApp) {
    persist({ ...config, apps: config.apps.filter(item => item.id !== app.id) });
    setStatuses(current => {
      const next = { ...current };
      delete next[app.id];
      return next;
    });
  }

  function deleteDevice(deviceId: string) {
    if (config.apps.some(app => app.deviceId === deviceId)) return;
    persist({ ...config, devices: config.devices.filter(device => device.id !== deviceId) });
  }

  function finishDrop(targetDeviceId: string, beforeAppId: string | null) {
    if (!draggingId) return;
    persist(moveApp(config, draggingId, targetDeviceId, beforeAppId));
    setDraggingId(null);
    setDropTargetId(null);
  }

  const empty = config.devices.length === 0 && config.apps.length === 0;

  return (
    <div className="page flex h-full min-h-0 flex-col gap-5 overflow-y-auto p-6 scroll-slim">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Homelab</h1>
          <p className="mt-1 text-xs text-muted">Acceso rápido a las aplicaciones de tu infraestructura</p>
        </div>
        <div className="flex gap-2">
          <Button onClick={() => { void runChecks(config.apps); }} disabled={checking || config.apps.length === 0}>
            <Activity className={`h-3.5 w-3.5 ${checking ? 'animate-pulse' : ''}`} />
            {checking ? 'Comprobando…' : 'Comprobar'}
          </Button>
          <Button variant="primary" onClick={() => setAdding(true)}>
            <Plus className="h-3.5 w-3.5" />
            Añadir servicio
          </Button>
        </div>
      </header>

      {storageError && <p className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-3 text-xs text-amber-500">{storageError}</p>}

      <ProxmoxHealth />

      {empty ? (
        <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-line p-8 text-center">
          <Server className="mb-3 h-7 w-7 text-muted" />
          <p className="text-sm font-medium">Aún no hay servicios</p>
          <p className="mt-1 max-w-md text-xs text-muted">Añade una aplicación y agrúpala por dispositivo para abrirla desde esta cuadrícula.</p>
          <Button variant="primary" className="mt-4" onClick={() => setAdding(true)}><Plus className="h-3.5 w-3.5" />Añadir primer servicio</Button>
        </div>
      ) : (
        <div className="flex flex-col gap-6">
          {config.devices.map(device => (
            <HomelabDeviceGroup
              key={device.id}
              device={device}
              apps={appsForDevice(config, device.id)}
              statuses={statuses}
              draggingId={draggingId}
              dropTargetId={dropTargetId}
              onEdit={setEditing}
              onDelete={deleteApp}
              onDeleteDevice={() => deleteDevice(device.id)}
              onDragStart={setDraggingId}
              onDragEnd={() => { setDraggingId(null); setDropTargetId(null); }}
              onDragOverApp={setDropTargetId}
              onDropOnApp={appId => {
                const target = config.apps.find(app => app.id === appId);
                if (target) finishDrop(target.deviceId, appId);
              }}
              onDropOnDevice={() => finishDrop(device.id, null)}
            />
          ))}
        </div>
      )}

      <DockerContainers />

      <p className="text-[11px] text-muted">Configuración persistida en el servidor y sincronizada entre navegadores. Los invitados LXC/VM se muestran bajo Proxmox; las apps se pueden editar y reordenar.</p>

      {adding && (
        <HomelabModal title="Añadir servicio" onClose={() => setAdding(false)}>
          <HomelabServiceForm devices={config.devices} onSave={data => saveForm(data)} onCancel={() => setAdding(false)} />
        </HomelabModal>
      )}
      {editing && (
        <HomelabModal title="Editar servicio" onClose={() => setEditing(null)}>
          <HomelabServiceForm app={editing} devices={config.devices} onSave={data => saveForm(data, editing)} onCancel={() => setEditing(null)} />
        </HomelabModal>
      )}
    </div>
  );
}
