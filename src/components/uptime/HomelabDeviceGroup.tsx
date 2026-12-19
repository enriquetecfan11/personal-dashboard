import { Server, Trash2 } from 'lucide-react';
import type { HomelabApp, HomelabDevice, HomelabStatus } from '../../services/homelab';
import { HomelabAppCard } from './HomelabAppCard';

interface HomelabDeviceGroupProps {
  device: HomelabDevice;
  apps: HomelabApp[];
  statuses: Record<string, HomelabStatus>;
  draggingId: string | null;
  dropTargetId: string | null;
  onEdit: (app: HomelabApp) => void;
  onDelete: (app: HomelabApp) => void;
  onDeleteDevice: () => void;
  onDragStart: (id: string) => void;
  onDragEnd: () => void;
  onDragOverApp: (id: string) => void;
  onDropOnApp: (id: string) => void;
  onDropOnDevice: () => void;
}

export function HomelabDeviceGroup({
  device, apps, statuses, draggingId, dropTargetId,
  onEdit, onDelete, onDeleteDevice, onDragStart, onDragEnd, onDragOverApp, onDropOnApp, onDropOnDevice,
}: HomelabDeviceGroupProps) {
  return (
    <section
      className="flex flex-col gap-3"
      onDragOver={event => { event.preventDefault(); }}
      onDrop={event => { event.preventDefault(); onDropOnDevice(); }}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <Server className="h-4 w-4 shrink-0 text-accent" />
          <h2 className="truncate text-sm font-semibold">{device.name}</h2>
          {device.host && <span className="truncate text-[11px] text-muted">{device.host}</span>}
          <span className="text-[11px] text-muted">{apps.length}</span>
        </div>
        {apps.length === 0 && (
          <button type="button" onClick={onDeleteDevice} className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] text-red-400 hover:bg-elevated">
            <Trash2 className="h-3 w-3" />
            Eliminar dispositivo
          </button>
        )}
      </div>
      {apps.length === 0 ? (
        <div className={`rounded-2xl border border-dashed p-6 text-center text-xs text-muted ${dropTargetId === device.id ? 'border-accent bg-elevated' : 'border-line'}`}>
          Arrastra un servicio aquí o añade uno nuevo.
        </div>
      ) : (
        <div className="homelab-app-grid grid grid-cols-2 content-start gap-3 md:grid-cols-3 xl:grid-cols-4">
          {apps.map(app => (
            <div key={app.id} className={dropTargetId === app.id ? 'rounded-2xl ring-1 ring-accent/50' : undefined}>
              <HomelabAppCard
                app={app}
                status={statuses[app.id] ?? 'unknown'}
                dragging={draggingId === app.id}
                onEdit={() => onEdit(app)}
                onDelete={() => onDelete(app)}
                onDragStart={() => onDragStart(app.id)}
                onDragEnd={onDragEnd}
                onDragOver={() => onDragOverApp(app.id)}
                onDrop={() => onDropOnApp(app.id)}
              />
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
