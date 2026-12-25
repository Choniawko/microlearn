import { useState } from 'react';
import { acPower, rmsToPeak } from '@/physics/circuits';
import { Arrow, num, path, Readout, sample, SimFrame, Slider, Svg, useSimulation, type SimProps } from './kit';

const TAU = 2 * Math.PI;
const SLOW = 100; // zwolnienie względem sieci

/** Wirujący wskaz i jego rzut na oś czasu. */
export function SineSim({ active }: SimProps) {
  const [u, setU] = useState(230);
  const [f, setF] = useState(50);
  const { state: th, clock } = useSimulation(() => 0.9, (s, dt) => (s + (TAU * f * dt) / SLOW) % (TAU * 1000), active);
  const cx = 78;
  const cy = 112;
  const R = 72 * (u / 400);
  const windowS = 0.04;
  const pts = sample(140, (k) => ({ x: 168 + k * 180, y: cy - R * Math.sin(th - TAU * f * windowS * k) }));
  const tip = { x: cx + R * Math.cos(th), y: cy - R * Math.sin(th) };
  return (
    <SimFrame
      label="sine" clock={clock}
      picture={
        <Svg title="Obracający się wskaz i odpowiadająca mu sinusoida">
          <circle cx={cx} cy={cy} r={R} fill="none" stroke="var(--faint)" strokeWidth="2" />
          <path d={`M${cx - 76} ${cy}H${cx + 76}M168 ${cy}H350M168 ${cy - 90}V${cy + 90}`} stroke="var(--faint)" strokeWidth="1.5" />
          <line x1={tip.x} y1={tip.y} x2="168" y2={tip.y} stroke="var(--u)" strokeWidth="1.5" strokeDasharray="3 4" />
          <path d={path(pts)} fill="none" stroke="var(--u)" strokeWidth="3" />
          <Arrow x1={cx} y1={cy} x2={tip.x} y2={tip.y} color="var(--u)" w={4} />
          <circle cx="168" cy={tip.y} r="5" fill="var(--u)" />
          <text x="174" y="206" className="m">do 40 ms wstecz →</text>
          <text x="174" y="20" className="m">napięcie teraz</text>
          <text x="4" y="224" className="m">ruch zwolniony 100 razy</text>
        </Svg>
      }
      readouts={<>
        <Readout label="u" value={`${num(rmsToPeak(u) * Math.sin(th), 0)} V`} color="var(--u)" />
        <Readout label="szczyt" value={`${num(rmsToPeak(u), 0)} V`} />
        <Readout label="okres" value={`${num(1000 / f, 1)} ms`} />
      </>}
    >
      <Slider label="Wartość skut." min={50} max={400} step={10} value={u} onChange={setU} format={(v) => `${v} V`} />
      <Slider label="Częstotliwość" min={10} max={100} step={5} value={f} onChange={setF} format={(v) => `${v} Hz`} />
    </SimFrame>
  );
}

