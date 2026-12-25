import type { Card, Concept, SourceDocument, UserCard } from '@/domain/schemas';
import { USER_DOMAIN, type Library } from '@/domain/library';
import { newId } from '@/domain/id';
import type { CardDraft, Chunk, ContentGenerator, KnowledgeUnit } from './types';
import { verify } from './verify';

export type Stage = 'analyze' | 'compose' | 'critique' | 'verify';
export interface PipelineOptions { lib: Library; signal?: AbortSignal; onProgress?: (stage: Stage, done: number, total: number) => void; now?: number }

const MAX_CHUNK = 6000;

/** Fragmenty nie przekraczają granic stron, dzięki czemu każda karta zna stronę swojego źródła. */
export function chunkDocument(doc: SourceDocument): Chunk[] {
  return doc.pages.flatMap(({ n, text }) => {
    const chunks: Chunk[] = [];
    let buf = '';
    for (const para of text.split(/\n\s*\n/).flatMap((p) => (p.length > MAX_CHUNK ? (p.match(new RegExp(`[\\s\\S]{1,${MAX_CHUNK}}(?:\\s|$)`, 'g')) ?? [p]) : [p]))) {
      if (buf && buf.length + para.length > MAX_CHUNK) { chunks.push({ page: n, text: buf }); buf = ''; }
      buf += (buf ? '\n\n' : '') + para;
    }
    if (buf.trim()) chunks.push({ page: n, text: buf });
    return chunks;
  });
}

const slug = (s: string) => s.toLowerCase().replace(/ł/g, 'l').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);

/** Łączy nazwy pojęć z istniejącym grafem; nieznane stają się nowymi węzłami. */
export function resolveConcepts(unit: KnowledgeUnit, lib: Library): { ids: string[]; created: Concept[] } {
  const byName = (name: string) => [...lib.concepts.values()].find((c) => c.name.toLowerCase() === name.trim().toLowerCase());
  const known = byName(unit.concept);
  if (known) return { ids: [known.id], created: [] };
  const id = `user-${slug(unit.concept) || newId()}`;
  const prereqs = unit.prerequisites.flatMap((p) => byName(p)?.id ?? []);
  return { ids: [id], created: [{ id, name: unit.concept, domain: USER_DOMAIN.id, summary: unit.conceptSummary, level: 2, prereqs }] };
}

function toCard(d: CardDraft, unit: KnowledgeUnit, concepts: string[], doc: SourceDocument, author: string): Card {
  const base = {
    id: `gen-${newId()}`, version: 1, concepts, title: d.title.slice(0, 160), difficulty: Math.min(5, Math.max(1, Math.round(d.difficulty))),
    checks: d.checks.map((c) => ({ ...c, tol: 0.01 })),
    provenance: {
      origin: 'generated' as const, author, status: 'unverified' as const, notes: [],
      sources: [{ title: doc.title, role: 'cited' as const, documentId: doc.id, page: unit.page, quote: unit.quote }],
    },
  };
  switch (d.kind) {
    case 'explain': return { ...base, kind: 'explain', modes: ['passive', 'active'], body: d.body.slice(0, 1200) };
    case 'flashcard': return { ...base, kind: 'flashcard', modes: ['active', 'deep'], body: '', back: d.back };
    case 'single': return { ...base, kind: 'single', modes: ['active', 'deep'], body: '', options: d.options, answer: d.answerIndex, why: d.why, measures: 'understanding' };
    case 'boolean': return { ...base, kind: 'boolean', modes: ['active', 'deep'], body: '', answer: d.answerIndex === 1, why: d.why, measures: 'understanding' };
  }
}

/** Materiał → jednostki wiedzy → szkice → krytyka → weryfikacja. Wynik zawsze czeka na decyzję człowieka. */
export async function runPipeline(doc: SourceDocument, gen: ContentGenerator, opts: PipelineOptions): Promise<UserCard[]> {
  const { lib, signal, onProgress } = opts;
  const chunks = chunkDocument(doc);
  const known = [...lib.concepts.values()].map((c) => c.name);
  const out: UserCard[] = [];
  for (const [i, chunk] of chunks.entries()) {
    signal?.throwIfAborted();
    onProgress?.('analyze', i, chunks.length);
    const units = await gen.analyze(chunk, known, signal);
    if (units.length === 0) continue;
    onProgress?.('compose', i, chunks.length);
    const drafts = (await gen.compose(units, signal)).filter((d) => units[d.unit]);
    onProgress?.('critique', i, chunks.length);
    const critiques = gen.critique && drafts.length ? await gen.critique(units, drafts, signal) : [];
    drafts.forEach((d, k) => {
      const unit = units[d.unit] as KnowledgeUnit;
      const { ids, created } = resolveConcepts(unit, lib);
      const card = toCard(d, unit, ids, doc, gen.author);
      const issues = verify({ card, document: doc, lib, siblings: out.map((u) => u.card) });
      const review = critiques.find((c) => c.card === k);
      if (review && !review.ok) issues.push({ severity: 'warning', message: `Recenzja modelu: ${review.problem}` });
      if (card.checks.length && !issues.some((x) => x.severity === 'error')) card.provenance.status = 'auto-checked';
      out.push({ id: card.id, state: 'pending', createdAt: opts.now ?? Date.now(), documentId: doc.id, card, concepts: created, issues });
    });
  }
  onProgress?.('verify', chunks.length, chunks.length);
  return out;
}
