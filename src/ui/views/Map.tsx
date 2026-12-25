import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '@/app/store';
import { layoutGraph } from '@/engine/graph';
import { levelOf, type Level } from '@/engine/progress';
import { Choice } from '@/sims/kit';
import { ConceptSheet } from '../feed/sheets';
import { LEVEL_LABEL } from '../labels';

/** Wypełnienie koła niesie poziom; kolor węzła oznacza tylko dziedzinę. */
export function LevelDot({ level, size = 16 }: { level: Level; size?: number }) {
  const fill = { none: 0, seen: 0.25, learning: 0.5, solid: 1 }[level];
  const a = fill * 2 * Math.PI;
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" className="shrink-0" aria-hidden>
      <circle cx="8" cy="8" r="6.5" fill={fill === 1 ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.8" />
      {fill > 0 && fill < 1 && <path d={`M8 8V1.5A6.5 6.5 0 ${a > Math.PI ? 1 : 0} 1 ${8 + 6.5 * Math.sin(a)} ${8 - 6.5 * Math.cos(a)}Z`} fill="currentColor" />}
    </svg>
  );
}

const NODE_W = 124;

export function MapView() {
  const lib = useStore((s) => s.lib);
  const progress = useStore((s) => s.progress);
  const current = useStore((s) => s.lib.cards.get(s.feed[s.index]?.cardId ?? '')?.concepts[0]);
  const [mode, setMode] = useState<'graph' | 'list'>('graph');
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState<string>();
  const [hover, setHover] = useState<string>();
  const [now] = useState(Date.now);
  const layout = useMemo(() => layoutGraph(lib), [lib]);
  const pos = useMemo(() => new Map(layout.nodes.map((n) => [n.id, n])), [layout]);
  const scroller = useRef<HTMLDivElement>(null);
  const focus = open ?? hover ?? current;
  const q = query.trim().toLowerCase();
  const matches = (id: string) => !q || (lib.concepts.get(id)?.name.toLowerCase().includes(q) ?? false);
  const palette = (domain: string) => lib.domains.find((d) => d.id === domain)?.palette;

  // Mapa otwiera się na pojęciu z ostatnio oglądanej karty, a przy szukaniu na pierwszym trafieniu.
  const target = q ? layout.nodes.find((n) => lib.concepts.get(n.id)?.name.toLowerCase().includes(q))?.id : current;
  useEffect(() => {
    const el = scroller.current;
    const p = target ? pos.get(target) : undefined;
    if (el && p) el.scrollTo({ left: p.x - el.clientWidth / 2, top: p.y - el.clientHeight / 2 });
  }, [target, pos, mode]);

  const near = new Set(focus ? [focus, ...(lib.concepts.get(focus)?.prereqs ?? []), ...(lib.dependents.get(focus) ?? [])] : []);
  return (
    <div className="flex h-full flex-col">
      <header className="flex flex-col gap-3 px-5 pt-[calc(20px+env(safe-area-inset-top))] pb-3">
        <h1 className="display text-[34px]">Mapa wiedzy</h1>
        <div className="flex flex-wrap items-center gap-2">
          <label className="min-w-40 flex-1"><span className="sr-only">Szukaj pojęcia</span><input className="field" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Szukaj pojęcia" /></label>
          <div className="w-40"><Choice label="Widok" value={mode} onChange={setMode} options={[{ value: 'graph', label: 'Graf' }, { value: 'list', label: 'Lista' }]} /></div>
        </div>
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-[14px]">{(['none', 'seen', 'learning', 'solid'] as const).map((l) => <li key={l} className="flex items-center gap-1.5"><LevelDot level={l} />{LEVEL_LABEL[l]}</li>)}</ul>
      </header>
      {mode === 'graph' ? (
        <div ref={scroller} className="min-h-0 flex-1 overflow-auto overscroll-contain bg-panel" tabIndex={0} aria-label="Graf zależności. Fundamenty na górze, zastosowania na dole.">
          <div className="relative m-6" style={{ width: layout.width, height: layout.height }}>
            <svg className="absolute inset-0" width={layout.width} height={layout.height} aria-hidden>
              {layout.edges.map(({ from, to }) => {
                const a = pos.get(from);
                const b = pos.get(to);
                if (!a || !b) return null;
                const on = from === focus || to === focus;
                return <path key={`${from}-${to}`} d={`M${a.x} ${a.y + 24}C${a.x} ${a.y + 62} ${b.x} ${b.y - 62} ${b.x} ${b.y - 24}`} fill="none" stroke={on ? 'var(--ink)' : 'var(--faint)'} strokeWidth={on ? 3 : 1.5} />;
              })}
            </svg>
            {layout.nodes.map(({ id, x, y }) => {
              const c = lib.concepts.get(id);
              if (!c) return null;
              return (
                <button key={id} type="button" data-palette={palette(c.domain)} data-concept={id} onClick={() => setOpen(id)} onPointerEnter={(e) => { if (e.pointerType === 'mouse') setHover(id); }} onPointerLeave={() => setHover(undefined)}
                  className={`absolute flex min-h-12 items-center gap-1.5 rounded-xl px-2 py-1 text-left text-[13px] leading-[1.15] font-semibold ${matches(id) ? '' : 'opacity-20'} ${near.has(id) ? 'outline-2 outline-ink' : ''} ${id === focus ? 'outline-4' : ''}`}
                  style={{ width: NODE_W, left: x - NODE_W / 2, top: y - 24 }}>
                  <LevelDot level={levelOf(progress.concepts.get(id), now)} /><span className="min-w-0 hyphens-auto wrap-anywhere">{c.name}</span>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-10">
          <div className="grid gap-4 md:grid-cols-2">
            {lib.domains.map((d) => {
              const own = [...lib.concepts.values()].filter((c) => c.domain === d.id && matches(c.id));
              return own.length > 0 && (
                <section key={d.id} data-palette={d.palette} className="rounded-3xl p-4">
                  <h2 className="display mb-1 text-[20px]">{d.name}</h2>
                  <ul>{own.map((c) => <li key={c.id}><button type="button" className="flex min-h-11 w-full items-center gap-2.5 text-left font-semibold" onClick={() => setOpen(c.id)}><LevelDot level={levelOf(progress.concepts.get(c.id), now)} />{c.name}</button></li>)}</ul>
                </section>
              );
            })}
          </div>
        </div>
      )}
      {open && <ConceptSheet key={open} id={open} onClose={() => setOpen(undefined)} />}
    </div>
  );
}
