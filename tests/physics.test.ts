import { describe, expect, it } from 'vitest';
import * as C from '@/physics/circuits';
import * as M from '@/physics/machines';
import * as G from '@/physics/grid';

describe('obwody', () => {
  it('RC: po jednej stałej czasowej 63,2%, niezależnie od kroku', () => {
    let u = 0;
    for (let i = 0; i < 1000; i++) u = C.firstOrderStep(u, 10, 0.001, 1);
    expect(u).toBeCloseTo(6.3212, 3);
    expect(C.firstOrderStep(0, 10, 1, 1)).toBeCloseTo(u, 9);
  });
  it('spełnia prawa Kirchhoffa', () => {
    const s = C.solveDivider(12, 100, 220, 330);
    expect(s.i2 + s.i3).toBeCloseTo(s.i, 12);
    expect(s.u1 + s.u23).toBeCloseTo(12, 12);
  });
  it('RLC: w rezonansie prąd ogranicza tylko R, a UL = UC = Q·U', () => {
    const [r, l, c] = [10, 0.1, 100e-6];
    const f0 = C.resonantFrequency(l, c);
    const s = C.solveRlc(230, f0, r, l, c);
    expect(s.i).toBeCloseTo(23, 6);
    expect(s.ul).toBeCloseTo(C.seriesQ(r, l, c) * 230, 4);
    expect(s.ul).toBeCloseTo(s.uc, 6);
    expect(C.solveRlc(230, f0 / 2, r, l, c).phi).toBeLessThan(0);
    const off = C.solveRlc(230, 80, r, l, c);
    expect(Math.hypot(off.ur, off.ul - off.uc)).toBeCloseTo(230, 9);
  });
  it('trójkąt mocy się domyka', () => {
    const p = C.acPower(230, 10, 0.6);
    expect(p.p ** 2 + p.q ** 2).toBeCloseTo(p.s ** 2, 6);
  });
});

describe('maszyny', () => {
  it('pole trójfazowe ma stałą amplitudę 1,5 i wiruje zgodnie z kolejnością faz', () => {
    for (let t = 0; t < 6.28; t += 0.31) {
      const f = M.sumField(M.threePhase(t));
      expect(Math.hypot(f.x, f.y)).toBeCloseTo(1.5, 10);
      expect(Math.cos(Math.atan2(f.y, f.x) - t)).toBeCloseTo(1, 10);
      const rev = M.sumField(M.threePhase(t, -1));
      expect(Math.cos(Math.atan2(rev.y, rev.x) + t)).toBeCloseTo(1, 10);
    }
  });
  it('pole przewodów w środku stojana ma kierunek wektora sumy', () => {
    for (let t = 0; t < 6.28; t += 0.5) {
      const i = M.threePhase(t);
      const b = M.wireField(M.statorWires(i), 0, 0);
      const f = M.sumField(i);
      expect(b.bx / Math.hypot(b.bx, b.by)).toBeCloseTo(f.x / 1.5, 8);
      expect(b.by / Math.hypot(b.bx, b.by)).toBeCloseTo(f.y / 1.5, 8);
    }
  });
  it('wzór Klossa ma maksimum w poślizgu krytycznym', () => {
    expect(M.klossTorque(0.25, 130, 0.25)).toBeCloseTo(130);
    expect(M.klossTorque(0.2, 130, 0.25)).toBeLessThan(130);
    expect(M.klossTorque(0.3, 130, 0.25)).toBeLessThan(130);
  });
  it('silnik indukcyjny rozpędza się do poślizgu ustalonego i utyka powyżej momentu krytycznego', () => {
    let w = 0;
    for (let i = 0; i < 40000; i++) w = M.inductionStep(w, 50, 0.001);
    expect(1 - w).toBeCloseTo(M.steadySlip(50) as number, 4);
    expect(1 - w).toBeCloseTo(0.05, 2);
    for (let i = 0; i < 40000; i++) w = M.inductionStep(w, 140, 0.001);
    expect(w).toBe(0);
  });
  it('silnik synchroniczny ustala kąt mocy albo wypada z synchronizmu', () => {
    let s = { delta: 0, dw: 0 };
    for (let i = 0; i < 20000; i++) s = M.synchronousStep(s, 0.5, 1, 0.001);
    expect(s.delta).toBeCloseTo(Math.PI / 6, 3);
    for (let i = 0; i < 20000; i++) s = M.synchronousStep(s, 1.2, 1, 0.001);
    expect(s.delta).toBeGreaterThan(Math.PI);
  });
  it('silnik DC obraca się z komutatorem, a bez niego tylko się waha', () => {
    const run = (commutator: boolean) => {
      let s = { theta: 0.4, w: 0 };
      let turns = 0;
      for (let i = 0; i < 20000; i++) { const n = M.dcStep(s, 6, 0.05, commutator, 0.001); turns += n.w * 0.001; s = n; }
      return { ...s, turns: turns / 6.283 };
    };
    expect(run(true).turns).toBeGreaterThan(5);
    const stuck = run(false);
    expect(Math.abs(stuck.turns)).toBeLessThan(1);
    expect(Math.abs(stuck.w)).toBeLessThan(0.05);
  });
  it('idealny transformator zachowuje moc, a strumień zgadza się ze wzorem 4,44', () => {
    const t = M.solveTransformer(230, 50, 460, 48, 6);
    expect(t.u2).toBeCloseTo(24);
    expect(t.i1 * 230).toBeCloseTo(t.i2 * t.u2, 9);
    expect(4.4429 * 50 * 460 * t.flux).toBeCloseTo(230, 1);
    expect(M.solveTransformer(230, 0, 460, 48, 6).u2).toBe(0);
  });
});

describe('sieci', () => {
  it('10× wyższe napięcie to 100× mniejsze straty', () => {
    const a = G.lineLosses(1e6, 15e3, 0.95, 5);
    const b = G.lineLosses(1e6, 150e3, 0.95, 5);
    expect(a.loss / b.loss).toBeCloseTo(100, 6);
  });
  it('HEMS bilansuje energię w każdej godzinie, a magazyn poprawia autokonsumpcję', () => {
    const none = G.simulateHems({ pvKwp: 6, batteryKwh: 0, loadKwh: 12 });
    const bat = G.simulateHems({ pvKwp: 6, batteryKwh: 10, loadKwh: 12 });
    for (const h of bat.hours) {
      expect(h.pv + h.grid).toBeCloseTo(h.load + h.charge, 9);
      expect(h.soc).toBeGreaterThanOrEqual(0);
      expect(h.soc).toBeLessThanOrEqual(10);
    }
    expect(bat.selfConsumption).toBeGreaterThan(none.selfConsumption);
    expect(bat.selfSufficiency).toBeLessThanOrEqual(1);
  });
});

describe('PWM', () => {
  it.each([0.05, 0.3, 0.6, 0.95])('prąd jest ciągły i okresowy, a jego średnia równa się wypełnieniu (%s)', (d) => {
    const eps = 1e-9;
    expect(C.pwmCurrent(0, d, 1.5)).toBeCloseTo(C.pwmCurrent(1 - eps, d, 1.5), 6);
    expect(C.pwmCurrent(d - eps, d, 1.5)).toBeCloseTo(C.pwmCurrent(d, d, 1.5), 6);
    const n = 20_000;
    const mean = Array.from({ length: n }, (_, k) => C.pwmCurrent((k + 0.5) / n, d, 1.5)).reduce((a, b) => a + b, 0) / n;
    expect(mean).toBeCloseTo(d, 4);
  });
});
