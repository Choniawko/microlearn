import { useState } from 'react';
import { useStore } from '@/app/store';
import type { Card } from '@/domain/schemas';
import { levelOf, SKILLS, skillsNow } from '@/engine/progress';
import type { FeedItem } from '@/engine/recommender';
import { Meter, Section, Sheet } from '../kit';
import { LEVEL_LABEL, STATUS_LABEL } from '../labels';
import { Rich } from '../Rich';
import { go } from '../route';

const SKILL_INFO = {
  familiarity: ['Znajomość', 'Kontakt z tematem. Samo oglądanie podnosi ją najwyżej do 60%.'],
  recall: ['Przypominanie', 'Czy wiedza wraca bez podpowiedzi. Maleje z czasem.'],
  understanding: ['Rozumienie', 'Odpowiedzi na pytania o przyczyny i skutki.'],
  application: ['Zastosowanie', 'Rozwiązane zadania i decyzje praktyczne.'],
} as const;

export function SkillMeters({ values, hints }: { values: Record<(typeof SKILLS)[number], number>; hints?: boolean }) {
  return <div className="flex flex-col gap-3">{SKILLS.map((k) => <Meter key={k} label={SKILL_INFO[k][0]} value={values[k]} {...(hints ? { hint: SKILL_INFO[k][1] } : {})} />)}</div>;
}

function ConceptChips({ ids, onPick }: { ids: string[]; onPick: (id: string) => void }) {
  const lib = useStore((s) => s.lib);
  return (
    <div className="flex flex-wrap gap-2">
      {ids.map((id) => <button key={id} type="button" className="btn text-left" onClick={() => onPick(id)}>{lib.concepts.get(id)?.name ?? id}</button>)}
    </div>
  );
}

/** Pojęcie i jego sąsiedztwo w grafie wiedzy. */
export function ConceptSheet({ id: initial, onClose }: { id: string; onClose: () => void }) {
  const [id, setId] = useState(initial);
  const [now] = useState(Date.now);
  const lib = useStore((s) => s.lib);
  const state = useStore((s) => s.progress.concepts.get(id));
  const concept = lib.concepts.get(id);
  if (!concept) return null;
  const palette = lib.domains.find((d) => d.id === concept.domain)?.palette;
  const next = lib.dependents.get(id) ?? [];
  return (
    <Sheet title={concept.name} onClose={onClose} palette={palette}>
      <p>{concept.summary}</p>
      <button type="button" className="btn btn-main" onClick={() => { onClose(); go('feed'); useStore.getState().focusConcept(id); }}>Pokaż karty o tym temacie</button>
      <Section title={`Twoja wiedza: ${LEVEL_LABEL[levelOf(state, now)]}`}><SkillMeters values={skillsNow(state, now)} /></Section>
      {concept.prereqs.length > 0 && <Section title="Opiera się na"><ConceptChips ids={concept.prereqs} onPick={setId} /></Section>}
      {next.length > 0 && <Section title="Prowadzi do"><ConceptChips ids={next} onPick={setId} /></Section>}
    </Sheet>
  );
}

function Provenance({ card }: { card: Card }) {
  const p = card.provenance;
  return (
    <Section title="Skąd ta karta">
      <ul className="flex flex-col gap-1.5 text-[15px]">
        <li>{p.author}, wersja {card.version}</li>
        <li>{STATUS_LABEL[p.status]}</li>
        {p.sources.map((s, i) => (
          <li key={i}>
            {s.role === 'cited' ? 'Źródło: ' : 'Sprawdź w: '}{s.title}{s.page ? `, s. ${s.page}` : ''}
            {s.quote && <blockquote className="mt-1 border-l-2 border-ink pl-3 text-soft">{s.quote}</blockquote>}
          </li>
        ))}
      </ul>
    </Section>
  );
}

export function DetailsSheet({ card, locked, onClose, palette }: { card: Card; /** Wyjaśnienie zdradziłoby odpowiedź. */ locked: boolean; onClose: () => void; palette: string | undefined }) {
  const [concept, setConcept] = useState<string>();
  if (concept) return <ConceptSheet id={concept} onClose={onClose} />;
  return (
    <Sheet title={card.title.includes('$') ? 'Dokładniej' : card.title} onClose={onClose} palette={palette}>
      {locked ? <p>Wyjaśnienie pojawi się po Twojej odpowiedzi.</p> : card.details && <Rich text={card.details} />}
      <Section title="Powiązane pojęcia"><ConceptChips ids={card.concepts} onPick={setConcept} /></Section>
      <Provenance card={card} />
    </Sheet>
  );
}

export function ActionsSheet({ card, item, onClose, palette }: { card: Card; item: FeedItem; onClose: () => void; palette: string | undefined }) {
  const [concept, setConcept] = useState<string>();
  const [text, setText] = useState('');
  const { record, notify, remindIn } = useStore.getState();
  const lib = useStore((s) => s.lib);
  const reported = useStore((s) => s.progress.cards.get(card.id)?.report !== undefined);
  if (concept) return <ConceptSheet id={concept} onClose={onClose} />;
  const remind = (days: number, label: string) => {
    remindIn(card.id, days);
    notify(`Karta wróci ${label}.`);
    onClose();
  };
  const neighbours = [...new Set(card.concepts.flatMap((c) => [c, ...(lib.concepts.get(c)?.prereqs ?? []), ...(lib.dependents.get(c) ?? [])]))].slice(0, 9);
  return (
    <Sheet title="Ta karta" onClose={onClose} palette={palette}>
      <Section title="Przypomnij mi">
        <div className="flex flex-wrap gap-2">
          {([[1, 'Jutro', 'jutro'], [3, 'Za 3 dni', 'za 3 dni'], [7, 'Za tydzień', 'za tydzień'], [30, 'Za miesiąc', 'za miesiąc']] as const).map(([d, l, n]) => <button key={d} type="button" className="btn" onClick={() => remind(d, n)}>{l}</button>)}
        </div>
      </Section>
      <Section title="Powiązane pojęcia"><ConceptChips ids={neighbours} onPick={setConcept} /></Section>
      <Section title="Dlaczego ją widzisz"><p className="text-[15px]">{item.reason}.</p></Section>
      <Provenance card={card} />
      <Section title="Zgłoś błąd merytoryczny" note="Zgłoszona karta znika ze strumienia i czeka w Bibliotece.">
        {reported ? <p>Ta karta jest już zgłoszona.</p> : (
          <form className="flex flex-col gap-2" onSubmit={(e) => { e.preventDefault(); record({ type: 'report', cardId: card.id, text: text.trim(), open: true }); notify('Zgłoszenie zapisane. Znajdziesz je w Bibliotece.'); onClose(); }}>
            <label className="sr-only" htmlFor="report">Opis błędu</label>
            <textarea id="report" className="field" rows={3} value={text} onChange={(e) => setText(e.target.value)} placeholder="Co się nie zgadza?" />
            <button type="submit" className="btn self-start" disabled={!text.trim()}>Zgłoś</button>
          </form>
        )}
      </Section>
    </Sheet>
  );
}
