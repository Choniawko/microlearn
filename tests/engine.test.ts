import { describe, expect, it } from 'vitest';
import { DEFAULT_MIX, isTestable, type LearningEvent } from '@/domain/schemas';
import { applyEvent, emptyProgress, levelOf, replay, skillsNow, strength } from '@/engine/progress';
import { RecommendationEngine, type FeedItem } from '@/engine/recommender';
import { DAY, retrievability, review } from '@/engine/srs';
import { overview, pathProgress } from '@/engine/stats';
import { depths, layoutGraph } from '@/engine/graph';
import { ctx, ev, lib, settings, T0 } from './helpers';

const view = (t: number, cardId: string, dwellMs = 20_000) => ev(t, { type: 'view', cardId, dwellMs, mode: 'passive' });
const answer = (t: number, cardId: string, correct: boolean) => ev(t, { type: 'answer', cardId, correct });

describe('powtórki w odstępach', () => {
  it('po upływie stabilności szansa przypomnienia wynosi 90%', () => {
    expect(retrievability({ stability: 5, last: T0 }, T0 + 5 * DAY)).toBeCloseTo(0.9, 6);
  });
  it('udane powtórki wydłużają odstępy, pomyłka je skraca', () => {
    let m = review(undefined, 'good', T0);
    const gaps = [m.stability];
    for (let i = 0; i < 4; i++) { m = review(m, 'good', m.due); gaps.push(m.stability); }
    for (let i = 1; i < gaps.length; i++) expect(gaps[i]!).toBeGreaterThan(gaps[i - 1]! * 1.3);
    const failed = review(m, 'again', m.due);
    expect(failed.stability).toBeLessThan(m.stability / 2);
    expect(failed.lapses).toBe(1);
  });
  it('wkuwanie w kółko tego samego dnia nie wydłuża odstępu', () => {
    let m = review(undefined, 'good', T0);
    for (let i = 1; i <= 10; i++) m = review(m, 'good', T0 + i * 60_000);
    expect(m.stability).toBeLessThan(3);
  });
  it('po pomyłce karta wraca tego samego dnia, a potem następnego', () => {
    const fail = review(undefined, 'again', T0);
    expect(fail.due - T0).toBeLessThan(DAY / 24);
    expect(review(fail, 'good', fail.due).stability).toBeGreaterThanOrEqual(1);
  });
});

describe('metryki wiedzy', () => {
  it('samo oglądanie, nawet setki razy, nie daje opanowania', () => {
    const p = replay(Array.from({ length: 300 }, (_, i) => view(T0 + i * DAY, 'c-ohm')), lib);
    const c = p.concepts.get('ohm');
    expect(c?.familiarity).toBeLessThanOrEqual(0.6);
    expect(skillsNow(c, T0)).toMatchObject({ recall: 0, understanding: 0, application: 0 });
    expect(levelOf(c, T0)).toBe('seen');
  });
  it('przycisk „Rozumiem” to słaby dowód', () => {
    let p = emptyProgress();
    for (let i = 0; i < 50; i++) p = applyEvent(p, ev(T0 + i, { type: 'mark', cardId: 'c-ohm', mark: 'understood', on: true }), lib);
    expect(p.concepts.get('ohm')?.understanding).toBeLessThanOrEqual(0.25);
    expect(levelOf(p.concepts.get('ohm'), T0)).toBe('seen');
  });
  it('utrwalenie wymaga poprawnych odpowiedzi w różnych dniach', () => {
    const oneDay = replay([0, 1, 2, 3, 4, 5].map((i) => answer(T0 + i * 1000, 'c-parallel-quiz', true)), lib);
    expect(levelOf(oneDay.concepts.get('kirchhoff'), T0 + 6000)).toBe('learning');
    const days = [0, 3, 10, 25, 50, 90].map((d) => answer(T0 + d * DAY, 'c-parallel-quiz', true));
    expect(levelOf(replay(days, lib).concepts.get('kirchhoff'), T0 + 90 * DAY)).toBe('solid');
  });
  it('przypominanie słabnie z czasem, zadania budują zastosowanie', () => {
    const p = replay([ev(T0, { type: 'grade', cardId: 'm-complex-polar', grade: 'good' }), answer(T0, 'c-rc-problem', true)], lib);
    const c = p.concepts.get('complex');
    expect(skillsNow(c, T0 + 60 * DAY).recall).toBeLessThan(skillsNow(c, T0).recall);
    expect(p.concepts.get('rc')?.application).toBeGreaterThan(0.2);
  });
  it('odtworzenie dziennika daje to samo co stan narastający, w dowolnej kolejności zapisu', () => {
    const cards = [...lib.cards.values()];
    const events: LearningEvent[] = Array.from({ length: 400 }, (_, i) => {
      const card = cards[(i * 37) % cards.length]!;
      const t = T0 + i * 3_600_000;
      if (isTestable(card)) return answer(t, card.id, i % 3 !== 0);
      return i % 5 === 0 ? ev(t, { type: 'mark', cardId: card.id, mark: i % 2 ? 'hard' : 'understood', on: true }) : view(t, card.id);
    });
    let live = emptyProgress();
    for (const e of events) live = applyEvent(live, e, lib);
    const again = replay([...events].reverse(), lib);
    for (const [id, c] of live.concepts) expect(again.concepts.get(id)).toEqual(c);
    for (const [id, c] of live.cards) expect(again.cards.get(id)).toEqual(c);
  });
  it('zdarzenia usuniętej karty nie psują projekcji', () => {
    expect(() => replay([view(T0, 'nie-ma-takiej'), answer(T0, 'nie-ma-takiej', true)], lib)).not.toThrow();
  });
});

