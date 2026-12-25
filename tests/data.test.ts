import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { createGenerator, LlmGenerator, RuleGenerator } from '@/ai/generators';
import { documentFromText } from '@/ai/importers';
import { chunkDocument, runPipeline } from '@/ai/pipeline';
import { jsonSchema } from '@/ai/providers/anthropic';
import { OpenAICompatibleProvider } from '@/ai/providers/openaiCompatible';
import { CardDraft, KnowledgeUnit, type LLMProvider, type LLMRequest } from '@/ai/types';
import { packs } from '@/content';
import { buildLibrary } from '@/domain/library';
import { IdbRepository } from '@/storage/idb';
import { createBackup, mergeById, parseBackup } from '@/storage/repository';
import { ev, lib, settings, T0 } from './helpers';

afterEach(() => vi.unstubAllGlobals());

describe('IndexedDB', () => {
  it('odtwarza stan po ponownym otwarciu i nie dubluje zdarzeń', async () => {
    const e = ev(T0, { type: 'favorite', cardId: 'c-ohm', on: true });
    const a = await IdbRepository.open('t1');
    await a.appendEvents([e]);
    await a.appendEvents([e]);
    await a.saveSettings(settings({ mode: 'deep' }));
    await a.saveFeed({ items: [{ uid: 'u', cardId: 'c-ohm', slot: 'new', reason: '' }], index: 0, savedAt: T0 });
    const s = await (await IdbRepository.open('t1')).load();
    expect(s.events).toEqual([e]);
    expect(s.settings?.mode).toBe('deep');
    expect(s.feed?.items).toHaveLength(1);
  });
  it('pomija uszkodzone rekordy zamiast blokować start', async () => {
    const r = await IdbRepository.open('t2');
    await r.appendEvents([{ id: 'zly', type: 'co?' } as never, ev(T0, { type: 'favorite', cardId: 'x', on: true })]);
    const s = await r.load();
    expect(s.events).toHaveLength(1);
    expect(s.skipped).toBe(1);
  });
});

describe('kopia danych', () => {
  const llm = { provider: 'anthropic' as const, baseUrl: '', model: '', apiKey: 'sk-tajne' };
  const data = { events: [ev(T0, { type: 'favorite', cardId: 'c-ohm', on: true })], userCards: [], documents: [], settings: settings({ llm }) };
  it('przechodzi zapis i odczyt, ale bez klucza API', () => {
    const text = JSON.stringify(createBackup(data));
    expect(text).not.toContain('sk-tajne');
    expect(parseBackup(text).events).toEqual(data.events);
  });
  it('odrzuca obce i uszkodzone pliki', () => {
    expect(() => parseBackup('nie json')).toThrow(/JSON/);
    expect(() => parseBackup('{"format":"inny"}')).toThrow(/MicroLearn/);
  });
  it('import dwa razy nie dubluje historii', () => {
    const once = mergeById([], data.events);
    expect(mergeById(once.merged, data.events).added).toEqual([]);
  });
});

const TEXT = `Prąd dotykowy to prąd płynący przez ciało człowieka przy dotyku części przewodzących.

Reaktancja jest to opór bierny cewki lub kondensatora zależny od częstotliwości. Krótkie. Dzisiaj na zajęciach omawialiśmy wiele spraw bez definicji.\fStrona druga. Statyzm oznacza względną zmianę częstotliwości wywołującą pełną zmianę mocy bloku.`;

