import { useCallback, useEffect, useRef, useState } from 'react';
import type { RemotePayload } from '../types';
import { readCache, writeCache } from '../lib/cache';
import { useInterval } from './useInterval';

export interface RemoteData<T> {
  data: T | null;
  loading: boolean;
  error: string | null;
  updatedAt: Date | null;
  refresh: () => void;
}

interface Options<T> {
  /** Clave de caché en localStorage. Omitir para desactivar la caché. */
  cacheKey?: string;
  /** Intervalo de refresco automático (ms). */
  ttlMs: number;
  fetcher: () => Promise<RemotePayload<T>>;
}

/**
 * Datos remotos con caché local (stale-while-revalidate): la caché se pinta al
 * instante y se revalida detrás. Refresco automático por TTL y manual.
 */
export function useRemoteData<T>({ cacheKey, ttlMs, fetcher }: Options<T>): RemoteData<T> {
  const [initial] = useState(() => (cacheKey ? readCache<T>(cacheKey) : null));
  const [data, setData] = useState<T | null>(() => initial?.data ?? null);
  const [updatedAt, setUpdatedAt] = useState<Date | null>(() => (initial ? new Date(initial.at) : null));
  const [loading, setLoading] = useState(() => !initial);
  const [error, setError] = useState<string | null>(null);
  const busy = useRef(false);

  const refresh = useCallback(() => {
    if (busy.current) return;
    busy.current = true;
    setLoading(true);
    fetcher()
      .then((payload) => {
        setData(payload.data);
        setUpdatedAt(new Date());
        setError(null);
        if (cacheKey) writeCache(cacheKey, payload.data);
      })
      .catch((err: unknown) => {
        // Se conservan los datos previos (caché) y se marca el error.
        setError(err instanceof Error ? err.message : String(err));
      })
      .finally(() => {
        busy.current = false;
        setLoading(false);
      });
  }, [fetcher, cacheKey]);

  // Primera carga: solo si la caché no existe o ha caducado.
  useEffect(() => {
    if (!initial || Date.now() - initial.at > ttlMs) refresh();
  }, [refresh]); // eslint-disable-line react-hooks/exhaustive-deps

  // Refresco periódico.
  useInterval(refresh, ttlMs);

  return { data, loading, error, updatedAt, refresh };
}
