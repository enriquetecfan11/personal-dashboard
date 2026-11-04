import type { Page } from '../../types';
import {
  Activity,
  CalendarDays,
  Home,
  PanelsTopLeft,
  ListTodo,
  LineChart,
} from 'lucide-react';
import { cn } from '../../lib/cn';
import { ThemeToggle } from './ThemeToggle';

const NAV_ITEMS: Array<{ id: Page; label: string; icon: typeof Home }> = [
  { id: 'home', label: 'Inicio', icon: Home },
  { id: 'calendar', label: 'Calendario', icon: CalendarDays },
  { id: 'tasks', label: 'Tareas', icon: ListTodo },
  { id: 'uptime', label: 'Uptime', icon: Activity },
  { id: 'services', label: 'Servicios', icon: PanelsTopLeft },
  { id: 'tradingview', label: 'TradingView', icon: LineChart },
];

export function Sidebar({ page, onNavigate }: { page: Page; onNavigate: (p: Page) => void }) {
  return (
    <aside className="flex h-full w-16 shrink-0 flex-col items-center border-r border-line bg-card py-4">
      {/* Marca */}
      <div className="mb-4 flex h-9 w-9 items-center justify-center rounded-xl bg-accent font-bold text-white shadow-sm">
        <span className="text-sm">TC</span>
      </div>

      {/* Navegación */}
      <nav className="flex flex-1 flex-col items-center gap-2 self-stretch px-2.5">
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
          const active = page === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onNavigate(id)}
              title={label}
              aria-label={label}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'group relative flex h-10 w-full items-center justify-center rounded-xl transition-colors duration-150',
                active ? 'bg-elevated text-accent' : 'text-muted hover:bg-elevated hover:text-content',
              )}
            >
              {active && (
                <span className="absolute left-0 h-5 w-0.5 -translate-x-[7px] rounded-full bg-accent" />
              )}
              <Icon className="h-5 w-5" strokeWidth={active ? 2.2 : 1.8} />
            </button>
          );
        })}
      </nav>

      {/* Cambio de tema — abajo */}
      <ThemeToggle />
    </aside>
  );
}
