import { Box, Database, GitBranch, Globe, Home, LayoutDashboard, Bot, Server } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { HomelabBrandIcon, HomelabGenericIcon, HomelabIcon } from '../../services/homelab';
import { isBrandIcon } from '../../services/homelab';
import { cn } from '../../lib/cn';

export const HOMELAB_BRAND_SRC: Record<HomelabBrandIcon, string> = {
  openmediavault: '/icons/homelab/openmediavault.svg',
  agentdesk: '/icons/homelab/agentdesk.svg',
  gitea: '/icons/homelab/gitea.svg',
  'personal-dashboard': '/icons/homelab/personal-dashboard.svg',
  vaultwarden: '/icons/homelab/vaultwarden.svg',
  n8n: '/icons/homelab/n8n.svg',
  zennotes: '/icons/homelab/zennotes.png',
};

const GENERIC_ICON_MAP: Record<HomelabGenericIcon, LucideIcon> = {
  bot: Bot,
  layout: LayoutDashboard,
  git: GitBranch,
  server: Server,
  globe: Globe,
  database: Database,
  box: Box,
  home: Home,
};

export const HOMELAB_ICON_LABELS: Record<HomelabIcon, string> = {
  openmediavault: 'OpenMediaVault',
  agentdesk: 'AgentDesk',
  gitea: 'Gitea',
  'personal-dashboard': 'Personal Dashboard',
  vaultwarden: 'Vaultwarden',
  n8n: 'n8n',
  zennotes: 'ZenNotes',
  bot: 'Agente',
  layout: 'Dashboard',
  git: 'Git',
  server: 'Servidor',
  globe: 'Web',
  database: 'Datos',
  box: 'Contenedor',
  home: 'Casa',
};

export function HomelabAppIcon({ icon, name, className }: { icon: HomelabIcon; name: string; className?: string }) {
  if (isBrandIcon(icon)) {
    return (
      <span className={cn('flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white', className)}>
        <img src={HOMELAB_BRAND_SRC[icon]} alt="" title={name} className="h-full w-full object-contain p-1" draggable={false} />
      </span>
    );
  }

  const Icon = GENERIC_ICON_MAP[icon];
  return (
    <span className={cn('flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent/10 text-accent', className)}>
      <Icon className="h-5 w-5" strokeWidth={1.8} />
    </span>
  );
}
