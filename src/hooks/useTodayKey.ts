import { useEffect, useState } from 'react';
import { dayKey } from '../lib/events';

/** Clave local del día actual; solo cambia al cruzar medianoche. */
export function useTodayKey(): string {
  const [key, setKey] = useState(() => dayKey(new Date()));

  useEffect(() => {
    const timer = setInterval(() => {
      const next = dayKey(new Date());
      setKey((previous) => (previous === next ? previous : next));
    }, 30_000);
    return () => clearInterval(timer);
  }, []);

  return key;
}
