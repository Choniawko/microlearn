/** Rejestr identyfikatorów wizualizacji. Treść odwołuje się do nich po nazwie, UI dostarcza komponenty. */
export const SIM_IDS = ['rc', 'rl', 'sine', 'phase', 'field', 'induction', 'sync', 'dc', 'transformer', 'losses', 'kirchhoff', 'resonance', 'derivative', 'hems'] as const;
export type SimId = (typeof SIM_IDS)[number];

export const FIGURE_IDS = [
  'complex', 'fourier', 'thevenin', 'wire-field', 'phasors', 'power-triangle', 'compensation', 'three-phase', 'star-delta', 'harmonics',
  'laminations', 'nameplate', 'grid-levels', 'short-circuit', 'selectivity', 'symmetrical', 'frequency', 'tn-c-s', 'dev-rcd', 'dev-mcb',
  'sym-contactor', 'sym-disconnector', 'tcc', 'fault-loop', 'rcd', 'self-hold', 'plc-scan', 'pid-loop', 'scada', 'bridge', 'pwm', 'pv-iv', 'bess', 'droop',
] as const;
export type FigureId = (typeof FIGURE_IDS)[number];
