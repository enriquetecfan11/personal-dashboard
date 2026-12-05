import type { ReactNode } from 'react';
import type { Page } from '../types';
import { Sidebar } from '../components/sidebar/Sidebar';
import { BottomNav } from '../components/sidebar/BottomNav';
import { useCompactMode } from '../hooks/useCompactMode';
import { cn } from '../lib/cn';

interface DashboardLayoutProps {
  page: Page;
  onNavigate: (p: Page) => void;
  children: ReactNode;
}

/**
 * Escritorio: sidebar estrecha + contenido. Compacto: contenido + barra inferior.
 * `<main>` conserva su posición para no remontar la página al redimensionar.
 */
export function DashboardLayout({ page, onNavigate, children }: DashboardLayoutProps) {
  const compact = useCompactMode();

  return (
    <div className={cn('flex h-screen w-screen overflow-hidden bg-bg', compact && 'compact flex-col')}>
      {!compact && <Sidebar page={page} onNavigate={onNavigate} />}
      <main className="flex min-h-0 min-w-0 flex-1 flex-col">{children}</main>
      {compact && <BottomNav page={page} onNavigate={onNavigate} />}
    </div>
  );
}