/** Symuluje użytkownika przewijającego strumień. */
function scroll(steps: number, mode: 'passive' | 'active' | 'deep', opts: { days?: number; accuracy?: number } = {}) {
  const engine = new RecommendationEngine();
  const c = ctx({ settings: settings({ mode, goals: lib.paths.map((p) => p.id) }) });
  let progress = c.progress;
  const history: FeedItem[] = [];
  for (let i = 0; i < steps; i++) {
    const now = T0 + (i * (opts.days ?? 0.02) * DAY) / steps;
    const item = engine.next({ ...c, progress, history, now });
    if (!item) throw new Error(`Pusty strumień w kroku ${i}`);
    history.push(item);
    progress = applyEvent(progress, view(now, item.cardId), lib);
    if (isTestable(lib.cards.get(item.cardId)!)) progress = applyEvent(progress, answer(now + 1, item.cardId, i % 10 < 10 * (opts.accuracy ?? 0.8)), lib);
  }
  return { history, progress };
}

describe('silnik rekomendacji', () => {
  it.each(['passive', 'active', 'deep'] as const)('tryb %s nigdy się nie kończy i respektuje poziom energii', (mode) => {
    const { history } = scroll(400, mode, { days: 30 });
    expect(history).toHaveLength(400);
    for (const h of history) expect(lib.cards.get(h.cardId)!.modes).toContain(mode);
  });
  it('nie pokazuje tej samej karty dwa razy blisko siebie i zmienia tematy', () => {
    const { history } = scroll(120, 'passive');
    history.forEach((h, i) => expect(history.slice(Math.max(0, i - 15), i).some((x) => x.cardId === h.cardId)).toBe(false));
    const concept = (h: FeedItem) => lib.cards.get(h.cardId)!.concepts[0];
    const repeats = history.slice(1, 50).filter((h, i) => concept(h) === concept(history[i]!)).length;
    expect(repeats).toBeLessThan(4);
  });
  it('trzyma zadane proporcje, gdy każdy rodzaj treści jest dostępny', () => {
    // Codzienna nauka przez miesiąc zapewnia powtórki; liczymy okno, w którym nic się jeszcze nie wyczerpało.
    const { history } = scroll(60, 'active', { days: 20 });
    const share = (s: string) => (history.slice(20).filter((h) => h.slot === s).length / 40) * 100;
    expect(Math.abs(share('new') - DEFAULT_MIX.new)).toBeLessThan(13);
    expect(Math.abs(share('review') - DEFAULT_MIX.review)).toBeLessThan(13);
  });
  it('proporcje są konfigurowalne', () => {
    const engine = new RecommendationEngine();
    const items = engine.extend(ctx({ settings: settings({ mode: 'active', mix: { new: 0, review: 0, exercise: 100, apply: 0, fact: 0 } }) }), 12);
    expect(items.every((i) => isTestable(lib.cards.get(i.cardId)!))).toBe(true);
  });
  it('wraca do karty po terminie i pomija zgłoszone', () => {
    const engine = new RecommendationEngine();
    const only = settings({ mode: 'active', mix: { new: 0, review: 100, exercise: 0, apply: 0, fact: 0 } });
    const wrong = replay([answer(T0, 'c-rc-quiz', false)], lib);
    expect(engine.next(ctx({ progress: wrong, now: T0 + DAY, settings: only }))?.cardId).toBe('c-rc-quiz');
    const reported = applyEvent(wrong, ev(T0 + 1, { type: 'report', cardId: 'c-rc-quiz', text: 'x', open: true }), lib);
    expect(engine.next(ctx({ progress: reported, now: T0 + DAY, settings: only }))?.cardId).not.toBe('c-rc-quiz');
  });
  it('ręcznie zamówiona powtórka trafia do strumienia', () => {
    const p = replay([view(T0, 'c-sqrt3'), ev(T0 + 1, { type: 'schedule', cardId: 'c-sqrt3', dueAt: T0 + DAY })], lib);
    const items = new RecommendationEngine().extend(ctx({ progress: p, now: T0 + DAY + 1 }), 5);
    expect(items.find((i) => i.cardId === 'c-sqrt3')?.reason).toMatch(/życzenie/);
  });
  it('po pomyłce podsuwa wyjaśnienia tego samego tematu lub jego fundamentów', () => {
    const p = replay([answer(T0, 'p-slip-start', false), answer(T0 + 1, 'p-slip-start', false)], lib);
    const score = (progress: typeof p) => {
      const items = new RecommendationEngine().extend(ctx({ progress, now: T0 + 1000 }), 10);
      const related = new Set(['slip', ...lib.concepts.get('slip')!.prereqs]);
      return items.filter((i) => related.has(lib.cards.get(i.cardId)!.concepts[0]!)).length;
    };
    expect(score(p)).toBeGreaterThan(score(emptyProgress()));
  });
  it('skupienie na pojęciu pokazuje jego karty', () => {
    const items = new RecommendationEngine().extend(ctx({ focus: 'induction-motor' }), 2);
    for (const i of items) expect(lib.cards.get(i.cardId)!.concepts).toContain('induction-motor');
  });
});

