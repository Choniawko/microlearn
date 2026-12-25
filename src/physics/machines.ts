/** Maszyny elektryczne i transformator. */
const TAU = 2 * Math.PI;

export const syncSpeedRpm = (f: number, polePairs: number) => (60 * f) / polePairs;

export type Phases = readonly [number, number, number];

/** Prądy symetrycznego układu trójfazowego (amplituda 1). order = -1 zamienia dwie fazy. */
export function threePhase(theta: number, order: 1 | -1 = 1): Phases {
  return [Math.cos(theta), Math.cos(theta - (order * TAU) / 3), Math.cos(theta + (order * TAU) / 3)];
}

/** Suma pól trzech uzwojeń o osiach co 120°. */
export function sumField(i: Phases): { x: number; y: number } {
  return i.reduce((s, v, k) => ({ x: s.x + v * Math.cos((k * TAU) / 3), y: s.y + v * Math.sin((k * TAU) / 3) }), { x: 0, y: 0 });
}

/** Położenia boków uzwojeń: bok k faza floor(k/2), znak +1 (prąd „do nas”) lub -1. */
export function statorWires(i: Phases, radius = 1): { x: number; y: number; current: number; phase: number }[] {
  return i.flatMap((current, k) => {
    // Oś pola fazy k leży pod kątem k·120°, więc jej boki leżą prostopadle do osi.
    const a = (k * TAU) / 3 + Math.PI / 2;
    return [
      { x: radius * Math.cos(a), y: radius * Math.sin(a), current, phase: k },
      { x: -radius * Math.cos(a), y: -radius * Math.sin(a), current: -current, phase: k },
    ];
  });
}

/** Pole B nieskończonych przewodów prostych (prawo Biota i Savarta), jednostki umowne: B = I/r. */
export function wireField(wires: readonly { x: number; y: number; current: number }[], x: number, y: number) {
  let bx = 0;
  let by = 0;
  for (const w of wires) {
    const dx = x - w.x;
    const dy = y - w.y;
    const r2 = Math.max(dx * dx + dy * dy, 1e-4);
    bx += (-w.current * dy) / r2;
    by += (w.current * dx) / r2;
  }
  return { bx, by };
}

/** Uproszczony wzór Klossa. */
export function klossTorque(slip: number, breakdownTorque: number, breakdownSlip: number): number {
  if (slip === 0) return 0;
  return (2 * breakdownTorque) / (slip / breakdownSlip + breakdownSlip / slip);
}

export const INDUCTION = { breakdownTorque: 130, breakdownSlip: 0.25, ratedTorque: 50 } as const;

/** Krok równania ruchu silnika indukcyjnego w jednostkach względnych: w = 1 to prędkość synchroniczna. */
export function inductionStep(w: number, load: number, dt: number, inertia = 60): number {
  const m = klossTorque(1 - w, INDUCTION.breakdownTorque, INDUCTION.breakdownSlip);
  // Moment oporowy jest bierny: hamuje, ale sam nie rozpędza wirnika wstecz.
  if (w <= 0 && m <= load) return 0;
  return Math.max(0, w + ((m - load) / inertia) * dt);
}

/** Poślizg ustalony na stabilnej części charakterystyki lub undefined, gdy load przekracza moment krytyczny. */
export function steadySlip(load: number, mk: number = INDUCTION.breakdownTorque, sk: number = INDUCTION.breakdownSlip): number | undefined {
  if (load > mk) return undefined;
  if (load === 0) return 0;
  const k = mk / load;
  return sk * (k - Math.sqrt(k * k - 1));
}

export interface SyncState { delta: number; dw: number }
/** Maszyna synchroniczna: kąt mocy delta i odchyłka prędkości dw. */
export function synchronousStep(s: SyncState, load: number, maxTorque: number, dt: number): SyncState {
  const inertia = 0.12;
  const damping = 0.5;
  const dw = s.dw + ((load - maxTorque * Math.sin(s.delta) - damping * s.dw) / inertia) * dt;
  return { dw, delta: s.delta + dw * dt };
}

export interface DcState { theta: number; w: number }
export const DC = { k: 0.5, r: 2, j: 0.02, friction: 0.012 } as const;
/**
 * Silnik DC z jednym zwojem. theta mierzona od położenia, w którym moment jest największy.
 * Komutator odwraca prąd zwoju co pół obrotu, więc moment zachowuje znak.
 */
export function dcTorque(s: DcState, u: number, commutator: boolean) {
  const geom = Math.cos(s.theta);
  const polarity = commutator ? (geom >= 0 ? 1 : -1) : 1;
  const emf = DC.k * geom * s.w;
  const coilCurrent = (u * polarity - emf) / DC.r;
  return { coilCurrent, supplyCurrent: coilCurrent * polarity, torque: DC.k * geom * coilCurrent, emf };
}
export function dcStep(s: DcState, u: number, load: number, commutator: boolean, dt: number): DcState {
  const { torque } = dcTorque(s, u, commutator);
  const resist = DC.friction * s.w + load * Math.tanh(s.w * 5);
  const w = s.w + ((torque - resist) / DC.j) * dt;
  return { w, theta: (s.theta + w * dt) % TAU };
}

export interface TransformerResult { u2: number; i2: number; i1: number; ratio: number; flux: number }
/** Transformator idealny z obciążeniem rezystancyjnym. flux = amplituda strumienia [Wb]. */
export function solveTransformer(u1: number, f: number, n1: number, n2: number, rLoad: number): TransformerResult {
  const ratio = n1 / n2;
  const u2 = f > 0 ? u1 / ratio : 0;
  const i2 = u2 / rLoad;
  return { u2, i2, i1: i2 / ratio, ratio, flux: f > 0 ? (Math.SQRT2 * u1) / (TAU * f * n1) : 0 };
}
