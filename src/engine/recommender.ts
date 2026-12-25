import { isTestable, PURPOSE_BY_KIND, type Card, type Settings, type Slot } from '@/domain/schemas';
import type { Library } from '@/domain/library';
import { skillsNow, strength, type Progress } from './progress';
import { DAY } from './srs';

/**
 * Recommendation Engine w dwóch krokach:
 *  1. wybór rodzaju treści (slotu), któremu najbardziej brakuje do zadanych proporcji,
 *  2. ranking kart w slocie jako ważona suma niezależnych, wymiennych sygnałów.
 */
export interface FeedItem {
  uid: string;
  cardId: string;
  slot: Slot;
  reason: string;
}

export interface RecommendationContext {
  lib: Library;
  progress: Progress;
  settings: Settings;
  /** Dotychczasowy strumień; ostatni element jest najnowszy. */
  history: readonly FeedItem[];
  now: number;
  /** Tymczasowe skupienie na pojęciu wybranym z mapy. */
  focus?: string | undefined;
  random: () => number;
}

export interface Signal {
  id: string;
  weight: number;
  /** 0..1 */
  score: (card: Card, ctx: RecommendationContext) => number;
  reason?: (card: Card, ctx: RecommendationContext) => string;
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const mainConcept = (card: Card, ctx: RecommendationContext) => ctx.lib.concepts.get(card.concepts[0] ?? '');
const domainOf = (card: Card, ctx: RecommendationContext) => mainConcept(card, ctx)?.domain ?? '';
const RECENT_CARDS = 25;

/** Czy fundament jest gotowy: widziany albo założony przez deklarowany poziom startowy. */
function readiness(id: string, ctx: RecommendationContext): number {
  const c = ctx.lib.concepts.get(id);
  if (!c) return 1;
  const baseline = ctx.settings.baseline[c.domain] ?? 2;
  if (c.level < baseline) return 1;
  const s = skillsNow(ctx.progress.concepts.get(id), ctx.now);
  return clamp01(Math.max(s.familiarity * 1.4, s.recall, s.understanding, c.level === baseline ? 0.6 : 0));
}

const wrongRecently = (id: string, ctx: RecommendationContext) => {
  const m = ctx.progress.concepts.get(id)?.memory;
  return m !== undefined && m.stability < 1 && ctx.now - m.last < 3 * DAY;
};

export const DEFAULT_SIGNALS: Signal[] = [
  {
    id: 'goals', weight: 2,
    score: (card, ctx) => {
      const active = ctx.lib.paths.filter((p) => ctx.settings.goals.includes(p.id));
      if (active.length === 0) return 0.5;
      return active.filter((p) => card.concepts.some((c) => p.concepts.includes(c))).length / active.length;
    },
    reason: (card, ctx) => {
      const p = ctx.lib.paths.find((x) => ctx.settings.goals.includes(x.id) && x.concepts.includes(card.concepts[0] ?? ''));
      return p ? `Należy do Twojej ścieżki „${p.name}”` : 'Wspiera Twoje cele';
    },
  },
  {
    id: 'level', weight: 1.6,
    score: (card, ctx) => {
      const base = ctx.settings.baseline[domainOf(card, ctx)] ?? 2;
      const target = base + 1.5 * strength(ctx.progress.concepts.get(card.concepts[0] ?? ''), ctx.now) + (ctx.settings.mode === 'deep' ? 0.7 : 0);
      return clamp01(1 - Math.abs(card.difficulty - target) / 3);
    },
    reason: () => 'Pasuje do Twojego obecnego poziomu',
  },
  {
    id: 'prerequisites', weight: 2.2,
    score: (card, ctx) => {
      const pre = card.concepts.flatMap((c) => ctx.lib.concepts.get(c)?.prereqs ?? []).filter((c) => !card.concepts.includes(c));
      return pre.length === 0 ? 1 : pre.reduce((s, c) => s + readiness(c, ctx), 0) / pre.length;
    },
    reason: () => 'Znasz już pojęcia, na których się opiera',
  },
  {
    id: 'foundation', weight: 3.6,
    // Po pomyłce wzmacniamy samo pojęcie i jego fundamenty.
    score: (card, ctx) => {
      const own = card.concepts[0] ?? '';
      if (wrongRecently(own, ctx) && !isTestable(card)) return 1;
      return (ctx.lib.dependents.get(own) ?? []).some((d) => wrongRecently(d, ctx)) ? 0.7 : 0;
    },
    reason: () => 'Wzmacnia temat, który ostatnio sprawił trudność',
  },
  {
    id: 'extension', weight: 0.9,
    // Utrwalone fundamenty prowadzą do zastosowań.
    score: (card, ctx) => {
      const pre = mainConcept(card, ctx)?.prereqs ?? [];
      return pre.length ? Math.max(...pre.map((c) => strength(ctx.progress.concepts.get(c), ctx.now))) : 0;
    },
    reason: () => 'Rozwija temat, który już dobrze znasz',
  },
  {
    id: 'interest', weight: 1,
    score: (card, ctx) => (ctx.settings.interests[domainOf(card, ctx)] ?? 1) / 2,
    reason: () => 'Pasuje do Twoich zainteresowań',
  },
  {
    id: 'variety', weight: 2.4,
    score: (card, ctx) => {
      let penalty = 0;
      ctx.history.slice(-6).forEach((h, i, arr) => {
        const prev = ctx.lib.cards.get(h.cardId);
        if (!prev) return;
        const near = (i + 1) / arr.length;
        if (prev.concepts[0] === card.concepts[0]) penalty += 0.9 * near;
        if (domainOf(prev, ctx) === domainOf(card, ctx)) penalty += 0.22 * near;
        if (prev.kind === card.kind) penalty += 0.3 * near;
        if (prev.visual?.type === 'sim' && card.visual?.type === 'sim' && prev.visual.id === card.visual.id) penalty += 1;
      });
      return clamp01(1 - penalty);
    },
  },
  {
    id: 'freshness', weight: 1.5,
    score: (card, ctx) => {
      const last = ctx.progress.cards.get(card.id)?.lastSeen;
      return last === undefined ? 1 : clamp01((ctx.now - last) / (21 * DAY)) * 0.8;
    },
  },
  {
    id: 'visual', weight: 0.8,
    score: (card, ctx) => (ctx.settings.mode === 'passive' && card.visual && card.visual.type !== 'tex' ? 1 : 0),
  },
];

/** Kiedy karta domaga się powtórki. */
export function cardDue(card: Card, progress: Progress): number | undefined {
  const s = progress.cards.get(card.id);
  return s?.scheduledFor ?? s?.memory?.due;
}

interface Candidate { card: Card; urgency: number; reason: string }

function reviewCandidates(pool: Card[], ctx: RecommendationContext): Candidate[] {
  const out: Candidate[] = [];
  for (const card of pool) {
    const state = ctx.progress.cards.get(card.id);
    const due = cardDue(card, ctx.progress);
    if (due !== undefined && due <= ctx.now) {
      const manual = state?.scheduledFor !== undefined;
      out.push({ card, urgency: (manual ? 2 : 1.6) + clamp01((ctx.now - due) / (14 * DAY)), reason: manual ? 'Powtórka na Twoje życzenie' : 'Nadszedł termin powtórki' });
      continue;
    }
    // Karty niesprawdzające wiedzy odświeżają pojęcie, którego termin minął.
    const main = ctx.progress.concepts.get(card.concepts[0] ?? '');
    const conceptDue = main?.memory?.due;
    if (!isTestable(card) && conceptDue !== undefined && conceptDue <= ctx.now) {
      // W trybie pasywnym nie ma pytań, więc odświeżenie zastępuje sprawdzian, ale nie przesuwa terminu.
      out.push({ card, urgency: ctx.settings.mode === 'passive' ? 0.8 : 0.3, reason: 'Odświeża pojęcie przed powtórką' });
    } else if (state?.hard && ctx.now - (state.lastSeen ?? 0) > DAY) {
      out.push({ card, urgency: 0.5, reason: 'Oznaczono jako trudne' });
    } else if (!isTestable(card) && state?.lastSeen !== undefined && ctx.now - state.lastSeen > 3 * DAY) {
      out.push({ card, urgency: 0.2, reason: 'Przypomnienie wcześniejszej treści' });
    }
  }
  return out;
}

function candidatesFor(slot: Slot, pool: Card[], ctx: RecommendationContext): Candidate[] {
  if (slot === 'review') return reviewCandidates(pool, ctx);
  const seen = (c: Card) => (ctx.progress.cards.get(c.id)?.views ?? 0) > 0;
  const plain = (cards: Card[]) => cards.map((card) => ({ card, urgency: 0, reason: '' }));
  switch (slot) {
    case 'new': return plain(pool.filter((c) => PURPOSE_BY_KIND[c.kind] === 'learn' && !seen(c)));
    case 'apply': return plain(pool.filter((c) => PURPOSE_BY_KIND[c.kind] === 'apply' && !seen(c)));
    case 'fact': return plain(pool.filter((c) => PURPOSE_BY_KIND[c.kind] === 'fact' && !seen(c)));
    // Ćwiczenie jeszcze nierozwiązane; rozwiązane wracają wyłącznie jako powtórki.
    case 'exercise': return plain(pool.filter((c) => isTestable(c) && !ctx.progress.cards.get(c.id)?.memory));
  }
}

const SLOTS: Slot[] = ['new', 'review', 'exercise', 'apply', 'fact'];
const SLOT_WINDOW = 20;

/** Sloty od najbardziej niedoreprezentowanego względem zadanych proporcji. */
export function slotOrder(ctx: RecommendationContext): Slot[] {
  const total = SLOTS.reduce((s, k) => s + ctx.settings.mix[k], 0) || 1;
  const recent = ctx.history.slice(-SLOT_WINDOW);
  const deficit = (k: Slot) => (ctx.settings.mix[k] / total) * (recent.length + 1) - recent.filter((h) => h.slot === k).length;
  return SLOTS.filter((k) => ctx.settings.mix[k] > 0).sort((a, b) => deficit(b) - deficit(a));
}

export class RecommendationEngine {
  readonly signals: Signal[];
  constructor(signals: Signal[] = DEFAULT_SIGNALS) {
    this.signals = signals;
  }

