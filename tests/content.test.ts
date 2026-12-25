import katex from 'katex';
import { describe, expect, it } from 'vitest';
import { packs, starterPack } from '@/content';
import { checkHolds, evalExpr } from '@/domain/expr';
import { buildLibrary, validatePack } from '@/domain/library';
import { FIGURE_IDS, SIM_IDS } from '@/domain/visuals';

describe('paczka startowa', () => {
  const lib = buildLibrary(packs);
  it('jest spójna i ma wymagany rozmiar', () => {
    expect(validatePack(starterPack)).toEqual([]);
    expect(starterPack.cards.length).toBeGreaterThanOrEqual(60);
    expect(new Set(starterPack.cards.map((c) => c.kind)).size).toBe(16);
  });
  it('każde pojęcie ma kartę, a każdy tryb dość treści', () => {
    expect([...lib.concepts.keys()].filter((id) => !lib.cardsByConcept.has(id))).toEqual([]);
    for (const mode of ['passive', 'active', 'deep'] as const)
      expect(starterPack.cards.filter((c) => c.modes.includes(mode)).length).toBeGreaterThan(40);
  });
  it('tryb pasywny nie zawiera pytań ani zadań', () => {
    const forbidden = ['single', 'boolean', 'identify', 'flashcard', 'problem', 'derivation'];
    expect(starterPack.cards.filter((c) => c.modes.includes('passive') && forbidden.includes(c.kind))).toEqual([]);
  });
  it.each(starterPack.cards.flatMap((c) => c.checks.map((k) => [c.id, k] as const)))('obliczenie w %s się zgadza', (_id, check) => {
    expect(checkHolds(check), `${check.expr} = ${evalExpr(check.expr)}, zapisano ${check.equals}`).toBe(true);
  });
  it('każde zadanie ma sprawdzenie zgodne z odpowiedzią', () => {
    for (const c of starterPack.cards) {
      if (c.kind !== 'problem') continue;
      expect(c.checks.some((k) => Math.abs(evalExpr(k.expr) - c.answer) <= c.tolerance * Math.abs(c.answer)), c.id).toBe(true);
    }
  });
  it('wszystkie wzory się renderują, a wizualizacje istnieją', () => {
    for (const c of starterPack.cards) {
      for (const m of JSON.stringify(c).matchAll(/\$([^$]+)\$/g)) katex.renderToString(JSON.parse(`"${m[1]}"`) as string, { throwOnError: true });
      expect((JSON.stringify(c).match(/\$/g) ?? []).length % 2, c.id).toBe(0);
      if (c.kind === 'formula') katex.renderToString(c.tex, { throwOnError: true });
      if (c.kind === 'derivation' || c.kind === 'problem') for (const s of c.steps) if (s.tex) katex.renderToString(s.tex, { throwOnError: true });
      if (c.visual?.type === 'tex') katex.renderToString(c.visual.tex, { throwOnError: true });
      if (c.visual?.type === 'sim') expect(SIM_IDS).toContain(c.visual.id);
      if (c.visual?.type === 'figure') expect(FIGURE_IDS).toContain(c.visual.id);
    }
  });
});

describe('kalkulator wyrażeń', () => {
  it('liczy z właściwą kolejnością działań', () => {
    expect(evalExpr('2+3*4^2')).toBe(50);
    expect(evalExpr('-2^2')).toBe(-4);
    expect(evalExpr('2^-1')).toBe(0.5);
    expect(evalExpr('1.5e3/3')).toBe(500);
  });
  it('odrzuca wszystko, co nie jest wyrażeniem', () => {
    for (const bad of ['alert(1)', '1+', '2 3', 'constructor(1)', '']) expect(() => evalExpr(bad)).toThrow();
  });
});
