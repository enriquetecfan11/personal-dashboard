/** Caché local en localStorage con marca de tiempo. */

export interface CacheEntry<T> {
  /** Fecha de guardado (epoch ms). */
  at: number;
  data: T;
}

const PREFIX = 'pd.cache.';

export function readCache<T>(key: string): CacheEntry<T> | null {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CacheEntry<T>;
    if (typeof parsed?.at !== 'number' || !('data' in parsed)) return null;
    return parsed;
  } catch {
    return null; // localStorage no disponible o entrada corrupta
  }
}

export function writeCache<T>(key: string, data: T): void {
  try {
    const entry: CacheEntry<T> = { at: Date.now(), data };
    localStorage.setItem(PREFIX + key, JSON.stringify(entry));
  } catch {
    /* sin persistencia disponible (modo privado / cuota): se ignora */
  }
}