  next(ctx: RecommendationContext): FeedItem | undefined {
    const allowed = [...ctx.lib.cards.values()].filter(
      (c) => c.modes.includes(ctx.settings.mode) && !ctx.progress.cards.get(c.id)?.report && c.provenance.status !== 'disputed',
    );
    // Przy małej bibliotece okno „niedawno widzianych” musi zostawić coś do wyboru.
    const window = Math.min(RECENT_CARDS, Math.floor(allowed.length * 0.6));
    const recent = new Set(window ? ctx.history.slice(-window).map((h) => h.cardId) : []);
    const pool = allowed.filter((c) => !recent.has(c.id));

    if (ctx.focus) {
      const focus = ctx.focus;
      const focused = pool.filter((c) => c.concepts.includes(focus));
      const pick = this.rank(focused.map((card) => ({ card, urgency: card.concepts[0] === focus ? 1 : 0, reason: 'Wybrane z mapy wiedzy' })), ctx);
      if (pick) return this.item(pick, isTestable(pick.card) ? 'exercise' : 'new', ctx);
    }
    for (const slot of slotOrder(ctx)) {
      const pick = this.rank(candidatesFor(slot, pool, ctx), ctx);
      if (pick) return this.item(pick, slot, ctx);
    }
    // Wszystko poznane i nic nie czeka na powtórkę: wracają treści najdawniej widziane.
    const pick = this.rank(pool.filter((c) => !isTestable(c)).map((card) => ({ card, urgency: 0, reason: 'Wraca po przerwie' })), ctx)
      ?? this.rank(pool.map((card) => ({ card, urgency: 0, reason: 'Dodatkowe ćwiczenie' })), ctx);
    return pick && this.item(pick, 'review', ctx);
  }

  extend(ctx: RecommendationContext, count: number): FeedItem[] {
    const history = [...ctx.history];
    const out: FeedItem[] = [];
    while (out.length < count) {
      const item = this.next({ ...ctx, history });
      if (!item) break;
      out.push(item);
      history.push(item);
    }
    return out;
  }

  private rank(candidates: Candidate[], ctx: RecommendationContext): Candidate | undefined {
    let best: { c: Candidate; total: number; reason: string } | undefined;
    for (const c of candidates) {
      let total = 3 * c.urgency + 0.6 * ctx.random();
      let top = 0;
      let reason = c.reason;
      for (const s of this.signals) {
        const v = s.weight * s.score(c.card, ctx);
        total += v;
        if (!c.reason && s.reason && v > top) { top = v; reason = s.reason(c.card, ctx); }
      }
      if (!best || total > best.total) best = { c, total, reason };
    }
    return best && { ...best.c, reason: best.reason };
  }

  private item(pick: Candidate, slot: Slot, ctx: RecommendationContext): FeedItem {
    const uid = `${ctx.now.toString(36)}-${ctx.history.length}-${Math.floor(ctx.random() * 1e9).toString(36)}`;
    return { uid, cardId: pick.card.id, slot, reason: pick.reason };
  }
}
