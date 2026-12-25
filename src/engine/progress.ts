import type { Card, EnergyMode, LearningEvent, Skill } from '@/domain/schemas';
import { isTestable } from '@/domain/schemas';
import type { Library } from '@/domain/library';
import { retrievability, review, type Grade, type MemoryState } from './srs';

/**
 * Projekcja dziennika zdarzeń na stan wiedzy. Ta sama lista zdarzeń zawsze daje ten sam wynik,
 * więc postęp można odtworzyć, scalić z innego urządzenia i przeliczyć po zmianie modelu.
 */
export interface ConceptState {
  familiarity: number;
  recall: number;
  understanding: number;
  application: number;
  /** Pamięć pojęcia: osłabia recall wraz z upływem czasu. */
  memory?: MemoryState;
  /** Obiektywne dowody (odpowiedzi i oceny przypomnienia). */
  evidence: number;
  correct: number;
  wrong: number;
  /** Dni z udanym dowodem. Utrwalenie wymaga co najmniej dwóch. */
  days: string[];
}

export interface CardState {
  views: number;
  dwellMs: number;
  firstSeen?: number;
  lastSeen?: number;
  favorite: boolean;
  understood: boolean;
  hard: boolean;
  report?: string;
  memory?: MemoryState;
  /** Powtórka ustawiona ręcznie. */
  scheduledFor?: number;
  answers: { ts: number; correct: boolean; given?: string }[];
}

export interface Progress {
  cards: Map<string, CardState>;
  concepts: Map<string, ConceptState>;
  modeMs: Record<EnergyMode, number>;
}

export type Level = 'none' | 'seen' | 'learning' | 'solid';

const SKILLS = ['familiarity', 'recall', 'understanding', 'application'] as const;
/** Ile najwyżej można „zdobyć” bez sprawdzianu. */
export const PASSIVE_FAMILIARITY_CAP = 0.6;
export const DECLARED_UNDERSTANDING_CAP = 0.25;
/** Powyżej tego limitu uznajemy, że telefon leżał odłożony. */
export const MAX_DWELL_MS = 180_000;
const MIN_READ_MS = 4_000;

export const emptyProgress = (): Progress => ({
  cards: new Map(), concepts: new Map(), modeMs: { passive: 0, active: 0, deep: 0 },
});
export const emptyCard = (): CardState => ({
  views: 0, dwellMs: 0, favorite: false, understood: false, hard: false, answers: [],
});
export const emptyConcept = (): ConceptState => ({
  familiarity: 0, recall: 0, understanding: 0, application: 0, evidence: 0, correct: 0, wrong: 0, days: [],
});

const towards = (v: number, target: number, k: number) => v + (target - v) * k;
const raiseTo = (v: number, cap: number, k: number) => (v >= cap ? v : towards(v, cap, k));

function measuredSkill(card: Card): Exclude<Skill, 'familiarity'> {
  if (card.kind === 'single' || card.kind === 'boolean') return card.measures;
  if (card.kind === 'problem') return 'application';
  if (card.kind === 'thought') return 'understanding';
  return 'recall';
}

const GRADE_VALUE: Record<Grade, number> = { again: 0, hard: 0.55, good: 0.85, easy: 1 };

/** Zwraca nową projekcję; nie modyfikuje poprzedniej. */
export function applyEvent(p: Progress, e: LearningEvent, lib: Library): Progress {
  const cards = new Map(p.cards);
  const concepts = new Map(p.concepts);
  const next = { cards, concepts, modeMs: { ...p.modeMs } };
  reduceInto(next, e, lib);
  return next;
}

export function replay(events: Iterable<LearningEvent>, lib: Library): Progress {
  const p = emptyProgress();
  for (const e of [...events].sort((a, b) => a.ts - b.ts || (a.id < b.id ? -1 : 1))) reduceInto(p, e, lib);
  return p;
}

