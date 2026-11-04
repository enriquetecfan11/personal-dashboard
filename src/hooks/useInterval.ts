import { useEffect, useRef } from 'react';

/**
 * setInterval seguro con callback estable.
 * Punto de anclaje para futuros polls de datos vía MCP.
 */
export function useInterval(fn: () => void, ms: number | null): void {
  const ref = useRef(fn);
  useEffect(() => {
    ref.current = fn;
  });
  useEffect(() => {
    if (ms == null) return;
    const t = setInterval(() => ref.current(), ms);
    return () => clearInterval(t);
  }, [ms]);
}
