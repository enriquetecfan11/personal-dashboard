import type { ReactNode } from 'react';
import type { Page } from '../types';
import { Sidebar } from '../components/sidebar/Sidebar';

interface DashboardLayoutProps {
  page: Page;
  onNavigate: (p: Page) => void;
  children: ReactNode;
}

/** Estructura fija: sidebar estrecha + zona de contenido a pantalla completa. */
export function DashboardLayout({ page, onNavigate, children }: DashboardLayoutProps) {
  return (
    <div className="flex h-screen w-screen overflow-hidden bg-bg">
      <Sidebar page={page} onNavigate={onNavigate} />
      <main className="flex min-w-0 flex-1 flex-col">{children}</main>
    </div>
  );
}
