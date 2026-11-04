import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../../contexts/ThemeContext';
import { cn } from '../../lib/cn';

export function ThemeToggle() {
  const { theme, toggle } = useTheme();
  const isDark = theme === 'dark';

  return (
    <button
      type="button"
      onClick={toggle}
      title={isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
      aria-label="Cambiar tema"
      className={cn(
        'flex h-10 w-full items-center justify-center self-stretch rounded-xl px-2.5 transition-colors duration-150',
        'text-muted hover:bg-elevated hover:text-content',
      )}
    >
      <span className="relative flex h-5 w-5 items-center justify-center">
        <Sun
          className={cn(
            'animate-none absolute h-5 w-5 transition-all duration-300',
            isDark ? 'scale-100 rotate-0 opacity-100' : 'scale-50 -rotate-90 opacity-0',
          )}
          strokeWidth={1.8}
        />
        <Moon
          className={cn(
            'absolute h-5 w-5 transition-all duration-300',
            isDark ? 'scale-50 rotate-90 opacity-0' : 'scale-100 rotate-0 opacity-100',
          )}
          strokeWidth={1.8}
        />
      </span>
    </button>
  );
}
