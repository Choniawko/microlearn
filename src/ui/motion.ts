import { useSyncExternalStore } from 'react';
import { useStore } from '@/app/store';

const query = '(prefers-reduced-motion: reduce)';
const subscribe = (cb: () => void) => {
  const m = matchMedia(query);
  m.addEventListener('change', cb);
  return () => m.removeEventListener('change', cb);
};

/** Ustawienie aplikacji ma pierwszeństwo przed systemowym. */
export function useReducedMotion(): boolean {
  const system = useSyncExternalStore(subscribe, () => matchMedia(query).matches);
  const setting = useStore((s) => s.settings.motion);
  return setting === 'system' ? system : setting === 'reduced';
}
