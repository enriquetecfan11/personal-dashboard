import { useEffect, useState, type FormEvent } from 'react';
import { Brain, Bot, Check, ExternalLink, Globe2, Link as LinkIcon, LockKeyhole, Pencil, Plus, Trash2, X } from 'lucide-react';
import type { ServiceLink, ServiceLinkAccess, ServiceLinkIcon } from '../types';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Card } from '../components/ui/Card';

const STORAGE_KEY = 'personal-dashboard:service-links';
const AGENT_DESK_URL = 'https://mara-core.bombay-pomano.ts.net:10000/';
const HINDSIGHT_URL = 'https://mara-core.bombay-pomano.ts.net:8443/';

const DEFAULT_LINKS: ServiceLink[] = [
  { id: 'agent-desk', name: 'Agent Desk', description: 'Centro de operaciones para tus agentes y tareas.', url: AGENT_DESK_URL, icon: 'bot', access: 'public', enabled: true },
  { id: 'hindsight', name: 'Hindsight', description: 'Memoria y contexto para tus agentes.', url: HINDSIGHT_URL, icon: 'brain', access: 'private', enabled: true },
];

const ICONS: Record<ServiceLinkIcon, typeof Bot> = { bot: Bot, brain: Brain, link: LinkIcon };
const initialForm = { name: '', description: '', url: '', icon: 'link' as ServiceLinkIcon, access: 'public' as ServiceLinkAccess, enabled: true };

function loadLinks(): ServiceLink[] {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (!stored) {
      saveLinks(DEFAULT_LINKS);
      return DEFAULT_LINKS;
    }
    const parsed = JSON.parse(stored) as unknown;
    if (!Array.isArray(parsed)) return DEFAULT_LINKS;
    const valid = parsed.filter((item): item is ServiceLink => {
      if (!item || typeof item !== 'object') return false;
      const value = item as Partial<ServiceLink>;
      return typeof value.id === 'string' && typeof value.name === 'string' && typeof value.description === 'string' && typeof value.url === 'string' && (value.icon === 'bot' || value.icon === 'brain' || value.icon === 'link') && (value.access === undefined || value.access === 'public' || value.access === 'private') && typeof value.enabled === 'boolean';
    }).map(value => ({ ...value, access: value.access ?? 'public' }));
    if (!valid.length) return DEFAULT_LINKS;
    const migrated = valid.map(link => {
      const builtin = DEFAULT_LINKS.find(defaultLink => defaultLink.id === link.id);
      return builtin ? { ...link, url: builtin.url, access: builtin.access, enabled: builtin.enabled, description: builtin.description } : link;
    });
    saveLinks(migrated);
    return migrated;
  } catch {
    return DEFAULT_LINKS;
  }
}

function saveLinks(links: ServiceLink[]) {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(links));
}

function Modal({ title, children, onClose }: { title: string; children: React.ReactNode; onClose: () => void }) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
    <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-line bg-card p-5 shadow-2xl">
      <div className="mb-5 flex items-center justify-between"><h2 className="text-base font-semibold">{title}</h2><button type="button" onClick={onClose} className="rounded-lg p-1.5 text-muted hover:bg-elevated hover:text-content" aria-label="Cerrar"><X className="h-4 w-4" /></button></div>
      {children}
    </div>
  </div>;
}

function LinkForm({ link, onSave, onCancel }: { link?: ServiceLink; onSave: (data: typeof initialForm) => void; onCancel: () => void }) {
  const [form, setForm] = useState(link ? { name: link.name, description: link.description, url: link.url, icon: link.icon, access: link.access, enabled: link.enabled } : initialForm);
  const update = (key: keyof typeof initialForm, value: string | boolean) => setForm(current => ({ ...current, [key]: value }));
  return <form className="space-y-4" onSubmit={(event: FormEvent) => { event.preventDefault(); onSave(form); }}>
    <label className="block text-xs text-muted">Nombre<input required value={form.name} onChange={event => update('name', event.target.value)} className="mt-1 w-full rounded-xl border border-line bg-bg px-3 py-2.5 text-sm text-content outline-none focus:border-accent" placeholder="Mi servicio" /></label>
    <label className="block text-xs text-muted">Descripción<input required value={form.description} onChange={event => update('description', event.target.value)} className="mt-1 w-full rounded-xl border border-line bg-bg px-3 py-2.5 text-sm text-content outline-none focus:border-accent" placeholder="Qué puedes hacer aquí" /></label>
    <label className="block text-xs text-muted">URL<input required type="url" value={form.url} onChange={event => update('url', event.target.value)} className="mt-1 w-full rounded-xl border border-line bg-bg px-3 py-2.5 text-sm text-content outline-none focus:border-accent" placeholder="https://example.com" /></label>
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3"><label className="block text-xs text-muted">Icono<select value={form.icon} onChange={event => update('icon', event.target.value as ServiceLinkIcon)} className="mt-1 w-full rounded-xl border border-line bg-bg px-3 py-2.5 text-sm text-content"><option value="link">Enlace</option><option value="bot">Bot</option><option value="brain">Memoria</option></select></label><label className="block text-xs text-muted">Acceso<select value={form.access} onChange={event => update('access', event.target.value as ServiceLinkAccess)} className="mt-1 w-full rounded-xl border border-line bg-bg px-3 py-2.5 text-sm text-content"><option value="public">Público</option><option value="private">Privado</option></select></label><label className="flex items-center gap-2 self-end pb-3 text-xs text-muted"><input type="checkbox" checked={form.enabled} onChange={event => update('enabled', event.target.checked)} className="h-4 w-4 accent-[var(--accent)]" /> Disponible</label></div>
    <div className="flex justify-end gap-2 pt-2"><Button onClick={onCancel}>Cancelar</Button><Button variant="primary" type="submit"><Check className="h-3.5 w-3.5" />Guardar enlace</Button></div>
  </form>;
}

