import { useState, type FormEvent } from 'react';
import { Check } from 'lucide-react';
import type { HomelabApp, HomelabDevice, HomelabIcon } from '../../services/homelab';
import { HOMELAB_ICONS, isHttpUrl } from '../../services/homelab';
import { Button } from '../ui/Button';
import { HOMELAB_ICON_LABELS } from './homelabIcons';

export interface HomelabFormValues {
  name: string;
  url: string;
  icon: HomelabIcon;
  deviceId: string;
  newDeviceName: string;
  pending: boolean;
}

const initialForm: HomelabFormValues = { name: '', url: '', icon: 'globe', deviceId: '', newDeviceName: '', pending: false };

interface HomelabServiceFormProps {
  app?: HomelabApp;
  devices: HomelabDevice[];
  onSave: (data: HomelabFormValues) => void;
  onCancel: () => void;
}

export function HomelabServiceForm({ app, devices, onSave, onCancel }: HomelabServiceFormProps) {
  const [form, setForm] = useState<HomelabFormValues>(app
    ? { name: app.name, url: app.url, icon: app.icon, deviceId: app.deviceId, newDeviceName: '', pending: app.pending }
    : { ...initialForm, deviceId: devices[0]?.id ?? '__new__' });
  const [error, setError] = useState<string | null>(null);
  const update = <K extends keyof HomelabFormValues>(key: K, value: HomelabFormValues[K]) => setForm(current => ({ ...current, [key]: value }));

  function submit(event: FormEvent) {
    event.preventDefault();
    const name = form.name.trim();
    const url = form.url.trim();
    if (!name) { setError('Indica un nombre.'); return; }
    if (!isHttpUrl(url)) { setError('La URL debe empezar por http:// o https://.'); return; }
    if (form.deviceId === '__new__' && !form.newDeviceName.trim()) { setError('Indica el nombre del dispositivo.'); return; }
    if (form.deviceId !== '__new__' && !devices.some(device => device.id === form.deviceId)) { setError('Elige un dispositivo.'); return; }
    onSave({ ...form, name, url, newDeviceName: form.newDeviceName.trim() });
  }

  return (
    <form className="space-y-4" onSubmit={submit}>
      <label className="block text-xs text-muted">Nombre
        <input required value={form.name} onChange={event => update('name', event.target.value)} className="mt-1 w-full rounded-xl border border-line bg-bg px-3 py-2.5 text-sm text-content outline-none focus:border-accent" placeholder="AgentDesk" />
      </label>
      <label className="block text-xs text-muted">URL
        <input required value={form.url} onChange={event => update('url', event.target.value)} className="mt-1 w-full rounded-xl border border-line bg-bg px-3 py-2.5 text-sm text-content outline-none focus:border-accent" placeholder="https://gitea.example.lan" />
      </label>
      <p className="text-[11px] text-muted">Puedes cambiarla más adelante a HTTPS o a un subdominio.</p>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="block text-xs text-muted">Dispositivo
          <select value={form.deviceId} onChange={event => update('deviceId', event.target.value)} className="mt-1 w-full rounded-xl border border-line bg-bg px-3 py-2.5 text-sm text-content">
            {devices.map(device => <option key={device.id} value={device.id}>{device.name}</option>)}
            <option value="__new__">Nuevo dispositivo…</option>
          </select>
        </label>
        <label className="block text-xs text-muted">Icono
          <select value={form.icon} onChange={event => update('icon', event.target.value as HomelabIcon)} className="mt-1 w-full rounded-xl border border-line bg-bg px-3 py-2.5 text-sm text-content">
            {HOMELAB_ICONS.map(icon => <option key={icon} value={icon}>{HOMELAB_ICON_LABELS[icon]}</option>)}
          </select>
        </label>
      </div>
      {form.deviceId === '__new__' && (
        <label className="block text-xs text-muted">Nombre del dispositivo
          <input required value={form.newDeviceName} onChange={event => update('newDeviceName', event.target.value)} className="mt-1 w-full rounded-xl border border-line bg-bg px-3 py-2.5 text-sm text-content outline-none focus:border-accent" placeholder="ZimaBoard 2" />
        </label>
      )}
      <label className="flex items-center gap-2 text-xs text-muted">
        <input type="checkbox" checked={form.pending} onChange={event => update('pending', event.target.checked)} className="h-4 w-4 accent-[var(--accent)]" />
        Pendiente de instalar
      </label>
      {error && <p className="text-xs text-red-400">{error}</p>}
      <div className="flex justify-end gap-2 pt-2">
        <Button onClick={onCancel}>Cancelar</Button>
        <Button variant="primary" type="submit"><Check className="h-3.5 w-3.5" />Guardar servicio</Button>
      </div>
    </form>
  );
}
