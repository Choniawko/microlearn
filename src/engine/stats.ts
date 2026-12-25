import type { Concept, LearningPath } from '@/domain/schemas';
import type { Library } from '@/domain/library';
import { levelOf, skillsNow, SKILLS, strength, type Level, type Progress } from './progress';
import { cardDue } from './recommender';
import { DAY } from './srs';

export type LevelCounts = Record<Level, number>;

export function countLevels(ids: Iterable<string>, p: Progress, now: number): LevelCounts {
  const out: LevelCounts = { none: 0, seen: 0, learning: 0, solid: 0 };
  for (const id of ids) out[levelOf(p.concepts.get(id), now)] += 1;
  return out;
}

export interface Overview {
  levels: LevelCounts;
  total: number;
  dueNow: number;
  dueWeek: number;
  /** Skuteczność powtórek: tylko drugie i kolejne podejścia do tej samej karty. */
  retention: { correct: number; total: number };
  firstTry: { correct: number; total: number };
  skills: Record<(typeof SKILLS)[number], number>;
  domains: { id: string; name: string; palette: string; levels: LevelCounts; total: number }[];
  mistakes: { cardId: string; title: string; wrong: number; total: number; lastGiven?: string }[];
  weak: { concept: Concept; strength: number; wrong: number; reason: string }[];
  strong: { concept: Concept; strength: number }[];
}

export function overview(lib: Library, p: Progress, now: number): Overview {
  const ids = [...lib.concepts.keys()];
  const retention = { correct: 0, total: 0 };
  const firstTry = { correct: 0, total: 0 };
  const mistakes: Overview['mistakes'] = [];
  let dueNow = 0;
  let dueWeek = 0;
  for (const card of lib.cards.values()) {
    const s = p.cards.get(card.id);
    if (!s) continue;
    const due = cardDue(card, p);
    if (due !== undefined && due <= now) dueNow += 1;
    else if (due !== undefined && due <= now + 7 * DAY) dueWeek += 1;
    s.answers.forEach((a, i) => {
      const bucket = i === 0 ? firstTry : retention;
      bucket.total += 1;
      if (a.correct) bucket.correct += 1;
    });
    const wrong = s.answers.filter((a) => !a.correct);
    const given = wrong.at(-1)?.given;
    if (wrong.length) mistakes.push({ cardId: card.id, title: card.title, wrong: wrong.length, total: s.answers.length, ...(given ? { lastGiven: given } : {}) });
  }

  const tested = ids.flatMap((id) => {
    const state = p.concepts.get(id);
    const concept = lib.concepts.get(id);
    return state && concept ? [{ concept, state, strength: strength(state, now) }] : [];
  });
  const hardConcepts = new Set([...p.cards].filter(([, s]) => s.hard).flatMap(([id]) => lib.cards.get(id)?.concepts.slice(0, 1) ?? []));
  const weak = tested
    .filter((t) => hardConcepts.has(t.concept.id) || (t.state.evidence > 0 && t.strength < 0.4))
    .sort((a, b) => a.strength - b.strength || b.state.wrong - a.state.wrong)
    .map((t) => ({
      concept: t.concept, strength: t.strength, wrong: t.state.wrong,
      reason: t.state.wrong ? `Błędne odpowiedzi: ${t.state.wrong}` : hardConcepts.has(t.concept.id) ? 'Oznaczono jako trudne' : 'Za mało dowodów',
    }));

  const evidenced = tested.filter((t) => t.state.evidence > 0);
  const skills = Object.fromEntries(
    SKILLS.map((k) => [k, evidenced.length ? evidenced.reduce((s, t) => s + skillsNow(t.state, now)[k], 0) / evidenced.length : 0]),
  ) as Overview['skills'];

  return {
    levels: countLevels(ids, p, now), total: ids.length, dueNow, dueWeek, retention, firstTry, skills,
    domains: lib.domains.map((d) => {
      const own = [...lib.concepts.values()].filter((c) => c.domain === d.id).map((c) => c.id);
      return { ...d, levels: countLevels(own, p, now), total: own.length };
    }),
    mistakes: mistakes.sort((a, b) => b.wrong - a.wrong),
    weak,
    strong: evidenced.filter((t) => t.strength >= 0.5).sort((a, b) => b.strength - a.strength).map(({ concept, strength: s }) => ({ concept, strength: s })),
  };
}

/** Następne kroki na ścieżce: niepoznane pojęcia, których prerekwizyty już widziano. */
export function pathProgress(path: LearningPath, lib: Library, p: Progress, now: number) {
  const levels = countLevels(path.concepts, p, now);
  const known = (id: string) => levelOf(p.concepts.get(id), now) !== 'none';
  const next = path.concepts
    .map((id) => lib.concepts.get(id))
    .filter((c): c is Concept => c !== undefined && !known(c.id))
    .sort((a, b) => Number(b.prereqs.every(known)) - Number(a.prereqs.every(known)) || a.level - b.level)
    .slice(0, 3);
  return { levels, total: path.concepts.length, next };
}
