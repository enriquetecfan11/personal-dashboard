import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';

type Theme = 'dark' | 'light';

interface ThemeContextValue {
  theme: Theme;
  toggle: () => void;
}

const ThemeContext = createContext<ThemeContextValue>({ theme: 'dark', toggle: () => {} });

const STORAGE_KEY = 'dashboard-theme';

/** ?theme=light|dark en la URL tiene prioridad (útil para kiosk/demos). */
function themeFromUrl(): Theme | null {
  try {
    const t = new URLSearchParams(window.location.search).get('theme');
    if (t === 'light' || t === 'dark') return t;
  } catch {
    /* sin URL disponible */
  }
  return null;
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<Theme>(() => themeFromUrl() ?? (() => {
    try {
      return localStorage.getItem(STORAGE_KEY) === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  })());

  useEffect(() => {
    // ?theme= en la URL manda sobre el estado (kiosk) pero no se persiste
    const forced = themeFromUrl();
    if (forced && forced !== theme) {
      setTheme(forced);
      return;
    }
    document.documentElement.classList.toggle('dark', theme === 'dark');
    if (!forced) {
      try {
        localStorage.setItem(STORAGE_KEY, theme);
      } catch {
        /* almacenamiento no disponible */
      }
    }
  }, [theme]);

  const toggle = useCallback(() => setTheme((t) => (t === 'dark' ? 'light' : 'dark')), []);

  return <ThemeContext.Provider value={{ theme, toggle }}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}
