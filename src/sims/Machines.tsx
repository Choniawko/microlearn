import { useEffect, useRef, useState } from 'react';
import {
  dcStep, dcTorque, INDUCTION, inductionStep, klossTorque, solveTransformer, statorWires, sumField, syncSpeedRpm, synchronousStep,
  threePhase, wireField, type Phases,
} from '@/physics/machines';
import { Arrow, Choice, num, path, Readout, sample, SimFrame, Slider, Svg, useSimulation, warm, type SimProps } from './kit';

const TAU = 2 * Math.PI;
const PHASE_NAMES = ['U', 'V', 'W'];

/* ---------- Pole wirujące: Canvas, bo co klatkę rysujemy ponad sto strzałek ---------- */
type FieldMode = 'normal' | 'swapped' | 'missing';

function drawField(cv: HTMLCanvasElement, i: Phases, mode: FieldMode) {
  const ctx = cv.getContext('2d');
  if (!ctx) return;
  const css = getComputedStyle(cv);
  const color = (n: string) => css.getPropertyValue(n).trim();
  const dpr = window.devicePixelRatio || 1;
  const w = cv.clientWidth;
  const h = cv.clientHeight;
  if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  const R = Math.min((h / 2 - 10) / 1.42, w * 0.3); // podpisy faz leżą w odległości 1,42 R
  ctx.translate(w / 2, h / 2);
  const ink = css.color;
  const phases = [color('--l1'), color('--l2'), color('--l3')];

  ctx.lineWidth = R * 0.42; ctx.strokeStyle = color('--faint'); ctx.beginPath(); ctx.arc(0, 0, R * 1.08, 0, TAU); ctx.stroke();

  const wires = statorWires(i);
  const arrow = (x: number, y: number, dx: number, dy: number, lw: number, c: string) => {
    const len = Math.hypot(dx, dy);
    if (len < 1) return;
    const ux = dx / len; const uy = dy / len; const hd = Math.min(lw * 3.4, len * 0.6);
    ctx.strokeStyle = c; ctx.fillStyle = c; ctx.lineWidth = lw; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + dx - ux * hd, y + dy - uy * hd); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + dx, y + dy);
    ctx.lineTo(x + dx - ux * hd - uy * hd * 0.5, y + dy - uy * hd + ux * hd * 0.5);
    ctx.lineTo(x + dx - ux * hd + uy * hd * 0.5, y + dy - uy * hd - ux * hd * 0.5); ctx.fill();
  };

  // Siatka strzałek: rzeczywisty rozkład pola sześciu przewodów. Długość ograniczona, aby okolice przewodów nie dominowały.
  const n = 6;
  ctx.globalAlpha = 0.55;
  for (let a = -n; a <= n; a++) for (let b = -n; b <= n; b++) {
    const x = (a / n) * 0.8; const y = (b / n) * 0.8;
    if (Math.hypot(x, y) > 0.78) continue;
    const { bx, by } = wireField(wires, x, y);
    const mag = Math.hypot(bx, by);
    const len = R * 0.12 * Math.min(1.25, mag / 3);
    arrow(x * R - (bx / mag) * len * 0.5, -y * R + (by / mag) * len * 0.5, (bx / mag) * len, (-by / mag) * len, 1.6, color('--b'));
  }
  ctx.globalAlpha = 1;

  const s = sumField(i);
  const unit = R * 0.5;
  i.forEach((v, k) => arrow(0, 0, v * unit * Math.cos((k * TAU) / 3), -v * unit * Math.sin((k * TAU) / 3), 3, phases[k] ?? ink));
  arrow(0, 0, s.x * unit, -s.y * unit, 7, color('--b'));

  for (const q of wires) {
    const x = q.x * R * 1.08; const y = -q.y * R * 1.08; const r = R * 0.15;
    ctx.fillStyle = color('--panel'); ctx.strokeStyle = phases[q.phase] ?? ink; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.globalAlpha = Math.min(1, Math.abs(q.current) * 1.1);
    if (q.current > 0) { ctx.fillStyle = color('--i'); ctx.beginPath(); ctx.arc(x, y, r * 0.38, 0, TAU); ctx.fill(); }
    else { ctx.strokeStyle = color('--i'); ctx.lineWidth = 3; const d = r * 0.5; ctx.beginPath(); ctx.moveTo(x - d, y - d); ctx.lineTo(x + d, y + d); ctx.moveTo(x + d, y - d); ctx.lineTo(x - d, y + d); ctx.stroke(); }
    ctx.globalAlpha = 1;
    ctx.fillStyle = ink; ctx.font = `650 13px 'Archivo Variable', sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(PHASE_NAMES[q.phase] ?? '', q.x * R * 1.42, -q.y * R * 1.42);
  }
  if (mode === 'missing') { ctx.textAlign = 'left'; ctx.fillText('brak fazy W', -w / 2 + 2, -h / 2 + 12); }
}

export function FieldSim({ active }: SimProps) {
  const [mode, setMode] = useState<FieldMode>('normal');
  const { state: th, clock } = useSimulation(() => 0.5, (s, dt) => (s + 1.5 * dt) % (TAU * 1000), active);
  const ref = useRef<HTMLCanvasElement>(null);
  const abc = threePhase(th, mode === 'swapped' ? -1 : 1);
  // Bez przewodu neutralnego odłączenie fazy W wymusza I_V = -I_U.
  const single = Math.cos(th) * 0.866;
  const cur: Phases = mode === 'missing' ? [single, -single, 0] : abc;
  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const draw = () => drawField(cv, cur, mode);
    draw();
    const ro = new ResizeObserver(draw);
    ro.observe(cv);
    return () => ro.disconnect();
  });
  const f = sumField(cur);
  return (
    <SimFrame
      label="field" clock={clock}
      picture={<canvas ref={ref} role="img" aria-label="Przekrój stojana i wirujące pole magnetyczne" className="block h-[min(250px,31dvh)] lg:h-[min(420px,52dvh)] w-full text-ink" />}
      readouts={<>
        <Readout label="U" value={num(cur[0], 2)} color="var(--l1)" /><Readout label="V" value={num(cur[1], 2)} color="var(--l2)" /><Readout label="W" value={num(cur[2], 2)} color="var(--l3)" />
        <Readout label="pole" value={num(Math.hypot(f.x, f.y), 2)} color="var(--b)" />
      </>}
    >
      <Choice label="Układ faz" value={mode} onChange={setMode} options={[{ value: 'normal', label: 'Trzy fazy' }, { value: 'swapped', label: 'Zamień dwie' }, { value: 'missing', label: 'Brak fazy' }]} />
    </SimFrame>
  );
}

/* ---------- Silnik indukcyjny ---------- */
interface IndState { w: number; field: number; rotor: number }

export function InductionSim({ active }: SimProps) {
  const [load, setLoad] = useState(50);
  const [p, setP] = useState(2);
  const visual = 1.8;
  const step = (s: IndState, dt: number): IndState => {
    let w = s.w;
    for (let k = 0; k < 4; k++) w = inductionStep(w, load, dt / 4, 80);
    return { w, field: (s.field + visual * dt) % (TAU * 1000), rotor: (s.rotor + visual * w * dt) % (TAU * 1000) };
  };
  const { state: s, setState, clock } = useSimulation<IndState>(() => warm({ w: 0.9, field: 0, rotor: 0 }, step, 4), step, active);
  const slip = 1 - s.w;
  const ns = syncSpeedRpm(50, p);
  const M = (w: number) => klossTorque(1 - w, INDUCTION.breakdownTorque, INDUCTION.breakdownSlip);
  const X = (w: number) => 208 + w * 136;
  const Y = (m: number) => 196 - (m / 150) * 160;
  const cx = 90;
  const cy = 112;
  const stalled = s.w < 0.02;
  return (
    <SimFrame
      label="induction" clock={clock}
      picture={
        <Svg title="Wirnik klatkowy w wirującym polu i charakterystyka momentu">
          <circle cx={cx} cy={cy} r="80" fill="none" stroke="var(--faint)" strokeWidth="14" />
          <circle cx={cx} cy={cy} r="62" fill="var(--faint)" opacity="0.55" />
          {Array.from({ length: 12 }, (_, k) => {
            const a = -s.rotor + (k * TAU) / 12;
            // Prąd pręta zależy od tego, jak szybko mija go pole: poślizg razy składowa pola prostopadła do obwodu.
            const current = Math.min(1, Math.abs(slip) * 7) * Math.abs(Math.cos(a + s.field));
            const at = { cx: cx + 53 * Math.cos(a), cy: cy + 53 * Math.sin(a) };
            return <g key={k}><circle {...at} r="6" fill="var(--panel)" stroke="var(--ink)" strokeWidth="1.5" /><circle {...at} r="4.5" fill="var(--i)" opacity={current} /></g>;
          })}
          <line x1={cx} y1={cy} x2={cx + 46 * Math.cos(-s.rotor)} y2={cy + 46 * Math.sin(-s.rotor)} stroke="var(--ink)" strokeWidth="3" strokeLinecap="round" />
          <Arrow x1={cx} y1={cy} x2={cx + 72 * Math.cos(-s.field)} y2={cy + 72 * Math.sin(-s.field)} color="var(--b)" w={5} />
          <circle cx={cx} cy={cy} r="5" fill="var(--ink)" />
          <text x="4" y="14" fontWeight="600">zielona: pole</text><text x="4" y="224" fontWeight="600">czarna: wirnik</text>
          <path d="M208 30V196H346" stroke="var(--faint)" strokeWidth="1.5" fill="none" />
          <path d={path(sample(120, (k) => ({ x: X(k), y: Y(M(k)) })))} stroke="var(--ink)" strokeWidth="3" fill="none" />
          <line x1="208" x2="344" y1={Y(load)} y2={Y(load)} stroke="var(--i)" strokeWidth="2" strokeDasharray="6 4" />
          <text x="212" y={Y(load) + (load > 10 && load < M(0) ? 15 : -5)}>obciążenie</text>
          <circle cx={X(s.w)} cy={Y(M(s.w))} r="7" fill="var(--b)" stroke="var(--panel)" strokeWidth="2" />
          <text x="208" y="22" fontWeight="600">moment</text><text x="208" y="212" className="m">prędkość →</text>
          {stalled && <text x="276" y="120" textAnchor="middle" fontWeight="700" style={{ fill: 'var(--bad)' }}>utyk</text>}
        </Svg>
      }
      readouts={<>
        <Readout label="pole" value={`${num(ns, 0)} obr./min`} color="var(--b)" />
        <Readout label="wirnik" value={num(ns * s.w, 0)} color="var(--ink)" />
        <Readout label="poślizg" value={`${num(slip * 100, 1)}%`} />
        <Readout label="f wirnika" value={`${num(slip * 50, 1)} Hz`} />
      </>}
    >
      <Slider label="Obciążenie" min={0} max={150} step={5} value={load} onChange={setLoad} format={(v) => `${v} N·m`} />
      <div className="flex gap-2">
        <div className="flex-1"><Choice label="Liczba par biegunów" value={p} onChange={setP} options={[1, 2, 3].map((v) => ({ value: v, label: `p = ${v}` }))} /></div>
        <button type="button" className="btn" onClick={() => setState((x) => ({ ...x, w: 0 }))}>Rozruch</button>
      </div>
    </SimFrame>
  );
}

/* ---------- Maszyna synchroniczna ---------- */
interface SyncSimState { delta: number; dw: number; field: number }

export function SyncSim({ active }: SimProps) {
  const [load, setLoad] = useState(0.5);
  const [exc, setExc] = useState(1);
  const step = (s: SyncSimState, dt: number): SyncSimState => {
    let m = { delta: s.delta, dw: s.dw };
    for (let k = 0; k < 6; k++) m = synchronousStep(m, load, exc, dt / 6);
    return { ...m, field: (s.field + 1.5 * dt) % (TAU * 1000) };
  };
  const { state: s, setState, clock } = useSimulation<SyncSimState>(() => warm({ delta: 0, dw: 0, field: 0 }, step, 4), step, active);
  const lost = s.delta > Math.PI;
  const cx = 90;
  const cy = 112;
  const rot = s.field - s.delta;
  const X = (d: number) => 206 + (d / Math.PI) * 140;
  const Y = (m: number) => 192 - (m / 1.6) * 156;
  const shown = ((s.delta % TAU) + TAU) % TAU;
  return (
    <SimFrame
      label="sync" clock={clock}
      picture={
        <Svg title="Wirnik synchroniczny opóźniony o kąt mocy i charakterystyka kątowa">
          <circle cx={cx} cy={cy} r="80" fill="none" stroke="var(--faint)" strokeWidth="14" />
          <g transform={`translate(${cx} ${cy}) rotate(${(-rot * 180) / Math.PI})`}>
            <rect x="0" y="-17" width="60" height="34" rx="6" fill="var(--i)" /><rect x="-60" y="-17" width="60" height="34" rx="6" fill="var(--u)" />
            <text x="42" y="5" textAnchor="middle" fontWeight="700" style={{ fill: '#fff' }}>N</text><text x="-42" y="5" textAnchor="middle" fontWeight="700" style={{ fill: '#fff' }}>S</text>
          </g>
          <Arrow x1={cx} y1={cy} x2={cx + 74 * Math.cos(-s.field)} y2={cy + 74 * Math.sin(-s.field)} color="var(--b)" w={5} />
          <text x="4" y="14" fontWeight="600">zielona: pole stojana</text>
          <path d="M206 28V192H348" stroke="var(--faint)" strokeWidth="1.5" fill="none" />
          <path d={path(sample(80, (k) => ({ x: X(k * Math.PI), y: Y(exc * Math.sin(k * Math.PI)) })))} stroke="var(--ink)" strokeWidth="3" fill="none" />
          <line x1="206" x2="346" y1={Y(load)} y2={Y(load)} stroke="var(--i)" strokeWidth="2" strokeDasharray="6 4" />
          <text x="276" textAnchor="middle" y={Y(load) + (load > 0.15 && load < exc ? 15 : -5)}>obciążenie</text>
          {shown <= Math.PI && <circle cx={X(shown)} cy={Y(exc * Math.sin(shown))} r="7" fill="var(--b)" stroke="var(--panel)" strokeWidth="2" />}
          <text x={X(Math.PI / 2)} y="208" textAnchor="middle" className="m">90°</text><text x="206" y="208" className="m">kąt δ</text><text x="206" y="20" fontWeight="600">moment</text>
          {lost && <text x="180" y="226" textAnchor="middle" fontWeight="700" style={{ fill: 'var(--bad)' }}>Wirnik wypadł z synchronizmu</text>}
        </Svg>
      }
      readouts={<>
        <Readout label="kąt δ" value={lost ? 'ucieka' : `${num((s.delta * 180) / Math.PI, 0)}°`} />
        <Readout label="zapas momentu" value={`${num(Math.max(0, (1 - load / exc) * 100), 0)}%`} />
      </>}
    >
      <Slider label="Obciążenie" min={0} max={1.6} step={0.05} value={load} onChange={setLoad} format={(v) => `${num(v * 100, 0)}%`} />
      <Slider label="Wzbudzenie" min={0.5} max={1.5} step={0.05} value={exc} onChange={setExc} format={(v) => `${num(v * 100, 0)}%`} />
      {lost && <button type="button" className="btn btn-main" onClick={() => { setLoad(0.5); setState((x) => ({ ...x, delta: 0, dw: 0 })); }}>Zsynchronizuj ponownie</button>}
    </SimFrame>
  );
}

/* ---------- Silnik prądu stałego ---------- */
const DC_WINDOW = 2; // sekundy na wykresie
interface DcSimState { theta: number; w: number; t: number; trace: { t: number; m: number }[] }

export function DcSim({ active }: SimProps) {
  const [u, setU] = useState(5);
  const [load, setLoad] = useState(0.1);
  const [comm, setComm] = useState(true);
  const step = (s: DcSimState, dt: number): DcSimState => {
    let m = { theta: s.theta, w: s.w };
    for (let k = 0; k < 8; k++) m = dcStep(m, u, load, comm, dt / 8);
    const t = s.t + dt;
    const last = s.trace.at(-1);
    const trace = !last || t - last.t > 0.015 ? [...s.trace.filter((x) => x.t > t - DC_WINDOW), { t, m: dcTorque(m, u, comm).torque }] : s.trace;
    return { ...m, t, trace };
  };
  const { state: s, setState, clock } = useSimulation<DcSimState>(() => warm({ theta: 0.4, w: 0, t: 0, trace: [] }, step, 4), step, active);
  const q = dcTorque(s, u, comm);
  const cx = 104;
  const cy = 100;
  const r = 52;
  const side = (sign: 1 | -1) => {
    const x = cx + sign * r * Math.cos(s.theta);
    const y = cy - sign * r * Math.sin(s.theta);
    const cur = sign * q.coilCurrent;
    const force = -Math.max(-34, Math.min(34, cur * 34));
    const edge = y + Math.sign(force) * 11;
    return (
      <g key={sign}>
        <Arrow x1={x} y1={edge} x2={x} y2={edge + force} color="var(--p)" w={4} />
        <circle cx={x} cy={y} r="11" fill="var(--panel)" stroke="var(--ink)" strokeWidth="2.5" />
        {cur >= 0 ? <circle cx={x} cy={y} r="4" fill="var(--i)" /> : <path d={`M${x - 5} ${y - 5}l10 10m0-10l-10 10`} stroke="var(--i)" strokeWidth="3" />}
      </g>
    );
  };
  const peak = Math.max(0.4, ...s.trace.map((x) => Math.abs(x.m)));
  const seg = (a0: number) => {
    const pts = sample(14, (k) => { const a = s.theta + a0 + 0.14 + k * (Math.PI - 0.28); return { x: cx + 17 * Math.cos(a), y: cy - 17 * Math.sin(a) }; });
    return path(pts);
  };
  return (
    <SimFrame
      label="dc" clock={clock}
      picture={
        <Svg title="Zwój z prądem między biegunami magnesu, siły i komutator">
          <path d="M4 40h30q-14 60 0 120H4z" fill="var(--i)" /><path d="M204 40h-30q14 60 0 120h30z" fill="var(--u)" />
          <text x="15" y="105" textAnchor="middle" fontWeight="700" style={{ fill: '#fff' }}>N</text><text x="193" y="105" textAnchor="middle" fontWeight="700" style={{ fill: '#fff' }}>S</text>
          {[60, 80, 120, 140].map((y) => <Arrow key={y} x1={44} y1={y} x2={164} y2={y} color="var(--faint)" w={1.5} />)}
          <line x1={cx + r * Math.cos(s.theta)} y1={cy - r * Math.sin(s.theta)} x2={cx - r * Math.cos(s.theta)} y2={cy + r * Math.sin(s.theta)} stroke="var(--ink)" strokeWidth="3" />
          {side(1)}{side(-1)}
          {comm ? <>
            <circle cx={cx} cy={cy} r="21" fill="var(--panel)" />
            <path d={seg(-Math.PI / 2)} stroke="var(--l1)" strokeWidth="7" fill="none" /><path d={seg(Math.PI / 2)} stroke="var(--l1)" strokeWidth="7" fill="none" />
          </> : <circle cx={cx} cy={cy} r="6" fill="var(--ink)" />}
          <text x={cx} y="180" textAnchor="middle" className="m">żółte strzałki: siły</text>
          <text x="226" y="34" fontWeight="600">moment w czasie</text>
          <path d="M226 100H350M226 46V154" stroke="var(--faint)" strokeWidth="1.5" />
          <path d={path(s.trace.map((x) => ({ x: 226 + ((x.t - s.t + DC_WINDOW) / DC_WINDOW) * 124, y: 100 - (x.m / peak) * 48 })))} stroke="var(--p)" strokeWidth="2.5" fill="none" />
          <text x="226" y="180" className="m">{comm ? 'stale w jedną stronę' : 'raz w jedną, raz w drugą'}</text>
        </Svg>
      }
      readouts={<>
        <Readout label="prędkość" value={`${num((Math.abs(s.w) * 60) / TAU, 0)} obr./min`} />
        <Readout label="prąd" value={`${num(q.supplyCurrent, 1)} A`} color="var(--i)" />
      </>}
    >
      <Choice label="Komutator" value={comm} options={[{ value: true, label: 'Z komutatorem' }, { value: false, label: 'Bez komutatora' }]}
        // Zwój bez komutatora staje w martwym punkcie, więc ponowny start wymaga lekkiego pchnięcia.
        onChange={(v) => { setComm(v); if (v) setState((x) => ({ ...x, w: Math.abs(x.w) < 1 ? 2.5 : x.w })); }} />
      <Slider label="Napięcie" min={2} max={10} step={0.5} value={u} onChange={setU} format={(v) => `${num(v, 1)} V`} />
      <Slider label="Obciążenie" min={0} max={0.4} step={0.02} value={load} onChange={setLoad} format={(v) => `${num(v, 2)} N·m`} />
    </SimFrame>
  );
}

/* ---------- Transformator ---------- */
export function TransformerSim({ active }: SimProps) {
  const [n1, setN1] = useState(460);
  const [n2, setN2] = useState(230);
  const [ac, setAc] = useState(true);
  const { state: th, clock } = useSimulation(() => 1, (s, dt) => (s + 2.2 * dt) % (TAU * 1000), active);
  const tr = solveTransformer(230, ac ? 50 : 0, n1, n2, 10);
  // Strumień opóźnia się o 90° względem napięcia, bo napięcie jest jego pochodną.
  const flux = ac ? -Math.cos(th) : 1;
  const turns = (n: number) => Math.max(2, Math.round(n / 60));
  const coil = (x: number, n: number, color: string) => Array.from({ length: turns(n) }, (_, k) => {
    const y = 112 + (k - (turns(n) - 1) / 2) * 7;
    return <path key={k} d={`M${x - 17} ${y + 2}Q${x} ${y + 7} ${x + 17} ${y - 2}`} stroke={color} strokeWidth="3.4" fill="none" strokeLinecap="round" />;
  });
  const scale = 42 / Math.max(230, tr.u2) / Math.SQRT2;
  const wave = (rms: number, y0: number) => path(sample(90, (k) => ({ x: 228 + k * 118, y: y0 - (ac ? rms * Math.SQRT2 * Math.sin(th - TAU * 1.5 * (1 - k)) : rms) * scale })));
  return (
    <SimFrame
      label="transformer" clock={clock}
      picture={
        <Svg title="Rdzeń transformatora ze strumieniem oraz przebiegi napięć">
          <path d="M30 38H190V186H30ZM66 72V152H154V72Z" fill="var(--faint)" fillRule="evenodd" />
          {[0, 1, 2].map((k) => (
            <rect key={k} x={38 + k * 7} y={46 + k * 7} width={144 - k * 14} height={132 - k * 14} rx="10" fill="none" stroke="var(--b)" strokeWidth="2.5" opacity={0.15 + 0.85 * Math.abs(flux)} />
          ))}
          <g opacity={Math.abs(flux)}>
            <Arrow x1={flux > 0 ? 92 : 128} y1={53} x2={flux > 0 ? 128 : 92} y2={53} color="var(--b)" w={4} />
            <Arrow x1={flux > 0 ? 128 : 92} y1={171} x2={flux > 0 ? 92 : 128} y2={171} color="var(--b)" w={4} />
          </g>
          {coil(48, n1, 'var(--l1)')}{coil(172, n2, 'var(--l1)')}
          <text x="48" y="206" textAnchor="middle" fontWeight="600">{n1} zw.</text><text x="172" y="206" textAnchor="middle" fontWeight="600">{n2} zw.</text>
          <text x="110" y="116" textAnchor="middle" className="m">strumień</text>
          <path d="M228 72H346M228 174H346" stroke="var(--faint)" strokeWidth="1.5" />
          <path d={wave(230, 72)} stroke="var(--u)" strokeWidth="2.5" fill="none" /><path d={wave(tr.u2, 174)} stroke="var(--u)" strokeWidth="2.5" fill="none" />
          <text x="228" y="18" fontWeight="600">U₁ = 230 V</text><text x="228" y="126" fontWeight="600">U₂ = {num(tr.u2, 0)} V</text>
        </Svg>
      }
      readouts={ac ? <>
        <Readout label="na zwój" value={`${num(230 / n1, 2)} V`} />
        <Readout label="I₁" value={`${num(tr.i1, 1)} A`} color="var(--i)" /><Readout label="I₂" value={`${num(tr.i2, 1)} A`} color="var(--i)" />
        <Readout label="moc" value={`${num(tr.u2 * tr.i2, 0)} W`} color="var(--p)" />
      </> : <span>Stały strumień nie indukuje napięcia. Prąd pierwotny ogranicza tylko rezystancja drutu.</span>}
    >
      <Choice label="Zasilanie" value={ac} onChange={setAc} options={[{ value: true, label: 'AC 50 Hz' }, { value: false, label: 'DC' }]} />
      <Slider label="Zwoje N₁" min={120} max={900} step={20} value={n1} onChange={setN1} format={String} />
      <Slider label="Zwoje N₂" min={20} max={900} step={10} value={n2} onChange={setN2} format={String} />
    </SimFrame>
  );
}
