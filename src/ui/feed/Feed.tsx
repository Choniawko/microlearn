import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import { useStore } from '@/app/store';
import { useReducedMotion } from '../motion';
import { Icon } from '../kit';
import { CardView } from './CardView';

/** Krótszy pobyt to przewinięcie, a nie kontakt z treścią. */
const MIN_VIEW_MS = 1200;

/** Mierzy czas, w którym karta jest naprawdę widoczna. Zapis następuje przy zmianie karty i przy ukryciu aplikacji. */
function useDwell(cardId: string | undefined, active: boolean) {
  useEffect(() => {
    if (!cardId || !active) return;
    let start: number | undefined = document.visibilityState === 'visible' ? performance.now() : undefined;
    const flush = () => {
      if (start === undefined) return;
      const dwellMs = Math.round(performance.now() - start);
      start = undefined;
      const { record, settings } = useStore.getState();
      if (dwellMs >= MIN_VIEW_MS) record({ type: 'view', cardId, dwellMs, mode: settings.mode });
    };
    const onVisibility = () => { if (document.visibilityState === 'hidden') flush(); else start = performance.now(); };
    document.addEventListener('visibilitychange', onVisibility);
    return () => { document.removeEventListener('visibilitychange', onVisibility); flush(); };
  }, [cardId, active]);
}

export function Feed({ active }: { active: boolean }) {
  const feed = useStore((s) => s.feed);
  const index = useStore((s) => s.index);
  const jump = useStore((s) => s.jump);
  const lib = useStore((s) => s.lib);
  const visit = useStore((s) => s.visit);
  const reduced = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const indexRef = useRef(index);
  useEffect(() => { indexRef.current = index; }, [index]);
  useDwell(feed[index]?.cardId, active);

  const scrollTo = useCallback((i: number, behavior: ScrollBehavior) => {
    const el = ref.current?.children[i] as HTMLElement | undefined;
    if (el) ref.current?.scrollTo({ top: el.offsetTop, behavior });
  }, []);

  useLayoutEffect(() => { scrollTo(useStore.getState().index, 'instant'); }, [jump, scrollTo]);

  // Obrót ekranu i klawiatura zmieniają wysokość kart; strumień zostaje przy tej samej.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let height = el.clientHeight;
    const ro = new ResizeObserver(() => {
      if (el.clientHeight === height || el.clientHeight === 0) return;
      height = el.clientHeight;
      scrollTo(indexRef.current, 'instant');
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [scrollTo]);

  const step = useCallback((d: 1 | -1) => scrollTo(indexRef.current + d, reduced ? 'instant' : 'smooth'), [scrollTo, reduced]);
  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (document.querySelector('dialog[open]') || t.matches('input, textarea, select')) return;
      if (['ArrowDown', 'PageDown', 'j'].includes(e.key)) { e.preventDefault(); step(1); }
      if (['ArrowUp', 'PageUp', 'k'].includes(e.key)) { e.preventDefault(); step(-1); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active, step]);

  return (
    <>
      <div ref={ref} className="feed relative" data-testid="feed" onScroll={(e) => {
        const el = e.currentTarget;
        const h = el.scrollHeight / Math.max(1, feed.length);
        const i = Math.min(feed.length - 1, Math.max(0, Math.round(el.scrollTop / h)));
        if (el.clientHeight > 0 && i !== indexRef.current) { indexRef.current = i; visit(i); }
      }}>
        {feed.map((item, i) => {
          const concept = lib.concepts.get(lib.cards.get(item.cardId)?.concepts[0] ?? '');
          return (
            <section key={item.uid} data-palette={lib.domains.find((d) => d.id === concept?.domain)?.palette} inert={i !== index} aria-hidden={i !== index}>
              {Math.abs(i - index) <= 1 && <CardView item={item} active={active && i === index} />}
            </section>
          );
        })}
      </div>
      <div className="absolute right-6 bottom-6 hidden flex-col gap-2 lg:flex">
        <button type="button" className="btn size-12 p-0" onClick={() => step(-1)} disabled={index === 0} aria-label="Poprzednia karta"><Icon name="up" /></button>
        <button type="button" className="btn size-12 p-0" onClick={() => step(1)} aria-label="Następna karta"><Icon name="down" /></button>
      </div>
    </>
  );
}