function ServiceIcon({ icon }: { icon: ServiceLinkIcon }) {
  const Icon = ICONS[icon];
  return <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent/10 text-accent"><Icon className="h-5 w-5" strokeWidth={1.8} /></div>;
}

function AccessBadge({ access }: { access: ServiceLinkAccess }) {
  const Icon = access === 'public' ? Globe2 : LockKeyhole;
  return <span className="inline-flex items-center gap-1 text-[10px] text-muted" title={access === 'public' ? 'Acceso público mediante Tailscale Funnel' : 'Acceso privado mediante Tailscale Serve'}><Icon className="h-3 w-3" />{access === 'public' ? 'Público' : 'Privado'}</span>;
}

export function ServicesPage() {
  const [links, setLinks] = useState<ServiceLink[]>(loadLinks);
  const [editing, setEditing] = useState<ServiceLink | null>(null);
  const [adding, setAdding] = useState(false);

  function persist(updated: ServiceLink[]) { setLinks(updated); saveLinks(updated); }
  function saveForm(data: typeof initialForm, target?: ServiceLink) {
    if (target) persist(links.map(link => link.id === target.id ? { ...target, ...data } : link));
    else persist([...links, { id: `service-${Date.now()}`, ...data }]);
    setAdding(false); setEditing(null);
  }
  function deleteLink(id: string) { persist(links.filter(link => link.id !== id)); }

  return <div className="page flex h-full min-h-0 flex-col gap-5 overflow-y-auto p-6 scroll-slim">
    <header className="flex flex-wrap items-start justify-between gap-3"><div><h1 className="text-xl font-semibold tracking-tight">Servicios</h1><p className="mt-1 text-xs text-muted">Accesos rápidos a tus herramientas y servicios</p></div><Button variant="primary" onClick={() => setAdding(true)}><Plus className="h-3.5 w-3.5" />Añadir servicio</Button></header>
    <div className="grid grid-cols-1 content-start gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {links.map(link => <Card key={link.id} className={`flex flex-col p-5 ${!link.enabled ? 'opacity-75' : ''}`}><div className="flex items-start justify-between gap-3"><ServiceIcon icon={link.icon} /><div className="flex flex-col items-end gap-1"><Badge variant={link.enabled ? 'green' : 'amber'}>{link.enabled ? 'Disponible' : 'Próximamente'}</Badge><AccessBadge access={link.access} /></div></div><h2 className="mt-4 text-base font-semibold">{link.name}</h2><p className="mt-1 min-h-10 text-xs leading-5 text-muted">{link.description}</p><p className="mt-3 truncate text-[10px] text-muted" title={link.url}>{link.url}</p><div className="mt-5 flex items-center gap-2"><a href={link.enabled ? link.url : undefined} target="_blank" rel="noopener noreferrer" aria-disabled={!link.enabled} onClick={event => { if (!link.enabled) event.preventDefault(); }} className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition-colors ${link.enabled ? 'bg-accent text-white hover:opacity-90' : 'cursor-not-allowed bg-elevated text-muted'}`}><ExternalLink className="h-3.5 w-3.5" />{link.enabled ? 'Acceder' : 'Próximamente'}</a><Button aria-label={`Editar ${link.name}`} onClick={() => setEditing(link)}><Pencil className="h-3.5 w-3.5" /></Button><Button aria-label={`Eliminar ${link.name}`} onClick={() => deleteLink(link.id)} className="text-red-400 hover:text-red-500"><Trash2 className="h-3.5 w-3.5" /></Button></div></Card>)}
    </div>
    <p className="text-[11px] text-muted">La configuración de estos accesos se guarda únicamente en este navegador.</p>
    {adding && <Modal title="Añadir servicio" onClose={() => setAdding(false)}><LinkForm onSave={data => saveForm(data)} onCancel={() => setAdding(false)} /></Modal>}
    {editing && <Modal title="Editar servicio" onClose={() => setEditing(null)}><LinkForm link={editing} onSave={data => saveForm(data, editing)} onCancel={() => setEditing(null)} /></Modal>}
  </div>;
}
