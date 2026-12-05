import { Moon, Sun } from 'lucide-react';
import type { Page } from '../../types';
import { useTheme } from '../../contexts/ThemeContext';
import { cn } from '../../lib/cn';
import { NAV_ITEMS } from './navItems';

const ITEM = 'bottom-nav-item relative flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5';

/** Navegación del Compact Mode: mismos accesos que la barra lateral + tema. */
export function BottomNav({ page, onNavigate }: { page: Page; onNavigate: (p: Page) => void }) {
  const { theme, toggle } = useTheme();
  const ThemeIcon = theme === 'dark' ? Sun : Moon;

  return (
    <nav aria-label="Principal" className="bottom-nav flex shrink-0 border-t border-line bg-card">
      {NAV_ITEMS.map(({ id, label, shortLabel, icon: Icon }) => {
        const active = page === id;
        return (
          <button
            key={id}
            type="button"
            onClick={() => onNavigate(id)}
            aria-label={label}
            aria-current={active ? 'page' : undefined}
            className={cn(ITEM, active ? 'bg-elevated text-accent' : 'text-muted')}
          >
            {active && <span className="absolute top-0 h-0.5 w-8 rounded-full bg-accent" />}
            <Icon className="h-5 w-5 shrink-0" strokeWidth={active ? 2.2 : 1.8} />
            <span className="bottom-nav-label">{shortLabel}</span>
          </button>
        );
      })}
      <button type="button" onClick={toggle} aria-label="Cambiar tema" className={cn(ITEM, 'text-muted')}>
        <ThemeIcon className="h-5 w-5 shrink-0" strokeWidth={1.8} />
        <span className="bottom-nav-label">Tema</span>
      </button>
    </nav>
  );
}