describe('statystyki i graf', () => {
  it('nie pokazują postępu bez dowodów', () => {
    const o = overview(lib, scroll(60, 'passive').progress, T0 + DAY);
    expect(o.levels.solid + o.levels.learning).toBe(0);
    expect(o.levels.seen).toBeGreaterThan(20);
    expect(o.strong).toEqual([]);
  });
  it('zbierają błędy i słabe strony', () => {
    const p = replay([answer(T0, 'c-rc-quiz', false), answer(T0 + DAY, 'c-rc-quiz', false)], lib);
    const o = overview(lib, p, T0 + 2 * DAY);
    expect(o.mistakes[0]).toMatchObject({ cardId: 'c-rc-quiz', wrong: 2 });
    expect(o.weak[0]?.concept.id).toBe('rc');
    expect(o.retention).toEqual({ correct: 0, total: 1 });
    expect(strength(p.concepts.get('rc'), T0)).toBe(0);
  });
  it('ścieżka podpowiada pojęcia, których fundamenty już znasz', () => {
    const { next } = pathProgress(lib.paths[0]!, lib, emptyProgress(), T0);
    expect(next.length).toBe(3);
    expect(next[0]!.prereqs).toEqual([]);
  });
  it('w układzie grafu prerekwizyty leżą zawsze wyżej, a węzły się nie nakładają', () => {
    const { nodes, edges } = layoutGraph(lib);
    const y = new Map(nodes.map((n) => [n.id, n.y]));
    for (const e of edges) expect(y.get(e.from)!).toBeLessThan(y.get(e.to)!);
    expect(new Set(nodes.map((n) => `${n.x}|${n.y}`)).size).toBe(nodes.length);
    expect(depths(lib).get('slip')).toBeGreaterThan(depths(lib).get('rotating-field')!);
  });
});
