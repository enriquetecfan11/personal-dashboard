import { useCallback, useEffect, useState } from 'react';
import { Activity, RefreshCw, ServerCrash } from 'lucide-react';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';

interface ProxmoxGuestHealth {
  vmid: number;
  name: string;
  type: 'lxc' | 'qemu';
  status: string;
  ip: string | null;
}

interface ProxmoxInventory {
  guests: ProxmoxGuestHealth[];
  collectedAt: string;
}

const GUEST_IDS = [100, 101, 102, 103, 104, 105];

export function ProxmoxHealth() {
  const [inventory, setInventory] = useState<ProxmoxInventory | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/proxmox/inventory', { cache: 'no-store' });
      const payload = await response.json() as ProxmoxInventory & { error?: string };
      if (!response.ok) throw new Error(payload.error === 'proxmox_token_missing'
        ? 'Configura un token de Proxmox de solo lectura en el .env del servidor.'
        : `API Proxmox HTTP ${response.status}${payload.error ? ` (${payload.error})` : ''}`);
      setInventory(payload);
      setError(null);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'No se pudo consultar la salud de los LXC.');
    } finally { setLoading(false); }
  }, []);

  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => { void refresh(); }, 30_000);
    return () => window.clearInterval(timer);
  }, [refresh]);

  const guests = GUEST_IDS.map(id => inventory?.guests.find(guest => guest.vmid === id));

  return <section className="flex flex-col gap-2">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div>
        <h2 className="flex items-center gap-2 text-sm font-semibold"><Activity className="h-4 w-4 text-accent" />Salud de LXC · Proxmox</h2>
        <p className="mt-0.5 text-[10px] text-muted">Solo estado e IP confirmada · sin métricas de recursos</p>
      </div>
      <Button onClick={() => { void refresh(); }} disabled={loading}><RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />Actualizar</Button>
    </div>
    {error ? <Card className="flex items-center gap-2 p-3 text-xs text-muted"><ServerCrash className="h-4 w-4 shrink-0 text-amber-500" />{error}</Card> : inventory && <div className="grid grid-cols-2 gap-2 md:grid-cols-3">
      {GUEST_IDS.map((vmid, index) => {
        const guest = guests[index];
        const running = guest?.status === 'running';
        return <Card key={vmid} className="flex min-w-0 items-center gap-2 p-2.5">
          <span className={`h-2 w-2 shrink-0 rounded-full ${running ? 'bg-green-500' : guest ? 'bg-red-500' : 'bg-muted'}`} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[11px] font-semibold">{guest?.name || ({ 100: 'Minecraft', 101: 'llama.cpp', 102: 'Open WebUI', 103: 'Ollama', 104: 'Hermes', 105: 'Hindsight' } as Record<number, string>)[vmid]}</p>
            <p className="truncate text-[10px] text-muted">{vmid === 105 ? `IP ${guest?.ip || 'sin confirmar'}` : guest?.ip || `LXC ${vmid}`}</p>
          </div>
          <Badge variant={running ? 'green' : guest ? 'red' : 'neutral'}>{guest?.status || 'no listado'}</Badge>
        </Card>;
      })}
    </div>}
    {inventory && inventory.guests.length === 0 && <p className="text-[10px] text-amber-500">Proxmox no devuelve los LXC al token. Concede el rol PVEAuditor al token en la ruta / para leer su salud.</p>}
    {inventory && <p className="text-[10px] text-muted">Actualizado {new Date(inventory.collectedAt).toLocaleTimeString()}</p>}
  </section>;
}
