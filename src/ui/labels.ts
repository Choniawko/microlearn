import type { CardKind, EnergyMode, VerificationStatus } from '@/domain/schemas';
import type { Level } from '@/engine/progress';

export const KIND_LABEL: Record<CardKind, string> = {
  explain: 'Wyjaśnienie', fact: 'Ciekawostka', animation: 'Animacja', simulation: 'Symulacja', schematic: 'Schemat', formula: 'Wzór',
  thought: 'Eksperyment myślowy', single: 'Pytanie', boolean: 'Prawda czy fałsz', flashcard: 'Fiszka', identify: 'Rozpoznaj', compare: 'Porównanie',
  mistake: 'Typowy błąd', practice: 'W praktyce', derivation: 'Krok po kroku', problem: 'Zadanie',
};
export const MODE_LABEL: Record<EnergyMode, string> = { passive: 'Niska', active: 'Średnia', deep: 'Wysoka' };
export const LEVEL_LABEL: Record<Level, string> = { solid: 'utrwalone', learning: 'w trakcie', seen: 'tylko widziane', none: 'jeszcze nie' };
export const STATUS_LABEL: Record<VerificationStatus, string> = {
  unverified: 'Niezweryfikowana przez człowieka',
  'auto-checked': 'Obliczenia sprawdzone automatycznie, treść niezweryfikowana przez człowieka',
  'human-approved': 'Zatwierdzona przez Ciebie',
  disputed: 'Zakwestionowana',
};

/** Polska odmiana rzeczownika po liczebniku. */
export function plural(n: number, one: string, few: string, many: string): string {
  if (n === 1) return `${n} ${one}`;
  const d = n % 10;
  const h = n % 100;
  return `${n} ${d >= 2 && d <= 4 && (h < 12 || h > 14) ? few : many}`;
}
