import type { CardInput, CardKind, EnergyMode } from '@/domain/schemas';

/** Literatura do sprawdzenia i pogłębienia. Karty nie cytują jej dosłownie. */
export const SOURCES = {
  TO: 'S. Bolkowski, Teoria obwodów elektrycznych',
  ME: 'A. Plamitzer, Maszyny elektryczne',
  MA: 'W. Krysicki, L. Włodarski, Analiza matematyczna w zadaniach',
  SR: 'Sz. Kujszczyk (red.), Elektroenergetyczne sieci rozdzielcze',
  AZ: 'W. Winkler, A. Wiszniewski, Automatyka zabezpieczeniowa w systemach elektroenergetycznych',
  EN: 'R. Barlik, M. Nowak, Poradnik inżyniera energoelektronika',
  H41: 'PN-HD 60364-4-41 Ochrona przed porażeniem elektrycznym',
  H52: 'PN-HD 60364-5-52 Oprzewodowanie',
  H6: 'PN-HD 60364-6 Sprawdzanie',
  E110: 'PN-EN 50110-1 Eksploatacja urządzeń elektrycznych',
  E160: 'PN-EN 50160 Parametry napięcia zasilającego',
  E898: 'PN-EN 60898-1 Wyłączniki nadprądowe',
  E1008: 'PN-EN 61008-1 Wyłączniki różnicowoprądowe',
  PLC: 'IEC 61131-3 Sterowniki programowalne: języki programowania',
  SOGL: 'Rozporządzenie Komisji (UE) 2017/1485 (SOGL)',
  PV: 'IEC 60904 Photovoltaic devices',
  BESS: 'IEC 62933 Electrical energy storage systems',
} as const;

type Src = keyof typeof SOURCES;
type Common = 'id' | 'kind' | 'concepts' | 'modes' | 'difficulty' | 'title' | 'body' | 'provenance';
type Extra<K extends CardKind> = Omit<Extract<CardInput, { kind: K }>, Common>;

const MODES: Record<string, EnergyMode> = { p: 'passive', a: 'active', d: 'deep' };
export const r = String.raw;

/** Skrócony zapis karty: rodzaj, id, pojęcia, tryby („pad”), trudność, źródło, tytuł, treść, reszta pól. */
export function card<K extends CardKind>(
  kind: K, id: string, concepts: string, modes: string, difficulty: number, src: Src, title: string, body: string, extra: Extra<K>,
): CardInput {
  const checked = (extra as { checks?: unknown[] }).checks?.length;
  return {
    ...extra, kind, id, title, body, difficulty,
    concepts: concepts.split(' '),
    modes: [...modes].map((m) => MODES[m] as EnergyMode),
    provenance: {
      origin: 'starter',
      author: 'Zestaw startowy opracowany z pomocą AI',
      status: checked ? 'auto-checked' : 'unverified',
      sources: [{ title: SOURCES[src], role: 'reference' }],
    },
  } as unknown as CardInput;
}

export const sim = (id: string, params?: Record<string, number>) => ({ type: 'sim' as const, id, ...(params ? { params } : {}) });
export const fig = (id: string) => ({ type: 'figure' as const, id });
export const tex = (s: string) => ({ type: 'tex' as const, tex: s });
export const chk = (expr: string, equals: number, tol = 0.02) => ({ expr, equals, tol });
