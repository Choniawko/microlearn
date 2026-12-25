import { useEffect, useSyncExternalStore } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import type { EnergyMode } from '@/domain/schemas';
import { Feed } from '@/ui/feed/Feed';
import { Icon } from '@/ui/kit';
import { MODE_LABEL } from '@/ui/labels';
import { useReducedMotion } from '@/ui/motion';
import { go, useView, VIEWS, type View } from '@/ui/route';
import { LibraryView } from '@/ui/views/Library';
import { MapView } from '@/ui/views/Map';
import { ProgressView } from '@/ui/views/Progress';
import { useStore } from './store';

const NAV: Record<View, string> = { feed: 'Strumień', map: 'Mapa', progress: 'Postęp', library: 'Biblioteka' };
const MODES: EnergyMode[] = ['passive', 'active', 'deep'];

const darkQuery = '(prefers-color-scheme: dark)';
const useSystemDark = () => useSyncExternalStore(
  (cb) => { const m = matchMedia(darkQuery); m.addEventListener('change', cb); return () => m.removeEventListener('change', cb); },
  () => matchMedia(darkQuery).matches,
);

function EnergySwitch() {
  const mode = useStore((s) => s.settings.mode);
  const setMode = useStore((s) => s.setMode);
  return (
    <div role="group" aria-label="Poziom energii" className="pointer-events-auto flex gap-0.5 rounded-full bg-raised p-1 shadow-[0_1px_0_var(--line)]">
      {MODES.map((m, i) => (
        <button key={m} type="button" aria-pressed={m === mode} aria-label={`${MODE_LABEL[m]} energia`} onClick={() => setMode(m)}
          className={`flex h-10 items-center gap-1.5 rounded-full px-3 text-[14px] font-semibold ${m === mode ? 'bg-ink text-ground' : ''}`}>
          <svg width="15" height="13" viewBox="0 0 15 13" aria-hidden>{[0, 1, 2].map((b) => <rect key={b} x={b * 5} y={9 - b * 4} width="4" height={4 + b * 4} rx="1" fill="currentColor" opacity={b <= i ? 1 : 0.28} />)}</svg>
          {MODE_LABEL[m]}
        </button>
      ))}
    </div>
  );
}

function Toast() {
  const notice = useStore((s) => s.notice);
  const persistent = useStore((s) => s.persistent);
  const notify = useStore((s) => s.notify);
  const { needRefresh: [stale, setStale], updateServiceWorker } = useRegisterSW();
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => notify(undefined), 4000);
    return () => clearTimeout(t);
  }, [notice, notify]);
  const box = 'pop pointer-events-auto flex items-center gap-3 rounded-2xl bg-ink px-4 py-3 text-[15px] font-semibold text-ground';
  return (
    <div className="pointer-events-none absolute inset-x-3 bottom-32 z-30 flex flex-col items-center gap-2" role="status">
      {!persistent && <p className={box}>Przeglądarka blokuje zapis danych. Postęp zniknie po zamknięciu aplikacji.</p>}
      {notice && <p className={box}>{notice}</p>}
      {stale && <p className={box}>Jest nowa wersja aplikacji.
        <button type="button" className="min-h-11 px-1 underline underline-offset-4" onClick={() => void updateServiceWorker(true)}>Odśwież</button>
        <button type="button" className="min-h-11 px-1" onClick={() => setStale(false)}>Później</button></p>}
    </div>
  );
}

export function App() {
  const ready = useStore((s) => s.ready);
  const theme = useStore((s) => s.settings.theme);
  const palette = useStore((s) => {
    const card = s.lib.cards.get(s.feed[s.index]?.cardId ?? '');
    return s.lib.domains.find((d) => d.id === s.lib.concepts.get(card?.concepts[0] ?? '')?.domain)?.palette ?? 'teal';
  });
  const reduced = useReducedMotion();
  const systemDark = useSystemDark();
  const view = useView();
  const dark = theme === 'system' ? systemDark : theme === 'dark';
  const chrome = view === 'feed' ? palette : 'slate';

  useEffect(() => { void useStore.getState().init(); }, []);
  useEffect(() => { document.documentElement.dataset['motion'] = reduced ? 'reduced' : 'full'; }, [reduced]);
  useEffect(() => {
    document.documentElement.dataset['theme'] = dark ? 'dark' : 'light';
    const shell = document.getElementById('shell');
    if (shell) document.querySelector('meta[name="theme-color"]')?.setAttribute('content', getComputedStyle(shell).getPropertyValue('--ground').trim());
  }, [dark, chrome]);
  useEffect(() => {
    // Prośba o trwały magazyn dopiero po pierwszym dowodzie użycia, aby nie pytać na starcie.
    const t = setTimeout(() => void navigator.storage?.persist?.().catch(() => false), 60_000);
    return () => clearTimeout(t);
  }, []);

  return (
    <div id="shell" data-palette={chrome} className="chrome relative flex h-full flex-col overflow-hidden lg:flex-row-reverse">
      <main className="relative min-h-0 flex-1">
        {ready && <div className={`absolute inset-0 ${view === 'feed' ? '' : 'invisible'}`} inert={view !== 'feed'}><Feed active={view === 'feed'} /></div>}
        {ready && view === 'feed' && (
          <header className="pointer-events-none absolute inset-x-0 top-0 z-10 flex justify-center pt-[calc(6px+env(safe-area-inset-top))]"><EnergySwitch /></header>
        )}
        {ready && view !== 'feed' && (
          <div className="absolute inset-0 z-10 bg-ground" data-testid={`view-${view}`}>
            {view === 'map' ? <MapView /> : view === 'progress' ? <ProgressView /> : <LibraryView />}
          </div>
        )}
      </main>
      <nav aria-label="Główna nawigacja" className="flex shrink-0 justify-center gap-1 px-2 pt-0.5 pb-[max(4px,env(safe-area-inset-bottom))] lg:w-28 lg:flex-col lg:justify-start lg:gap-2 lg:border-r-2 lg:border-(--line) lg:pt-6">
        {VIEWS.map((v) => (
          <button key={v} type="button" onClick={() => go(v)} aria-current={v === view ? 'page' : undefined}
            className={`flex min-h-12 flex-1 items-center justify-center gap-1.5 rounded-xl text-[13px] font-semibold max-sm:flex-col max-sm:gap-0 lg:min-h-18 lg:flex-none lg:flex-col ${v === view ? '' : 'opacity-65'}`}>
            <Icon name={v} size={21} /><span className={v === view ? 'underline decoration-2 underline-offset-4' : ''}>{NAV[v]}</span>
          </button>
        ))}
      </nav>
      <Toast />
    </div>
  );
}
