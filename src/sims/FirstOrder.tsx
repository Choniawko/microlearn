import { useState } from 'react';
import { firstOrderStep, rcCurrent, rlVoltage } from '@/physics/circuits';
import { Choice, Flow, num, path, Readout, SimFrame, Slider, Svg, useSimulation, warm, type Pt, type SimProps } from './kit';

/** Obwody I rzędu: RC i RL. W obu ta sama matematyka, inny element i inna wielkość stanu. */
const E = 10;
const WINDOW = 8; // sekundy na wykresie

interface State { t: number; on: boolean; auto: boolean; since: number; x: number; flow: number; trace: { t: number; x: number; y: number }[] }
interface Params { r: number; z: number }

function makeStep(kind: 'rc' | 'rl', { r, z }: Params) {
  const tau = kind === 'rc' ? r * z : z / r;
  const target = kind === 'rc' ? E : E / r;
  return (s: State, dt: number): State => {
    const t = s.t + dt;
    // Bez dotykania przełącznika cykl powtarza się sam: karta ma działać także przy biernym oglądaniu.
    const flip = s.auto && t - s.since > Math.max(2.2, Math.min(5 * tau, 7));
    const on = flip ? !s.on : s.on;
    const x = firstOrderStep(s.x, on ? target : 0, dt, tau);
    const src = on ? E : 0;
    const y = kind === 'rc' ? rcCurrent(src, x, r) : rlVoltage(src, x, r);
    const current = kind === 'rc' ? y * r : x * r; // w ułamku E, aby kropki miały czytelną prędkość
    const last = s.trace.at(-1);
    const trace = !last || t - last.t > 0.035 || flip ? [...s.trace.filter((p) => p.t > t - WINDOW), { t, x, y }] : s.trace;
    return { ...s, t, on, since: flip ? t : s.since, x, flow: s.flow + current * 9 * dt, trace };
  };
}

