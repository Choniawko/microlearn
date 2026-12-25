/** Sieci i energetyka domowa. */
export const RHO_AL = 0.0283e-6; // Ω·m, aluminium w 20 °C
export const RHO_CU = 0.0175e-6;

export const conductorResistance = (rho: number, lengthM: number, areaMm2: number) => (rho * lengthM) / (areaMm2 * 1e-6);

/** Linia trójfazowa: moc p [W] odbierana przy napięciu międzyfazowym u [V] na końcu linii. */
export function lineLosses(p: number, u: number, cosPhi: number, rPhase: number) {
  const i = p / (Math.sqrt(3) * u * cosPhi);
  const loss = 3 * i * i * rPhase;
  return { i, loss, share: loss / (p + loss) };
}

export interface HemsInput { pvKwp: number; batteryKwh: number; loadKwh: number }
export interface HemsHour { pv: number; load: number; charge: number; soc: number; grid: number }
export interface HemsResult { hours: HemsHour[]; selfConsumption: number; selfSufficiency: number; exported: number; imported: number }

// Kształt dobowego zużycia gospodarstwa: poranny i wieczorny szczyt.
const LOAD_SHAPE = [2, 1.6, 1.5, 1.5, 1.6, 2, 3.5, 5, 4.5, 3.6, 3.4, 3.6, 4, 3.9, 3.7, 4, 5, 6.8, 8, 8.4, 7.8, 6.4, 4.4, 2.8];

/** Prosta strategia HEMS: nadwyżka do magazynu, niedobór z magazynu, reszta z siecią. Letni, słoneczny dzień. */
export function simulateHems({ pvKwp, batteryKwh, loadKwh }: HemsInput): HemsResult {
  const loadSum = LOAD_SHAPE.reduce((a, b) => a + b, 0);
  const eff = Math.sqrt(0.9);
  const maxPower = batteryKwh * 0.5;
  // Dwie doby: pierwsza ustala poranny stan naładowania.
  let soc = 0;
  let hours: HemsHour[] = [];
  for (let day = 0; day < 2; day++) {
    hours = LOAD_SHAPE.map((shape, h) => {
      const pv = h > 4 && h < 21 ? pvKwp * 0.8 * Math.sin((Math.PI * (h - 4)) / 17) ** 2 : 0;
      const load = (shape / loadSum) * loadKwh;
      const surplus = pv - load;
      let charge: number;
      if (surplus > 0) {
        charge = Math.min(surplus, maxPower, (batteryKwh - soc) / eff);
        soc += charge * eff;
      } else {
        charge = -Math.min(-surplus, maxPower, soc * eff);
        soc += charge / eff;
      }
      soc = Math.min(batteryKwh, Math.max(0, soc));
      return { pv, load, charge, soc, grid: load + charge - pv };
    });
  }
  const sum = (f: (x: HemsHour) => number) => hours.reduce((s, x) => s + f(x), 0);
  const pv = sum((x) => x.pv);
  const exported = sum((x) => Math.max(0, -x.grid));
  const imported = sum((x) => Math.max(0, x.grid));
  return { hours, exported, imported, selfConsumption: pv ? (pv - exported) / pv : 0, selfSufficiency: 1 - imported / loadKwh };
}
