import { z } from 'zod';

/** Modele danych. Schematy Zod są jedynym źródłem prawdy; typy TS są z nich wyprowadzane. */

export const EnergyMode = z.enum(['passive', 'active', 'deep']);
export type EnergyMode = z.infer<typeof EnergyMode>;

export const Skill = z.enum(['familiarity', 'recall', 'understanding', 'application']);
export type Skill = z.infer<typeof Skill>;

/** Rola treści w miksie strumienia. */
export const Purpose = z.enum(['learn', 'exercise', 'apply', 'fact']);
export type Purpose = z.infer<typeof Purpose>;

const id = z.string().min(1).max(120);
const level = z.number().int().min(1).max(5);

export const Domain = z.object({
  id,
  name: z.string(),
  /** Nazwa palety kolorów z styles/index.css, nie konkretny kolor. */
  palette: z.enum(['teal', 'plum', 'brick', 'blue', 'ochre', 'moss', 'slate', 'rose']),
});
export type Domain = z.infer<typeof Domain>;

export const Concept = z.object({
  id,
  name: z.string().min(1),
  domain: id,
  summary: z.string(),
  level,
  prereqs: z.array(id).default([]),
});
export type Concept = z.infer<typeof Concept>;

export const LearningPath = z.object({
  id,
  name: z.string(),
  subtitle: z.string(),
  note: z.string(),
  concepts: z.array(id),
});
export type LearningPath = z.infer<typeof LearningPath>;

export const Source = z.object({
  title: z.string(),
  /** cited: treść pochodzi stąd; reference: gdzie sprawdzić i pogłębić temat. */
  role: z.enum(['cited', 'reference']),
  documentId: id.optional(),
  page: z.number().int().positive().optional(),
  quote: z.string().optional(),
});
export type Source = z.infer<typeof Source>;

/** Obliczenie, które da się odtworzyć maszynowo. */
export const NumericCheck = z.object({
  expr: z.string(),
  equals: z.number(),
  /** Dopuszczalny błąd względny. */
  tol: z.number().positive().default(0.02),
});
export type NumericCheck = z.infer<typeof NumericCheck>;

export const VerificationStatus = z.enum(['unverified', 'auto-checked', 'human-approved', 'disputed']);
export type VerificationStatus = z.infer<typeof VerificationStatus>;

export const Provenance = z.object({
  origin: z.enum(['starter', 'generated', 'user']),
  /** Kto lub co utworzyło kartę, np. nazwa modelu. */
  author: z.string(),
  sources: z.array(Source).default([]),
  status: VerificationStatus,
  notes: z.array(z.string()).default([]),
});
export type Provenance = z.infer<typeof Provenance>;

export const Visual = z.discriminatedUnion('type', [
  z.object({ type: z.literal('sim'), id, params: z.record(z.string(), z.number()).optional() }),
  z.object({ type: z.literal('figure'), id }),
  z.object({ type: z.literal('tex'), tex: z.string() }),
]);
export type Visual = z.infer<typeof Visual>;

const base = z.object({
  id,
  version: z.number().int().positive().default(1),
  /** Pierwsze pojęcie jest główne; wynik ćwiczenia liczy się przede wszystkim dla niego. */
  concepts: z.array(id).min(1),
  modes: z.array(EnergyMode).min(1),
  difficulty: level,
  title: z.string().min(1).max(160),
  body: z.string().max(1200).default(''),
  /** Rozwinięcie dostępne na żądanie. */
  details: z.string().optional(),
  visual: Visual.optional(),
  checks: z.array(NumericCheck).default([]),
  provenance: Provenance,
});

const steps = z.array(z.object({ text: z.string(), tex: z.string().optional() })).min(1);

export const Card = z.discriminatedUnion('kind', [
  base.extend({ kind: z.literal('explain') }),
  base.extend({ kind: z.literal('fact') }),
  base.extend({ kind: z.literal('animation'), visual: Visual }),
  base.extend({ kind: z.literal('simulation'), visual: Visual }),
  base.extend({ kind: z.literal('schematic'), visual: Visual }),
  base.extend({
    kind: z.literal('formula'),
    tex: z.string(),
    terms: z.array(z.object({ symbol: z.string(), meaning: z.string() })),
  }),
  base.extend({ kind: z.literal('thought'), reveal: z.string() }),
  base.extend({
    kind: z.literal('single'),
    options: z.array(z.string()).min(2).max(5),
    answer: z.number().int().min(0),
    why: z.string(),
    /** Jaki rodzaj wiedzy faktycznie sprawdza to pytanie. */
    measures: Skill.exclude(['familiarity']).default('understanding'),
  }),
  base.extend({
    kind: z.literal('boolean'),
    answer: z.boolean(),
    why: z.string(),
    measures: Skill.exclude(['familiarity']).default('understanding'),
  }),
  base.extend({ kind: z.literal('flashcard'), back: z.string() }),
  base.extend({
    kind: z.literal('identify'),
    visual: Visual,
    options: z.array(z.string()).min(2).max(5),
    answer: z.number().int().min(0),
    why: z.string(),
  }),
  base.extend({
    kind: z.literal('compare'),
    left: z.string(),
    right: z.string(),
    rows: z.array(z.object({ aspect: z.string(), left: z.string(), right: z.string() })).min(2),
  }),
  base.extend({ kind: z.literal('mistake'), wrong: z.string(), correct: z.string() }),
  base.extend({ kind: z.literal('practice') }),
  base.extend({ kind: z.literal('derivation'), steps }),
  base.extend({
    kind: z.literal('problem'),
    unit: z.string(),
    answer: z.number(),
    /** Tolerancja względna odpowiedzi. */
    tolerance: z.number().positive().default(0.03),
    steps,
  }),
]);
export type Card = z.infer<typeof Card>;
export type CardInput = z.input<typeof Card>;
export type CardKind = Card['kind'];
export type CardOf<K extends CardKind> = Extract<Card, { kind: K }>;

