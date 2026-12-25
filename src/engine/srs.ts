/**
 * Powtórki w odstępach. Uproszczony model inspirowany FSRS: stabilność S (dni, po których szansa
 * przypomnienia spada do 90%), trudność D (1..10) i potęgowa krzywa zapominania.
 * Parametry dobrano ręcznie; po zebraniu danych można je dopasować (patrz ROADMAP).
 */
export const DAY = 86_400_000;
export type Grade = 'again' | 'hard' | 'good' | 'easy';

export interface MemoryState {
  stability: number;
  difficulty: number;
  last: number;
  due: number;
  reps: number;
  lapses: number;
}

const MAX_INTERVAL = 365;
const INITIAL_STABILITY: Record<Grade, number> = { again: 0.007, hard: 0.8, good: 2.5, easy: 7 };
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function retrievability(m: Pick<MemoryState, 'stability' | 'last'>, now: number): number {
  const t = Math.max(0, now - m.last) / DAY;
  return 1 / (1 + t / (9 * m.stability));
}

export function review(prev: MemoryState | undefined, grade: Grade, now: number): MemoryState {
  if (!prev) {
    const stability = INITIAL_STABILITY[grade];
    return {
      stability, last: now, due: now + stability * DAY, reps: 1, lapses: grade === 'again' ? 1 : 0,
      difficulty: { again: 7, hard: 6, good: 5, easy: 3 }[grade],
    };
  }
  const r = retrievability(prev, now);
  const difficulty = clamp(prev.difficulty + { again: 1.4, hard: 0.6, good: -0.1, easy: -0.8 }[grade], 1, 10);
  let stability: number;
  if (grade === 'again') {
    // Po pomyłce wracamy szybko, ale ślad pamięciowy nie znika całkowicie.
    stability = clamp(prev.stability * 0.2, 0.007, 3);
  } else {
    // Im bliżej zapomnienia, tym więcej daje udane przypomnienie. Powtórka „od razu” nie daje prawie nic.
    const effort = Math.exp(1.8 * (1 - r)) - 1;
    const ease = (11 - difficulty) / 5;
    const bonus = { hard: 0.6, good: 1, easy: 1.4 }[grade];
    stability = prev.stability * (1 + 8 * effort * ease * bonus);
    // Świeża pomyłka: pierwsze poprawne przypomnienie przenosi kartę na kolejny dzień.
    if (prev.stability < 0.5) stability = Math.max(stability, 1);
    stability = Math.min(stability, MAX_INTERVAL);
  }
  // Losowości nie ma celowo: harmonogram musi się odtwarzać z dziennika zdarzeń.
  return {
    stability, difficulty, last: now, due: now + stability * DAY,
    reps: prev.reps + 1, lapses: prev.lapses + (grade === 'again' ? 1 : 0),
  };
}
