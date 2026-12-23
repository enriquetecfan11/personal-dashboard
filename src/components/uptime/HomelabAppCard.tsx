import { ExternalLink, GripVertical, Pencil, Trash2 } from 'lucide-react';
import type { HomelabApp, HomelabStatus } from '../../services/homelab';
import { shortUrl } from '../../services/homelab';
import { cn } from '../../lib/cn';
import { HomelabAppIcon } from './homelabIcons';

const STATUS_META: Record<HomelabStatus, { label: string; color: string }> = {
  online: { label: 'En línea', color: '#22c55e' },
  offline: { label: 'Fuera de línea', color: '#ef4444' },
  pending: { label: 'Pendiente', color: '#f59e0b' },
  unknown: { label: 'Comprobando', color: '#64748b' },
};

interface HomelabAppCardProps {
  app: HomelabApp;
  status: HomelabStatus;
  dragging: boolean;
  onEdit: () => void;
  onDelete: () => void;
  onDragStart: () => void;
  onDragEnd: () => void;
  onDragOver: () => void;
  onDrop: () => void;
}

export function HomelabAppCard({ app, status, dragging, onEdit, onDelete, onDragStart, onDragEnd, onDragOver, onDrop }: HomelabAppCardProps) {
  const meta = STATUS_META[status];
  const pending = status === 'pending';

  return (
    <article
      draggable
      onDragStart={event => {
        event.dataTransfer.effectAllowed = 'move';
        event.dataTransfer.setData('text/plain', app.id);
        onDragStart();
      }}
      onDragEnd={onDragEnd}
      onDragOver={event => { event.preventDefault(); event.dataTransfer.dropEffect = 'move'; onDragOver(); }}
      onDrop={event => { event.preventDefault(); event.stopPropagation(); onDrop(); }}
      className={cn(
        'homelab-app-card group relative flex min-w-0 flex-col gap-2 rounded-xl border border-line bg-card p-3 transition-colors hover:border-accent/40 hover:bg-elevated',
        dragging && 'opacity-50',
        pending && 'opacity-90',
      )}
    >
        <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <HomelabAppIcon icon={app.icon} name={app.name} />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span title={meta.label} className={cn('h-2 w-2 shrink-0 rounded-full', status === 'unknown' && 'pulse-dot')} style={{ backgroundColor: meta.color }} />
              <h3 className="truncate text-sm font-semibold">{app.name}</h3>
            </div>
            <p className="mt-1 truncate pl-4 text-[11px] text-muted" title={app.url}>{shortUrl(app.url)}</p>
          </div>
        </div>
        <span className="mt-0.5 cursor-grab text-muted active:cursor-grabbing" aria-hidden="true">
          <GripVertical className="h-4 w-4" />
        </span>
      </div>
      <div className="flex items-center gap-2">
        <a
          href={app.url}
          target="_blank"
          rel="noopener noreferrer"
          draggable={false}
          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-accent px-2.5 py-1.5 text-[11px] font-semibold text-white transition-opacity hover:opacity-90"
        >
          <ExternalLink className="h-3.5 w-3.5" />
          Abrir
        </a>
        <button type="button" onClick={onEdit} aria-label={`Editar ${app.name}`} className="inline-flex items-center justify-center rounded-xl border border-line px-2.5 py-2 text-muted hover:bg-elevated hover:text-content">
          <Pencil className="h-3.5 w-3.5" />
        </button>
        <button type="button" onClick={onDelete} aria-label={`Eliminar ${app.name}`} className="inline-flex items-center justify-center rounded-xl border border-line px-2.5 py-2 text-red-400 hover:bg-elevated hover:text-red-500">
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
      <p className={cn('text-[10px]', pending ? 'text-amber-500' : 'text-muted')}>{meta.label}</p>
    </article>
  );
}