/** Przesunięcie fazowe i moc chwilowa. */
export function PhaseSim({ active }: SimProps) {
  const [deg, setDeg] = useState(45);
  const { state: th, clock } = useSimulation(() => 0, (s, dt) => (s + 1.6 * dt) % (TAU * 1000), active);
  const phi = (deg * Math.PI) / 180;
  const p = acPower(230, 10, phi);
  const X = (k: number) => 14 + k * 316;
  const ang = (k: number) => th + k * 2 * TAU;
  const uy = 58;
  const py = 172;
  const inst = (k: number) => Math.sin(ang(k)) * Math.sin(ang(k) - phi); // moc względem UmIm
  const u = sample(160, (k) => ({ x: X(k), y: uy - 42 * Math.sin(ang(k)) }));
  const i = sample(160, (k) => ({ x: X(k), y: uy - 30 * Math.sin(ang(k) - phi) }));
  const area = (sign: 1 | -1) => `${path([{ x: X(0), y: py }, ...sample(200, (k) => ({ x: X(k), y: py - 44 * (sign * Math.max(0, sign * inst(k))) })), { x: X(1), y: py }])}Z`;
  const mean = py - 44 * (Math.cos(phi) / 2);
  const kind = deg === 0 ? 'rezystor' : deg > 0 ? 'prąd opóźniony, obciążenie indukcyjne' : 'prąd wyprzedza, obciążenie pojemnościowe';
  return (
    <SimFrame
      label="phase" clock={clock}
      picture={
        <Svg title="Napięcie, prąd i moc chwilowa przy przesunięciu fazowym">
          <path d={`M14 ${uy}H330M14 ${py}H330`} stroke="var(--faint)" strokeWidth="1.5" />
          <path d={path(u)} stroke="var(--u)" strokeWidth="3" fill="none" />
          <path d={path(i)} stroke="var(--i)" strokeWidth="3" fill="none" />
          <text x="336" y={(u.at(-1)?.y ?? 0) + (Math.abs((u.at(-1)?.y ?? 0) - (i.at(-1)?.y ?? 0)) < 12 ? -3 : 4)} fontWeight="700">u</text>
          <text x="336" y={(i.at(-1)?.y ?? 0) + (Math.abs((u.at(-1)?.y ?? 0) - (i.at(-1)?.y ?? 0)) < 12 ? 11 : 4)} fontWeight="700">i</text>
          <path d={area(1)} fill="var(--p)" opacity="0.85" />
          <path d={area(-1)} fill="var(--ink)" opacity="0.7" />
          <line x1="14" x2="330" y1={mean} y2={mean} stroke="var(--ink)" strokeWidth="2" strokeDasharray="6 4" />
          <text x="336" y={mean + 4} fontWeight="700">P</text>
          <text x="14" y="122" className="m">moc chwilowa: nad osią do odbiornika, pod osią z powrotem</text>
          <text x="14" y="226" className="m">{kind}</text>
        </Svg>
      }
      readouts={<>
        <Readout label="cos φ" value={num(p.pf, 2)} />
        <Readout label="P" value={`${num(p.p, 0)} W`} color="var(--p)" />
        <Readout label="Q" value={`${num(p.q, 0)} var`} />
        <Readout label="S" value={`${num(p.s, 0)} VA`} />
      </>}
    >
      <Slider label="Kąt φ" min={-90} max={90} step={5} value={deg} onChange={setDeg} format={(v) => `${v}°`} />
    </SimFrame>
  );
}

/** Styczna do krzywej i ślad jej nachylenia. */
export function DerivativeSim({ active }: SimProps) {
  const { state: x, setState, clock } = useSimulation(() => 0.9, (s, dt) => (s + 0.55 * dt) % TAU, active);
  const X = (a: number) => 20 + (a / TAU) * 320;
  const y0 = 66;
  const d0 = 172;
  const A = 48;
  const curve = sample(120, (k) => ({ x: X(k * TAU), y: y0 - A * Math.sin(k * TAU) }));
  const slope = sample(Math.max(2, Math.round((120 * x) / TAU)), (k) => ({ x: X(k * x), y: d0 - 40 * Math.cos(k * x) }));
  const ghost = sample(120, (k) => ({ x: X(k * TAU), y: d0 - 40 * Math.cos(k * TAU) }));
  const px = X(x);
  const py = y0 - A * Math.sin(x);
  const m = (-A * Math.cos(x)) / (320 / TAU);
  const L = 46 / Math.hypot(1, m);
  return (
    <SimFrame
      label="derivative" clock={clock}
      picture={
        <Svg title="Styczna do sinusoidy i wykres pochodnej">
          <path d={`M20 ${y0}H340M20 ${d0}H340`} stroke="var(--faint)" strokeWidth="1.5" />
          <path d={path(curve)} stroke="var(--u)" strokeWidth="3" fill="none" />
          <path d={path(ghost)} stroke="var(--faint)" strokeWidth="2" fill="none" />
          <path d={path(slope)} stroke="var(--i)" strokeWidth="3" fill="none" />
          <line x1={px} x2={px} y1={py} y2={d0 - 40 * Math.cos(x)} stroke="var(--mute)" strokeDasharray="3 4" />
          <line x1={px - L} x2={px + L} y1={py - m * L} y2={py + m * L} stroke="var(--ink)" strokeWidth="4" strokeLinecap="round" />
          <circle cx={px} cy={py} r="7" fill="var(--panel)" stroke="var(--ink)" strokeWidth="3" />
          <circle cx={px} cy={d0 - 40 * Math.cos(x)} r="5" fill="var(--i)" />
          <text x="338" y="14" textAnchor="end" fontWeight="600">wartość: sin x</text>
          <text x="180" y="125" textAnchor="middle" fontWeight="600">szybkość zmian: cos x</text>
        </Svg>
      }
      readouts={<>
        <Readout label="wartość" value={num(Math.sin(x), 2)} color="var(--u)" />
        <Readout label="nachylenie" value={num(Math.cos(x), 2)} color="var(--i)" />
      </>}
    >
      <Slider label="Punkt x" min={0} max={6.28} step={0.02} value={Math.min(6.28, x)} onChange={(v) => { setState(v); if (clock.playing) clock.toggle(); }} format={(v) => `${num((v * 180) / Math.PI, 0)}°`} />
    </SimFrame>
  );
}
