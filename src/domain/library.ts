import type { Card, Concept, ContentPack, Domain, LearningPath, UserCard } from './schemas';

/** Indeks treści: paczki wbudowane oraz zatwierdzone karty użytkownika. */
export interface Library {
  domains: Domain[];
  concepts: Map<string, Concept>;
  cards: Map<string, Card>;
  paths: LearningPath[];
  cardsByConcept: Map<string, Card[]>;
  dependents: Map<string, string[]>;
}

export const USER_DOMAIN: Domain = { id: 'user', name: 'Moje materiały', palette: 'slate' };

export function buildLibrary(packs: ContentPack[], userCards: UserCard[] = []): Library {
  const approved = userCards.filter((u) => u.state === 'approved');
  const domains = packs.flatMap((p) => p.domains);
  if (approved.some((u) => u.concepts.length > 0)) domains.push(USER_DOMAIN);

  const concepts = new Map<string, Concept>();
  for (const c of approved.flatMap((u) => u.concepts)) concepts.set(c.id, c);
  for (const c of packs.flatMap((p) => p.concepts)) concepts.set(c.id, c);

  const cards = new Map<string, Card>();
  for (const c of packs.flatMap((p) => p.cards)) cards.set(c.id, c);
  for (const u of approved) if (u.card.concepts.every((id) => concepts.has(id))) cards.set(u.card.id, u.card);

  const cardsByConcept = new Map<string, Card[]>();
  for (const card of cards.values()) {
    for (const id of card.concepts) cardsByConcept.set(id, [...(cardsByConcept.get(id) ?? []), card]);
  }
  const dependents = new Map<string, string[]>();
  for (const c of concepts.values()) {
    for (const p of c.prereqs) dependents.set(p, [...(dependents.get(p) ?? []), c.id]);
  }
  return { domains, concepts, cards, paths: packs.flatMap((p) => p.paths), cardsByConcept, dependents };
}

/** Błędy spójności paczki: brakujące odwołania, cykle, zły indeks odpowiedzi. */
export function validatePack(pack: ContentPack): string[] {
  const errors: string[] = [];
  const domainIds = new Set(pack.domains.map((d) => d.id));
  const concepts = new Map(pack.concepts.map((c) => [c.id, c]));
  if (concepts.size !== pack.concepts.length) errors.push('Powtórzone id pojęcia');
  const seen = new Set<string>();
  for (const c of pack.concepts) {
    if (!domainIds.has(c.domain)) errors.push(`${c.id}: nieznana dziedzina ${c.domain}`);
    for (const p of c.prereqs) if (!concepts.has(p)) errors.push(`${c.id}: nieznany prerekwizyt ${p}`);
  }
  for (const p of pack.paths) for (const c of p.concepts) if (!concepts.has(c)) errors.push(`${p.id}: nieznane pojęcie ${c}`);
  for (const card of pack.cards) {
    if (seen.has(card.id)) errors.push(`Powtórzone id karty ${card.id}`);
    seen.add(card.id);
    for (const c of card.concepts) if (!concepts.has(c)) errors.push(`${card.id}: nieznane pojęcie ${c}`);
    if ((card.kind === 'single' || card.kind === 'identify') && card.answer >= card.options.length)
      errors.push(`${card.id}: indeks odpowiedzi poza zakresem`);
  }
  const done = new Set<string>();
  const visit = (id: string, trail: string[]): void => {
    if (trail.includes(id)) { errors.push(`Cykl w grafie: ${[...trail, id].join(' → ')}`); return; }
    if (done.has(id)) return;
    for (const p of concepts.get(id)?.prereqs ?? []) visit(p, [...trail, id]);
    done.add(id);
  };
  for (const id of concepts.keys()) visit(id, []);
  return errors;
}