describe('potok treści', () => {
  const doc = documentFromText('Notatki', TEXT);
  it('dzieli materiał bez gubienia tekstu i zachowuje numery stron', () => {
    expect(doc.pages.map((p) => p.n)).toEqual([1, 2]);
    const long = documentFromText('d', Array.from({ length: 3000 }, (_, i) => `słowo${i}`).join(' '));
    const chunks = chunkDocument(long);
    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.map((c) => c.text).join(' ').match(/słowo\d+/g)).toHaveLength(3000);
  });
  it('działa bez AI: definicje stają się kartami ze źródłem, które czekają na decyzję', async () => {
    const cards = await runPipeline(doc, new RuleGenerator(), { lib });
    expect(cards.length).toBe(6);
    expect(cards.every((c) => c.state === 'pending')).toBe(true);
    const known = cards.find((c) => c.card.title.startsWith('Reaktancja'));
    expect(known?.card.concepts).toEqual(['reactance']);
    expect(known?.concepts).toEqual([]);
    const statism = cards.find((c) => c.card.title.startsWith('Statyzm'));
    expect(statism?.card.provenance.sources[0]).toMatchObject({ page: 2, role: 'cited' });
    expect(statism?.issues.some((i) => i.severity === 'error')).toBe(false);
    expect(buildLibrary(packs, cards).cards.size).toBe(lib.cards.size);
    const approved = buildLibrary(packs, cards.map((c) => ({ ...c, state: 'approved' as const })));
    expect(approved.cards.size).toBe(lib.cards.size + 6);
    expect(approved.domains.at(-1)?.id).toBe('user');
  });

  const fake = (units: KnowledgeUnit[], drafts: CardDraft[], critique: unknown = []): LLMProvider => {
    const replies = [units, drafts, critique];
    return { id: 'fake', label: 'Test', generate: async <T>(r: LLMRequest<T>) => ({ data: r.schema.parse(replies.shift()), model: 'm1' }) };
  };
  const unit: KnowledgeUnit = { concept: 'Statyzm', conceptSummary: 's', prerequisites: ['Pochodna'], objective: 'o', statement: 's', quote: 'Statyzm oznacza względną zmianę częstotliwości', page: 2 };
  const draft: CardDraft = { unit: 0, kind: 'single', title: 'Pytanie?', body: '', back: '', options: ['A', 'B', 'C'], answerIndex: 1, why: 'bo', difficulty: 3, checks: [] };
  const second = documentFromText('d', TEXT.split('\f')[1]!);

  it('wykrywa zmyślony cytat, błędne obliczenie i zły indeks odpowiedzi', async () => {
    const page1 = { ...unit, page: 1 };
    const bad = [
      { ...draft, unit: 1, title: 'Zmyślony cytat' }, { ...draft, title: 'Błąd rachunkowy', checks: [{ expr: '3*230', equals: 700 }] },
      { ...draft, title: 'Zły indeks', answerIndex: 7 }, { ...draft, title: 'Dobra', checks: [{ expr: 'sqrt(2)*230', equals: 325 }] },
    ];
    const out = await runPipeline(second, new LlmGenerator(fake([page1, { ...page1, quote: 'Tego w tekście nie ma' }], bad, [{ card: 3, ok: false, problem: 'niejasne' }])), { lib });
    const issues = (t: string) => out.find((c) => c.card.title === t)!.issues;
    for (const t of ['Zmyślony cytat', 'Błąd rachunkowy', 'Zły indeks']) expect(issues(t).some((i) => i.severity === 'error'), t).toBe(true);
    expect(issues('Dobra')).toEqual([{ severity: 'warning', message: 'Recenzja modelu: niejasne' }]);
    expect(out[3]!.card.provenance).toMatchObject({ status: 'auto-checked', author: 'Test (m1)' });
    expect(out[3]!.concepts[0]?.prereqs).toEqual(['derivative']);
  });

  it('klient zgodny z OpenAI wysyła schemat i czytelnie zgłasza błędy', async () => {
    const calls: { url: string; body: { response_format: { type: string } } }[] = [];
    vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
      calls.push({ url, body: JSON.parse(init.body as string) });
      return new Response(JSON.stringify({ choices: [{ message: { content: '```json\n{"result":{"a":1}}\n```' } }] }));
    });
    const p = new OpenAICompatibleProvider({ baseUrl: 'http://localhost:11434/v1/', model: 'llama' });
    const req = { system: '', prompt: '', schema: z.object({ a: z.number() }) };
    expect(await p.generate(req)).toEqual({ data: { a: 1 }, model: 'llama' });
    expect(calls[0]?.url).toBe('http://localhost:11434/v1/chat/completions');
    expect(calls[0]?.body.response_format.type).toBe('json_schema');
    vi.stubGlobal('fetch', async () => new Response('x', { status: 500 }));
    await expect(p.generate(req)).rejects.toThrow(/500/);
    vi.stubGlobal('fetch', async () => { throw new TypeError('net'); });
    await expect(p.generate(req)).rejects.toThrow(/CORS/);
  });
  it('schemat dla modeli zamyka obiekty i nie zawiera nieobsługiwanych ograniczeń', () => {
    const s = JSON.stringify(jsonSchema(z.object({ result: z.array(CardDraft) })));
    expect(s).toContain('"additionalProperties":false');
    expect(s).not.toMatch(/"(?:minimum|maximum)":-?\d/);
  });
  it('brak modelu albo klucza daje jasny komunikat', () => {
    expect(() => createGenerator({ provider: 'anthropic', baseUrl: '', model: '', apiKey: 'k' })).toThrow(/nazwę modelu/);
    expect(() => createGenerator({ provider: 'anthropic', baseUrl: '', model: 'm', apiKey: '' })).toThrow(/klucz/);
    expect(createGenerator({ provider: 'offline', baseUrl: '', model: '', apiKey: '' })).toBeInstanceOf(RuleGenerator);
  });
});
