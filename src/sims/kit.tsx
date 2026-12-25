import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { useReducedMotion } from '@/ui/motion';

export interface SimProps {
  /** Tylko karta widoczna na ekranie liczy i animuje. */
  active: boolean;
  params?: Record<string, number> | undefined;
}

const MAX_DT = 0.05;

/** Pętla symulacji: stan niezmienny, krok to czysta funkcja czasu. */
export function useSimulation<S>(init: () => S, step: (s: S, dt: number) => S, active: boolean) {
  const reduced = useReducedMotion();
  const [state, setState] = useState(init);
  const [choice, setChoice] = useState<boolean>();
  const playing = choice ?? !reduced;
  const stepRef = useRef(step);
  useEffect(() => { stepRef.current = step; });

  useEffect(() => {
    if (!active || !playing) return;
    let last = performance.now();
    let frame = requestAnimationFrame(function tick(now) {
      const dt = Math.min(MAX_DT, Math.max(0, (now - last) / 1000));
      last = now;
      setState((s) => stepRef.current(s, dt));
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [active, playing]);

  const advance = (seconds: number) => setState((s) => {
    let next = s;
    for (let t = 0; t < seconds; t += 0.02) next = step(next, 0.02);
    return next;
  });
  return { state, setState, clock: { playing, toggle: () => setChoice(!playing), advance: () => advance(0.25) } };
}

/** Rozgrzewka: symulacja startuje w połowie zjawiska, więc jest czytelna także bez ruchu. */
export function warm<S>(s: S, step: (s: S, dt: number) => S, seconds: number): S {
  let next = s;
  for (let t = 0; t < seconds; t += 0.02) next = step(next, 0.02);
  return next;
}

interface Clock { playing: boolean; toggle: () => void; advance: () => void }

export function SimFrame({ picture, readouts, children, clock, label }: {
  picture: ReactNode; readouts?: ReactNode; children?: ReactNode; clock?: Clock; label: string;
}) {
  return (
    <div className="flex flex-col gap-1" data-sim={label}>
      <div className="relative">
        {picture}
        {clock && (
          <div className="absolute right-0 bottom-0 flex">
            {!clock.playing && (
              <button type="button" className="grid size-11 place-items-center" onClick={clock.advance} aria-label="Przesuń animację o krok">
                <svg width="18" height="18" viewBox="0 0 18 18" fill="var(--ink)" aria-hidden><path d="M3 2l9 7-9 7zM13 2h3v14h-3z" /></svg>
              </button>
            )}
            <button type="button" className="grid size-11 place-items-center" onClick={clock.toggle} aria-label={clock.playing ? 'Zatrzymaj animację' : 'Uruchom animację'}>
              <svg width="18" height="18" viewBox="0 0 18 18" fill="var(--ink)" aria-hidden><path d={clock.playing ? 'M3 2h4v14H3zM11 2h4v14h-4z' : 'M4 1l12 8-12 8z'} /></svg>
            </button>
          </div>
        )}
      </div>
      {readouts && <div className="flex flex-wrap gap-x-4 gap-y-0.5 text-[15px] tabular-nums">{readouts}</div>}
      {children}
    </div>
  );
}

export function Readout({ label, value, color }: { label: ReactNode; value: string; color?: string }) {
  return (
    <span className="inline-flex items-baseline gap-1.5 whitespace-nowrap">
      {color && <span className="size-2.5 self-center rounded-full" style={{ background: color }} />}
      <span className="text-(--mute)">{label}</span>
      <strong className="font-semibold">{value}</strong>
    </span>
  );
}

export function Slider({ label, value, onChange, min, max, step = 1, format, log }: {
  label: string; value: number; onChange: (v: number) => void; min: number; max: number; step?: number;
  format: (v: number) => string; log?: boolean;
}) {
  const id = useId();
  const pos = log ? Math.log(value / min) / Math.log(max / min) : (value - min) / (max - min);
  const fromPos = (p: number) => {
    const raw = min * (max / min) ** p;
    const mag = 10 ** (Math.floor(Math.log10(raw)) - 1);
    return Math.min(max, Math.max(min, Math.round(raw / mag) * mag));
  };
  return (
    <div className="grid grid-cols-[minmax(0,9.2rem)_minmax(0,1fr)] items-center gap-3 text-[15px]">
      <label htmlFor={id} className="flex justify-between gap-2 leading-tight">
        <span className="text-(--mute)">{label}</span>
        <strong className="font-semibold whitespace-nowrap tabular-nums">{format(value)}</strong>
      </label>
      <input
        id={id} type="range" className="slider" aria-valuetext={format(value)} style={{ ['--fill' as string]: `${pos * 100}%` }}
        {...(log
          ? { min: 0, max: 1, step: 0.005, value: pos, onChange: (e) => onChange(fromPos(Number(e.target.value))) }
          : { min, max, step, value, onChange: (e) => onChange(Number(e.target.value)) })}
      />
    </div>
  );
}

export function Choice<T extends string | number | boolean>({ label, value, options, onChange }: {
  label: string; value: T; options: { value: T; label: string }[]; onChange: (v: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex gap-1 rounded-xl bg-(--faint)/50 p-1">
      {options.map((o) => (
        <button
          key={String(o.value)} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)}
          className={`min-h-10 flex-1 rounded-lg px-2 text-[14px] leading-tight font-semibold ${o.value === value ? 'bg-ink text-panel' : 'text-ink'}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export interface Pt { x: number; y: number }
export const path = (pts: Pt[]) => pts.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('');
export const sample = (n: number, f: (t: number) => Pt): Pt[] => Array.from({ length: n + 1 }, (_, i) => f(i / n));

/** Ładunki płynące wzdłuż łamanej. Przesunięcie całkuje się z prądu, więc prędkość kropek jest do niego proporcjonalna. */
export function Flow({ points, offset, gap = 26, color = 'var(--i)', r = 3.2 }: { points: Pt[]; offset: number; gap?: number; color?: string; r?: number }) {
  const segs = points.slice(1).map((b, i) => {
    const a = points[i] as Pt;
    return { a, b, len: Math.hypot(b.x - a.x, b.y - a.y) };
  });
  const total = segs.reduce((s, x) => s + x.len, 0);
  const count = Math.max(1, Math.round(total / gap));
  const spacing = total / count;
  return (
    <g fill={color}>
      {Array.from({ length: count }, (_, k) => {
        let d = (((offset % spacing) + spacing) % spacing) + k * spacing;
        const seg = segs.find((s) => (d <= s.len ? true : ((d -= s.len), false))) ?? segs.at(-1);
        if (!seg) return null;
        const t = seg.len ? Math.min(1, d / seg.len) : 0;
        return <circle key={k} r={r} cx={seg.a.x + (seg.b.x - seg.a.x) * t} cy={seg.a.y + (seg.b.y - seg.a.y) * t} />;
      })}
    </g>
  );
}

export function Svg({ children, title, h = 230 }: { children: ReactNode; title: string; h?: number }) {
  return <svg viewBox={`0 0 360 ${h}`} role="img" aria-label={title} className="block max-h-[31dvh] lg:max-h-[52dvh] w-full">{children}</svg>;
}

export function Arrow({ x1, y1, x2, y2, color, w = 3 }: { x1: number; y1: number; x2: number; y2: number; color: string; w?: number }) {
  const len = Math.hypot(x2 - x1, y2 - y1);
  if (len < 1.5) return <circle cx={x1} cy={y1} r={w / 2} fill={color} />;
  const ux = (x2 - x1) / len;
  const uy = (y2 - y1) / len;
  const head = Math.min(w * 3.2, len * 0.6);
  const bx = x2 - ux * head;
  const by = y2 - uy * head;
  const s = head * 0.5;
  return (
    <g>
      <line x1={x1} y1={y1} x2={bx} y2={by} stroke={color} strokeWidth={w} strokeLinecap="round" />
      <path d={`M${x2} ${y2}L${bx - uy * s} ${by + ux * s}L${bx + uy * s} ${by - ux * s}Z`} fill={color} />
    </g>
  );
}

const pl = (d: number) => new Intl.NumberFormat('pl-PL', { minimumFractionDigits: d, maximumFractionDigits: d });
const FORMATS = [pl(0), pl(1), pl(2), pl(3)];
/** Liczba po polsku z rozsądną liczbą cyfr znaczących. */
export function num(v: number, digits?: number): string {
  const a = Math.abs(v);
  const d = digits ?? (a >= 100 || a === 0 ? 0 : a >= 10 ? 1 : 2);
  return (FORMATS[d] ?? pl(d)).format(Math.abs(v) < 1e-9 ? 0 : v);
}