export const ContentPack = z.object({
  id,
  title: z.string(),
  domains: z.array(Domain),
  concepts: z.array(Concept),
  paths: z.array(LearningPath),
  cards: z.array(Card),
});
export type ContentPack = z.infer<typeof ContentPack>;

/* ---------- Zdarzenia: jedyny trwały zapis nauki ---------- */

const eventBase = z.object({ id, ts: z.number(), device: z.string(), cardId: id });

export const LearningEvent = z.discriminatedUnion('type', [
  eventBase.extend({ type: z.literal('view'), dwellMs: z.number().min(0), mode: EnergyMode }),
  /** Odpowiedź sprawdzona obiektywnie. */
  eventBase.extend({ type: z.literal('answer'), correct: z.boolean(), given: z.string().optional() }),
  /** Samoocena przypomnienia: fiszka lub eksperyment myślowy. */
  eventBase.extend({ type: z.literal('grade'), grade: z.enum(['again', 'hard', 'good', 'easy']) }),
  /** Deklaracje użytkownika. To słaby dowód wiedzy. */
  eventBase.extend({ type: z.literal('mark'), mark: z.enum(['understood', 'hard']), on: z.boolean() }),
  eventBase.extend({ type: z.literal('favorite'), on: z.boolean() }),
  eventBase.extend({ type: z.literal('schedule'), dueAt: z.number() }),
  eventBase.extend({ type: z.literal('report'), text: z.string(), open: z.boolean() }),
]);
export type LearningEvent = z.infer<typeof LearningEvent>;
type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
export type NewLearningEvent = DistributiveOmit<LearningEvent, 'id' | 'ts' | 'device'>;

/* ---------- Ustawienia ---------- */

export const FeedMix = z.object({
  new: z.number().min(0),
  review: z.number().min(0),
  exercise: z.number().min(0),
  apply: z.number().min(0),
  fact: z.number().min(0),
});
export type FeedMix = z.infer<typeof FeedMix>;
export type Slot = keyof FeedMix;

export const DEFAULT_MIX: FeedMix = { new: 35, review: 25, exercise: 20, apply: 15, fact: 5 };

export const LlmSettings = z.object({
  provider: z.enum(['offline', 'openai-compatible', 'anthropic']).default('offline'),
  baseUrl: z.string().default('http://localhost:11434/v1'),
  model: z.string().default(''),
  /** Zostaje na urządzeniu; eksport danych go pomija. */
  apiKey: z.string().default(''),
});
export type LlmSettings = z.infer<typeof LlmSettings>;

export const Settings = z.object({
  mode: EnergyMode.default('passive'),
  theme: z.enum(['system', 'light', 'dark']).default('system'),
  motion: z.enum(['system', 'full', 'reduced']).default('system'),
  mix: FeedMix.default(DEFAULT_MIX),
  /** Aktywne ścieżki. */
  goals: z.array(id).default([]),
  /** Zainteresowanie dziedziną 0..2 (1 = neutralne). */
  interests: z.record(z.string(), z.number().min(0).max(2)).default({}),
  /** Deklarowany poziom startowy w dziedzinie 1..5. */
  baseline: z.record(z.string(), z.number().min(1).max(5)).default({}),
  llm: LlmSettings.default({ provider: 'offline', baseUrl: 'http://localhost:11434/v1', model: '', apiKey: '' }),
});
export type Settings = z.infer<typeof Settings>;

/* ---------- Materiały i karty użytkownika ---------- */

export const SourceDocument = z.object({
  id,
  title: z.string(),
  addedAt: z.number(),
  pages: z.array(z.object({ n: z.number().int().positive(), text: z.string() })),
});
export type SourceDocument = z.infer<typeof SourceDocument>;

export const UserCard = z.object({
  id,
  state: z.enum(['pending', 'approved', 'rejected']),
  createdAt: z.number(),
  documentId: id.optional(),
  card: Card,
  /** Nowe pojęcia wprowadzane przez kartę, spoza paczki startowej. */
  concepts: z.array(Concept).default([]),
  issues: z.array(z.object({ severity: z.enum(['error', 'warning', 'info']), message: z.string() })).default([]),
});
export type UserCard = z.infer<typeof UserCard>;

export const Backup = z.object({
  format: z.literal('microlearn-backup'),
  version: z.literal(1),
  exportedAt: z.string(),
  settings: Settings,
  events: z.array(LearningEvent),
  userCards: z.array(UserCard),
  documents: z.array(SourceDocument),
});
export type Backup = z.infer<typeof Backup>;

export const PURPOSE_BY_KIND: Record<CardKind, Purpose> = {
  explain: 'learn', animation: 'learn', simulation: 'learn', schematic: 'learn', formula: 'learn',
  thought: 'learn', compare: 'learn', mistake: 'learn', derivation: 'learn',
  fact: 'fact', practice: 'apply',
  single: 'exercise', boolean: 'exercise', flashcard: 'exercise', identify: 'exercise', problem: 'exercise',
};

export const isTestable = (card: Card): boolean => PURPOSE_BY_KIND[card.kind] === 'exercise';
