import { useState } from 'react';
import { resonantFrequency, seriesQ, solveDivider, solveRlc } from '@/physics/circuits';
import { Arrow, Flow, num, path, Readout, sample, SimFrame, Slider, Svg, useSimulation, type SimProps } from './kit';

export function KirchhoffSim({ active }: SimProps) {
  const [r1, setR1] = useState(100);
  const [r2, setR2] = useState(100);
  const [r3, setR3] = useState(300);
  const s = solveDivider(12, r1, r2, r3);
  const speed = 900; // px/s na amper
  const { state: o, clock } = useSimulation(() => ({ a: 0, b: 0, c: 0 }), (p, dt) => ({
    a: p.a + s.i * speed * dt, b: p.b + s.i2 * speed * dt, c: p.c + s.i3 * speed * dt,
  }), active);
  const box = (x: number, y: number, label: string, volts: number, vertical = true) => (
    <g>
      <rect x={x - (vertical ? 10 : 25)} y={y - (vertical ? 25 : 10)} width={vertical ? 20 : 50} height={vertical ? 50 : 20} rx="2" fill="var(--panel)" stroke="var(--ink)" strokeWidth="2" />
      <text x={x} y={y + 4} textAnchor="middle" fontWeight="700">{label}</text>
      <text x={vertical ? x + 16 : x} y={vertical ? y + 4 : y + 26}>{num(volts, 1)} V</text>
    </g>
  );
  return (
    <SimFrame
      label="kirchhoff" clock={clock}
      picture={
        <Svg title="Obwód z węzłem i dwiema gałęziami" h={210}>
          <path d="M40 90V34H300V180H40V120M200 34V180" stroke="var(--ink)" strokeWidth="2" fill="none" />
          <path d="M24 98H56M31 112H49" stroke="var(--ink)" strokeWidth="3" /><path d="M40 90V98M40 112V120" stroke="var(--ink)" strokeWidth="2" />
          <text x="6" y="88">12 V</text>
          <Flow points={[{ x: 200, y: 180 }, { x: 40, y: 180 }, { x: 40, y: 34 }, { x: 200, y: 34 }]} offset={o.a} gap={20} />
          <Flow points={[{ x: 200, y: 34 }, { x: 200, y: 180 }]} offset={o.b} gap={20} />
          <Flow points={[{ x: 200, y: 34 }, { x: 300, y: 34 }, { x: 300, y: 180 }, { x: 200, y: 180 }]} offset={o.c} gap={20} />
          <circle cx="200" cy="34" r="6" fill="var(--ink)" /><circle cx="200" cy="180" r="6" fill="var(--ink)" />
          {box(120, 34, 'R₁', s.u1, false)}{box(200, 108, 'R₂', s.u23)}{box(300, 108, 'R₃', s.u23)}
          <text x="200" y="20" textAnchor="middle" className="m">węzeł</text>
        </Svg>
      }
      readouts={<>
        <Readout label="I" value={`${num(s.i * 1000, 0)} mA`} color="var(--i)" />
        <Readout label="= I₂" value={`${num(s.i2 * 1000, 0)}`} />
        <Readout label="+ I₃" value={`${num(s.i3 * 1000, 0)} mA`} />
      </>}
    >
      <Slider label="R₁" min={10} max={500} step={10} value={r1} onChange={setR1} format={(v) => `${v} Ω`} />
      <Slider label="R₂" min={10} max={500} step={10} value={r2} onChange={setR2} format={(v) => `${v} Ω`} />
      <Slider label="R₃" min={10} max={500} step={10} value={r3} onChange={setR3} format={(v) => `${v} Ω`} />
    </SimFrame>
  );
}

const sub = (index: string) => <>U<tspan dy="3" fontSize="9">{index}</tspan></>;

export function ResonanceSim() {
  const L = 0.1;
  const U = 10;
  const [f, setF] = useState(40);
  const [r, setR] = useState(10);
  const [c, setC] = useState(100e-6);
  const s = solveRlc(U, f, r, L, c);
  const f0 = resonantFrequency(L, c);
  const X = (q: number) => 34 + ((q - 10) / 110) * 180;
  const top = 1.05 * Math.max(U / r, 0.35);
  const Y = (i: number) => 190 - (i / top) * 160;
  const curve = sample(180, (k) => { const q = 10 + 110 * k; return { x: X(q), y: Y(solveRlc(U, q, r, L, c).i) }; });
  // Skala wskazów dopasowana do największego napięcia, wspólna dla wszystkich trzech.
  const k = 84 / Math.max(s.ul, s.uc, U);
  const ox = 262;
  const oy = 112;
  return (
    <SimFrame
      label="resonance"
      picture={
        <Svg title="Krzywa rezonansowa prądu i wskazy napięć">
          <path d="M34 22V190H214" stroke="var(--faint)" strokeWidth="1.5" fill="none" />
          <line x1={X(f0)} x2={X(f0)} y1="26" y2="190" stroke="var(--mute)" strokeDasharray="3 4" />
          <path d={path(curve)} stroke="var(--i)" strokeWidth="3" fill="none" />
          <circle cx={X(f)} cy={Y(s.i)} r="7" fill="var(--i)" stroke="var(--panel)" strokeWidth="2" />
          <text x="34" y="14" fontWeight="600">prąd I</text><text x="214" y="206" textAnchor="end" className="m">częstotliwość</text>
          <text x={X(f0)} y="206" textAnchor="middle" fontWeight="600">f₀</text>
          <Arrow x1={ox} y1={oy} x2={ox} y2={oy - s.ul * k} color="var(--b)" w={4} />
          <Arrow x1={ox} y1={oy} x2={ox} y2={oy + s.uc * k} color="var(--u)" w={4} />
          <Arrow x1={ox} y1={oy} x2={ox + s.ur * k} y2={oy} color="var(--p)" w={4} />
          <Arrow x1={ox} y1={oy} x2={ox + s.ur * k} y2={oy - (s.ul - s.uc) * k} color="var(--ink)" w={2.5} />
          <text x={ox - 8} y={oy - s.ul * k + 12} textAnchor="end" fontWeight="600">{sub('L')}</text>
          <text x={ox - 8} y={oy + s.uc * k - 4} textAnchor="end" fontWeight="600">{sub('C')}</text>
          <text x={ox + s.ur * k + 4} y={oy + 14} fontWeight="600">{sub('R')}</text>
          <text x="230" y="222" className="m">czarna: źródło 10 V</text>
        </Svg>
      }
      readouts={<>
        <Readout label="I" value={`${num(s.i, 2)} A`} color="var(--i)" />
        <Readout label={<>U<sub>L</sub></>} value={`${num(s.ul, 1)} V`} color="var(--b)" />
        <Readout label={<>U<sub>C</sub></>} value={`${num(s.uc, 1)} V`} color="var(--u)" />
        <Readout label={<>f<sub>0</sub></>} value={`${num(f0, 1)} Hz`} />
        <Readout label="Q" value={num(seriesQ(r, L, c), 1)} />
      </>}
    >
      <Slider label="Częstotliwość" min={10} max={120} step={0.5} value={f} onChange={setF} format={(v) => `${num(v, 1)} Hz`} />
      <Slider label="R" min={4} max={60} value={r} onChange={setR} format={(v) => `${v} Ω`} />
      <Slider label="C" min={4e-5} max={3e-4} step={1e-5} value={c} onChange={setC} format={(v) => `${num(v * 1e6, 0)} µF`} />
    </SimFrame>
  );
}
