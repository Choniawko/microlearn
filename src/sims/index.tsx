import type { ComponentType } from 'react';
import type { SimId } from '@/domain/visuals';
import { KirchhoffSim, ResonanceSim } from './Dc';
import { RcSim, RlSim } from './FirstOrder';
import { HemsSim, LossesSim } from './Grid';
import type { SimProps } from './kit';
import { DcSim, FieldSim, InductionSim, SyncSim, TransformerSim } from './Machines';
import { DerivativeSim, PhaseSim, SineSim } from './Waves';

export const SIMS: Record<SimId, ComponentType<SimProps>> = {
  rc: RcSim, rl: RlSim, sine: SineSim, phase: PhaseSim, field: FieldSim, induction: InductionSim, sync: SyncSim, dc: DcSim,
  transformer: TransformerSim, losses: LossesSim, kirchhoff: KirchhoffSim, resonance: ResonanceSim, derivative: DerivativeSim, hems: HemsSim,
};
