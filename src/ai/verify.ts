import katex from 'katex';
import { Card, type SourceDocument, type UserCard } from '@/domain/schemas';
import { checkHolds, evalExpr } from '@/domain/expr';
import type { Library } from '@/domain/library';

export type Issue = UserCard['issues'][number];
export interface VerifyContext { card: Card; document: SourceDocument | undefined; lib: Library; siblings: Card[] }
/** Pojedynczy, niezależny sprawdzian. Nowe dopisuje się do listy VERIFIERS. */
export type Verifier = (ctx: VerifyContext) => Issue[];

const err = (message: string): Issue => ({ severity: 'error', message });
const warn = (message: string): Issue => ({ severity: 'warning', message });
const norm = (s: string) => s.toLowerCase().replace(/[\s\u00ad]+/g, ' ').replace(/[„”"“’']/g, '').trim();

export const textOf = (card: Card): string => {
  const parts: string[] = [card.title, card.body, card.details ?? ''];
  if (card.kind === 'flashcard') parts.push(card.back);
  if (card.kind === 'single' || card.kind === 'boolean') parts.push(card.why);
  if (card.kind === 'single') parts.push(...card.options);
  return parts.join('\n');
};

const structure: Verifier = ({ card }) => {
  const parsed = Card.safeParse(card);
  if (!parsed.success) return [err(`Niepoprawna budowa karty: ${parsed.error.issues[0]?.path.join('.')}`)];
  if (card.kind !== 'single') return [];
  if (card.answer >= card.options.length) return [err('Wskazana odpowiedź nie istnieje.')];
  return new Set(card.options.map(norm)).size < card.options.length ? [err('Odpowiedzi się powtarzają.')] : [];
};

const grounding: Verifier = ({ card, document }) => card.provenance.sources.flatMap((s) => {
  if (s.role !== 'cited' || !s.quote) return [];
  const page = document?.pages.find((p) => p.n === s.page);
  if (!page) return [err(`Źródło nie ma strony ${s.page ?? '?'}.`)];
  return norm(page.text).includes(norm(s.quote)) ? [] : [err('Cytatu nie ma na wskazanej stronie. Model mógł go wymyślić.')];
});

const arithmetic: Verifier = ({ card }) => {
  const issues = card.checks.flatMap((c) => {
    try {
      return checkHolds(c) ? [] : [err(`Obliczenie się nie zgadza: ${c.expr} = ${evalExpr(c.expr).toPrecision(4)}, a nie ${c.equals}.`)];
    } catch (e) {
      return [warn(`Nie udało się sprawdzić obliczenia: ${(e as Error).message}`)];
    }
  });
  const text = textOf(card);
  if (card.checks.length === 0 && /=\s*[\d.,]+/.test(text) && /\d\s*(?:[*/+·×-]|\\cdot|\\frac)/.test(text)) issues.push(warn('Karta zawiera obliczenie bez maszynowego sprawdzenia.'));
  return issues;
};

const formulas: Verifier = ({ card }) => {
  for (const m of textOf(card).matchAll(/\$([^$]+)\$/g)) {
    try { katex.renderToString(m[1] ?? '', { throwOnError: true }); } catch { return [err(`Niepoprawny zapis wzoru: ${m[1]}`)]; }
  }
  return [];
};

const duplicates: Verifier = ({ card, lib, siblings }) =>
  [...lib.cards.values(), ...siblings].some((c) => c.id !== card.id && norm(c.title) === norm(card.title) && c.kind === card.kind) ? [warn('Podobna karta już istnieje.')] : [];

const safety: Verifier = ({ card }) =>
  /poraż|napięci[ea] dotykow|różnicow|uziem|pod napięciem|230\s*V|400\s*V/i.test(textOf(card)) ? [warn('Temat dotyczy bezpieczeństwa. Porównaj treść z aktualną normą.')] : [];

export const VERIFIERS: Verifier[] = [structure, grounding, arithmetic, formulas, duplicates, safety];
export const verify = (ctx: VerifyContext): Issue[] => VERIFIERS.flatMap((v) => v(ctx));
