import { useSyncExternalStore } from 'react';

/**
 * Único punto de definición del Compact Mode. Depende solo del viewport: por
 * debajo de estas medidas la rejilla de escritorio del Home deja de caber.
 * El CSS no repite la consulta; cuelga de la clase `.compact` del layout.
 */
const COMPACT_QUERY = '(max-width: 1023.98px), (max-height: 640px)';

const media = window.matchMedia(COMPACT_QUERY);

function subscribe(onChange: () => void) {
  media.addEventListener('change', onChange);
  return () => media.removeEventListener('change', onChange);
}

export function useCompactMode(): boolean {
  return useSyncExternalStore(subscribe, () => media.matches);
}