function FirstOrder({ kind, active }: SimProps & { kind: 'rc' | 'rl' }) {
  const rc = kind === 'rc';
  const [r, setR] = useState(rc ? 10e3 : 5);
  const [z, setZ] = useState(rc ? 100e-6 : 5);
  const step = makeStep(kind, { r, z });
  const { state: s, setState, clock } = useSimulation<State>(
    () => warm({ t: 0, on: true, auto: true, since: 0, x: 0, flow: 0, trace: [] }, step, 3), step, active,
  );
  const tau = rc ? r * z : z / r;
  const src = s.on ? E : 0;
  const current = rc ? rcCurrent(src, s.x, r) : s.x;
  const uz = rc ? s.x : rlVoltage(src, s.x, r);
  const iMax = E / r;

  const px = (t: number) => 34 + ((t - s.t + WINDOW) / WINDOW) * 292;
  const base = 172;
  const amp = 44;
  const uPts = s.trace.map((p) => ({ x: px(p.t), y: base - ((rc ? p.x : p.y) / E) * amp }));
  const iPts = s.trace.map((p) => ({ x: px(p.t), y: base - ((rc ? p.y : p.x) / iMax) * amp }));
  // Przez dielektryk kondensatora ładunki nie przechodzą: tor zaczyna się i kończy na okładkach. Przez cewkę płyną bez przerwy.
  const left = s.on ? 40 : 100;
  const loop: Pt[] = [{ x: 310, y: rc ? 66 : 60 }, { x: 310, y: 96 }, { x: left, y: 96 }, { x: left, y: 24 }, { x: 310, y: 24 }, { x: 310, y: rc ? 54 : 60 }];
  const charge = s.x / (rc ? E : iMax);
  const wire = { stroke: 'var(--ink)', strokeWidth: 2, fill: 'none' };

  return (
    <SimFrame
      label={kind} clock={clock}
      picture={
        <Svg title={rc ? 'Obwód RC: przebieg napięcia i prądu' : 'Obwód RL: przebieg prądu i napięcia'}>
          <path d="M40 48V24H78M122 24H310V46M310 74V96H40V72M100 96V46" {...wire} />
          <Flow points={loop} offset={s.flow} />
          {/* źródło */}
          <path d="M26 54H54M32 66H48" stroke="var(--ink)" strokeWidth="3" /><path d="M40 48V54M40 66V72" {...wire} />
          <text x="3" y="44">10 V</text>
          {/* przełącznik */}
          <circle cx="78" cy="24" r="3" fill="var(--ink)" /><circle cx="122" cy="24" r="3" fill="var(--ink)" /><circle cx="100" cy="46" r="3" fill="var(--ink)" />
          <line x1="122" y1="24" x2={s.on ? 78 : 100} y2={s.on ? 24 : 46} stroke="var(--ink)" strokeWidth="4" strokeLinecap="round" />
          <rect x="176" y="15" width="50" height="18" rx="2" fill="var(--panel)" stroke="var(--ink)" strokeWidth="2" />
          <text x="201" y="28.5" textAnchor="middle" fontWeight="600">R</text>
          {rc ? (
            <g>
              <path d="M310 46V54M310 66V74" {...wire} />
              <path d="M290 54H330M290 66H330" stroke="var(--ink)" strokeWidth="3" />
              {Array.from({ length: 5 }, (_, i) => (
                <g key={i} opacity={Math.min(1, Math.max(0, charge * 5 - i))} stroke="var(--u)" strokeWidth="2">
                  <path d={`M${292 + i * 8} 49h5M${294.5 + i * 8} 46.5v5`} /><path d={`M${292 + i * 8} 72h5`} />
                </g>
              ))}
              <text x="338" y="64" fontWeight="600">C</text>
            </g>
          ) : (
            <g>
              {[34, 22, 10].map((w, i) => (
                <ellipse key={w} cx="310" cy="60" rx={w * 0.55 + 6} ry={w * 0.6 + 10} fill="none" stroke="var(--b)" strokeWidth={1 + i * 0.4} opacity={Math.min(1, charge) * 0.8} />
              ))}
              <path d="M310 46a5.5 4.7 0 0 1 0 9.4a5.5 4.7 0 0 1 0 9.4a5.5 4.7 0 0 1 0 9.4" stroke="var(--ink)" strokeWidth="2.6" fill="none" />
              <text x="338" y="64" fontWeight="600">L</text>
            </g>
          )}
          <path d={`M34 ${base}H326`} stroke="var(--faint)" strokeWidth="1.5" />
          <path d={`M34 ${base - amp}H326`} stroke="var(--faint)" strokeWidth="1.5" strokeDasharray="3 5" />
          <text x="30" y={base - amp + 4} textAnchor="end" className="m">max</text><text x="30" y={base + 4} textAnchor="end" className="m">0</text>
          <path d={path(uPts)} stroke="var(--u)" strokeWidth="2.5" fill="none" />
          <path d={path(iPts)} stroke="var(--i)" strokeWidth="2.5" fill="none" />
          <text x="331" y={(uPts.at(-1)?.y ?? base) + 4 + (Math.abs((uPts.at(-1)?.y ?? 0) - (iPts.at(-1)?.y ?? 0)) < 12 ? -6 : 0)} fontWeight="700">u</text>
          <text x="331" y={(iPts.at(-1)?.y ?? base) + 4 + (Math.abs((uPts.at(-1)?.y ?? 0) - (iPts.at(-1)?.y ?? 0)) < 12 ? 7 : 0)} fontWeight="700">i</text>
          <text x="34" y="226" className="m">ostatnie 8 sekund</text>
        </Svg>
      }
      readouts={<>
        <Readout label={rc ? <>u<sub>C</sub></> : <>u<sub>L</sub></>} value={`${num(uz, 1)} V`} color="var(--u)" />
        <Readout label="i" value={rc ? `${num(current * 1000, 2)} mA` : `${num(current, 2)} A`} color="var(--i)" />
        <Readout label="τ" value={`${num(tau, 2)} s`} />
      </>}
    >
      <Choice
        label="Położenie łącznika" value={s.on}
        options={rc ? [{ value: true, label: 'Ładuj' }, { value: false, label: 'Rozładuj' }] : [{ value: true, label: 'Zasil cewkę' }, { value: false, label: 'Odłącz źródło' }]}
        onChange={(on) => setState((p) => ({ ...p, on, auto: false, since: p.t }))}
      />
      {rc ? <>
        <Slider label="R" min={1e3} max={2e4} step={1e3} value={r} onChange={setR} format={(v) => `${num(v / 1000, 0)} kΩ`} />
        <Slider label="C" min={2e-5} max={2e-4} step={1e-5} value={z} onChange={setZ} format={(v) => `${num(v * 1e6, 0)} µF`} />
      </> : <>
        <Slider label="R" min={2} max={20} value={r} onChange={setR} format={(v) => `${num(v, 0)} Ω`} />
        <Slider label="L" min={1} max={10} step={0.5} value={z} onChange={setZ} format={(v) => `${num(v, 1)} H`} />
      </>}
    </SimFrame>
  );
}

export const RcSim = (p: SimProps) => <FirstOrder kind="rc" {...p} />;
export const RlSim = (p: SimProps) => <FirstOrder kind="rl" {...p} />;
