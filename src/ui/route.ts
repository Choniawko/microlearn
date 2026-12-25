import { useSyncExternalStore } from 'react';

export const VIEWS = ['feed', 'map', 'progress', 'library'] as const;
export type View = (typeof VIEWS)[number];
const SLUG: Record<View, string> = { feed: '', map: 'mapa', progress: 'postep', library: 'biblioteka' };

const read = (): View => {
  const h = location.hash.replace(/^#\/?/, '');
  return VIEWS.find((v) => SLUG[v] === h) ?? 'feed';
};
const subscribe = (cb: () => void) => {
  window.addEventListener('hashchange', cb);
  return () => window.removeEventListener('hashchange', cb);
};
/** Adres w hashu: przycisk Wstecz działa, a statyczny hosting nie wymaga reguł przekierowań. */
export const useView = () => useSyncExternalStore(subscribe, read);
export const go = (v: View) => { if (read() !== v) location.hash = `/${SLUG[v]}`; };