function reduceInto(p: Progress, e: LearningEvent, lib: Library): void {
  const cs: CardState = { ...(p.cards.get(e.cardId) ?? emptyCard()) };
  p.cards.set(e.cardId, cs);
  if (e.type === 'view') {
    const dwell = Math.min(e.dwellMs, MAX_DWELL_MS);
    p.modeMs[e.mode] += dwell;
    cs.views += 1;
    cs.dwellMs += dwell;
    cs.firstSeen ??= e.ts;
    cs.lastSeen = e.ts;
  }
  if (e.type === 'favorite') cs.favorite = e.on;
  if (e.type === 'mark') {
    if (e.mark === 'understood') { cs.understood = e.on; if (e.on) cs.hard = false; }
    else { cs.hard = e.on; if (e.on) cs.understood = false; }
  }
  if (e.type === 'schedule') cs.scheduledFor = e.dueAt;
  if (e.type === 'report') { if (e.open) cs.report = e.text; else delete cs.report; }

  // Karta mogła zniknąć z biblioteki. Zdarzenie zostaje w dzienniku, ale nie wpływa na pojęcia.
  const card = lib.cards.get(e.cardId);
  if (!card) return;

  // Obejrzenie karty po terminie zamyka ręcznie ustawioną powtórkę, o ile karta niczego nie sprawdza.
  if (e.type === 'view' && cs.scheduledFor !== undefined && cs.scheduledFor <= e.ts && !isTestable(card)) delete cs.scheduledFor;

  let grade: Grade | undefined;
  if (e.type === 'answer') {
    cs.answers = [...cs.answers, { ts: e.ts, correct: e.correct, ...(e.given === undefined ? {} : { given: e.given }) }];
    grade = e.correct ? 'good' : 'again';
  }
  if (e.type === 'grade') grade = e.grade;
  if (grade) {
    cs.memory = review(cs.memory, grade, e.ts);
    delete cs.scheduledFor;
  }

  card.concepts.forEach((id, i) => {
    const w = i === 0 ? 1 : 0.4;
    const c: ConceptState = { ...(p.concepts.get(id) ?? emptyConcept()) };
    p.concepts.set(id, c);
    if (e.type === 'view' && e.dwellMs >= MIN_READ_MS) c.familiarity = raiseTo(c.familiarity, PASSIVE_FAMILIARITY_CAP, 0.25 * w);
    if (e.type === 'mark' && e.on && e.mark === 'understood') {
      c.familiarity = raiseTo(c.familiarity, PASSIVE_FAMILIARITY_CAP, 0.4 * w);
      c.understanding = raiseTo(c.understanding, DECLARED_UNDERSTANDING_CAP, 0.5 * w);
    }
    if (e.type === 'mark' && e.on && e.mark === 'hard') c.understanding = towards(c.understanding, 0, 0.25 * w);
    if (!grade) return;

    // Odpowiedź sprawdzona obiektywnie jest mocniejszym dowodem niż samoocena.
    const value = e.type === 'answer' ? Number(e.correct) : GRADE_VALUE[grade];
    const skill = measuredSkill(card);
    // Zgadywanie: sukces w pytaniu zamkniętym to słabszy dowód niż obliczenie wyniku.
    const guess = card.kind === 'boolean' ? 0.6 : card.kind === 'single' || card.kind === 'identify' ? 0.8 : 1;
    const strength = w * (value > 0 ? guess : 1) * (0.25 + 0.03 * card.difficulty);
    c[skill] = towards(c[skill], value, strength);
    if (value > 0) c.familiarity = towards(c.familiarity, 1, 0.3 * w);
    // Poprawne zastosowanie dowodzi też rozumienia; odwrotnie nie.
    if (skill === 'application' && value > 0) c.understanding = towards(c.understanding, value, strength * 0.6);
    if (i === 0) {
      c.evidence += 1;
      if (value > 0) c.correct += 1; else c.wrong += 1;
      c.memory = review(c.memory, grade, e.ts);
      const day = new Date(e.ts).toISOString().slice(0, 10);
      if (value > 0 && !c.days.includes(day)) c.days = [...c.days, day];
    }
  });
}

/** Wartości „na dziś”: recall maleje z czasem zgodnie z krzywą zapominania. */
export function skillsNow(c: ConceptState | undefined, now: number): Record<Skill, number> {
  if (!c) return { familiarity: 0, recall: 0, understanding: 0, application: 0 };
  const r = c.memory ? retrievability(c.memory, now) : 1;
  return { familiarity: c.familiarity, recall: c.recall * r, understanding: c.understanding, application: c.application };
}

/** Wynik oparty na dowodach; sama znajomość z oglądania go nie podnosi. */
export function strength(c: ConceptState | undefined, now: number): number {
  const s = skillsNow(c, now);
  const proven = [s.recall, s.understanding, s.application].sort((a, b) => b - a);
  return 0.75 * (proven[0] ?? 0) + 0.25 * (proven[1] ?? 0);
}

export function levelOf(c: ConceptState | undefined, now: number): Level {
  if (!c || c.familiarity < 0.1) return 'none';
  if (c.evidence === 0) return 'seen';
  return c.correct >= 3 && c.days.length >= 2 && strength(c, now) >= 0.5 ? 'solid' : 'learning';
}

export { SKILLS };
