import { z } from 'zod';
import { NumericCheck } from '@/domain/schemas';

/** Dowolny model językowy, zdalny lub lokalny. Jedyny obowiązek: zwrócić dane zgodne ze schematem. */
export interface LLMProvider {
  readonly id: string;
  readonly label: string;
  generate<T>(req: LLMRequest<T>): Promise<LLMResult<T>>;
}
export interface LLMRequest<T> { system: string; prompt: string; schema: z.ZodType<T>; signal?: AbortSignal | undefined }
export interface LLMResult<T> { data: T; model: string }

export class LLMError extends Error {
  override name = 'LLMError';
}

/** Atomowa jednostka wiedzy wydobyta z materiału. */
export const KnowledgeUnit = z.object({
  concept: z.string().describe('krótka nazwa pojęcia'),
  conceptSummary: z.string().describe('jedno zdanie wyjaśniające pojęcie'),
  prerequisites: z.array(z.string()).describe('nazwy pojęć, które trzeba znać wcześniej'),
  objective: z.string().describe('co uczący się ma umieć'),
  statement: z.string().describe('jedna samodzielna informacja'),
  quote: z.string().describe('dosłowny fragment materiału, z którego pochodzi informacja'),
  page: z.number().int().describe('numer strony materiału'),
});
export type KnowledgeUnit = z.infer<typeof KnowledgeUnit>;

export const CardDraft = z.object({
  unit: z.number().int().describe('indeks jednostki wiedzy, od 0'),
  kind: z.enum(['explain', 'flashcard', 'single', 'boolean']),
  title: z.string().describe('tytuł albo treść pytania'),
  body: z.string().describe('treść karty explain, w pozostałych pusty tekst'),
  back: z.string().describe('odpowiedź na fiszce, w pozostałych pusty tekst'),
  options: z.array(z.string()).describe('odpowiedzi dla single, w pozostałych pusta lista'),
  answerIndex: z.number().int().describe('indeks poprawnej odpowiedzi; dla boolean 1 = prawda, 0 = fałsz'),
  why: z.string().describe('uzasadnienie odpowiedzi'),
  difficulty: z.number().int().describe('od 1 do 5'),
  checks: z.array(NumericCheck.pick({ expr: true, equals: true })).describe('obliczenia do maszynowego sprawdzenia, np. expr "sqrt(2)*230", equals 325'),
});
export type CardDraft = z.infer<typeof CardDraft>;

export const Critique = z.object({ card: z.number().int(), ok: z.boolean(), problem: z.string() });
export type Critique = z.infer<typeof Critique>;

export interface Chunk { page: number; text: string }

/** Wymienne kroki potoku. LLM i reguły lokalne implementują to samo. */
export interface ContentGenerator {
  readonly author: string;
  analyze(chunk: Chunk, knownConcepts: string[], signal?: AbortSignal): Promise<KnowledgeUnit[]>;
  compose(units: KnowledgeUnit[], signal?: AbortSignal): Promise<CardDraft[]>;
  critique?(units: KnowledgeUnit[], drafts: CardDraft[], signal?: AbortSignal): Promise<Critique[]>;
}
