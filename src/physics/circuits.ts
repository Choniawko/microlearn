/** Obwody: wszystkie wielkości w jednostkach SI. */

/** Dokładny krok obwodu I rzędu: x dąży do target ze stałą czasową tau. Stabilny dla każdego dt. */
export const firstOrderStep = (x: number, target: number, dt: number, tau: number) => target + (x - target) * Math.exp(-dt / tau);

/** Szeregowy RC zasilany napięciem e. */
export const rcCurrent = (e: number, uc: number, r: number) => (e - uc) / r;
/** Szeregowy RL: napięcie na cewce. */
export const rlVoltage = (e: number, i: number, r: number) => e - i * r;

export const rmsToPeak = (rms: number) => rms * Math.SQRT2;

/** Wskaźniki mocy dla wartości skutecznych u, i oraz kąta phi (dodatni = obciążenie indukcyjne). */
export function acPower(u: number, i: number, phi: number) {
  const s = u * i;
  return { s, p: s * Math.cos(phi), q: s * Math.sin(phi), pf: Math.cos(phi) };
}

export interface LadderResult { i: number; i2: number; i3: number; u1: number; u23: number; req: number }
/** Źródło u, rezystor r1 w szereg z równoległym połączeniem r2 || r3. */
export function solveDivider(u: number, r1: number, r2: number, r3: number): LadderResult {
  const rp = (r2 * r3) / (r2 + r3);
  const req = r1 + rp;
  const i = u / req;
  const u23 = i * rp;
  return { i, i2: u23 / r2, i3: u23 / r3, u1: i * r1, u23, req };
}

export interface RlcResult { z: number; i: number; xl: number; xc: number; phi: number; ur: number; ul: number; uc: number }
/** Szeregowy RLC w stanie ustalonym, wartości skuteczne. */
export function solveRlc(u: number, f: number, r: number, l: number, c: number): RlcResult {
  const w = 2 * Math.PI * f;
  const xl = w * l;
  const xc = 1 / (w * c);
  const z = Math.hypot(r, xl - xc);
  const i = u / z;
  return { z, i, xl, xc, phi: Math.atan2(xl - xc, r), ur: i * r, ul: i * xl, uc: i * xc };
}
export const resonantFrequency = (l: number, c: number) => 1 / (2 * Math.PI * Math.sqrt(l * c));
export const seriesQ = (r: number, l: number, c: number) => Math.sqrt(l / c) / r;

/**
 * Prąd obwodu RL zasilanego impulsami PWM w stanie ustalonym, względem prądu przy pełnym napięciu.
 * `phase` to położenie w okresie 0..1, `tau` to stała czasowa wyrażona w okresach.
 */
export function pwmCurrent(phase: number, duty: number, tau: number): number {
  const q = Math.exp(-1 / tau);
  const a = Math.exp(-duty / tau);
  const lo = (q * (1 / a - 1)) / (1 - q);
  const hi = 1 - (1 - lo) * a;
  return phase < duty ? 1 - (1 - lo) * Math.exp(-phase / tau) : hi * Math.exp(-(phase - duty) / tau);
}
