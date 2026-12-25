import { useState } from 'react';
import { useStore } from '@/app/store';
import { cardDue } from '@/engine/recommender';
import { DAY } from '@/engine/srs';
import { Choice } from '@/sims/kit';
import { Section } from '../kit';
import { KIND_LABEL } from '../labels';
import { Inline } from '../Rich';
import { go } from '../route';
import { Materials } from './Materials';
import { Page } from './Page';
import { SettingsPanel } from './SettingsPanel';

type Filter = 'favorite' | 'hard' | 'due' | 'reported';
const FILTERS: [Filter, string, string][] = [
  ['favorite', 'Zapisane', 'Dotknij „Zapisz” na karcie, aby znaleźć ją tutaj.'],
  ['hard', 'Trudne', 'Żadna karta nie jest oznaczona jako trudna.'],
  ['due', 'Zaplanowane', 'Żadna karta nie czeka na powtórkę.'],
  ['reported', 'Zgłoszone', 'Brak zgłoszeń błędów.'],
];

function Saved() {
  const lib = useStore((s) => s.lib);
  const cards = useStore((s) => s.progress.cards);
  const progress = useStore((s) => s.progress);
  const [filter, setFilter] = useState<Filter>('favorite');
  const [now] = useState(Date.now);
  const { openCard, record } = useStore.getState();
  const rows = [...lib.cards.values()].flatMap((card) => {
    const s = cards.get(card.id);
    if (!s) return [];
    const due = cardDue(card, progress);
    const ok = filter === 'due' ? due !== undefined : filter === 'reported' ? s.report !== undefined : s[filter];
    return ok ? [{ card, state: s, due: due ?? 0 }] : [];
  }).sort((a, b) => (filter === 'due' ? a.due - b.due : (b.state.lastSeen ?? 0) - (a.state.lastSeen ?? 0)));
  const empty = FILTERS.find(([f]) => f === filter)?.[2];
  const when = (t: number) => {
    const rtf = new Intl.RelativeTimeFormat('pl', { numeric: 'auto' });
    if (t <= now) return 'teraz';
    return t - now < DAY ? rtf.format(Math.ceil((t - now) / 3_600_000), 'hour') : rtf.format(Math.round((t - now) / DAY), 'day');
  };
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Filtr kart">
        {FILTERS.map(([f, label]) => <button key={f} type="button" aria-pressed={filter === f} className={`btn ${filter === f ? 'btn-main' : ''}`} onClick={() => setFilter(f)}>{label}</button>)}
      </div>
      {rows.length === 0 ? <p className="py-6 text-soft">{empty}</p> : (
        <ul className="grid gap-3 md:grid-cols-2">
          {rows.map(({ card, state, due }) => (
            <li key={card.id} data-palette={lib.domains.find((d) => d.id === lib.concepts.get(card.concepts[0] ?? '')?.domain)?.palette} className="flex flex-col gap-2 rounded-2xl p-4">
              <button type="button" className="text-left" onClick={() => { go('feed'); openCard(card.id); }}>
                <span className="block text-[14px] text-soft">{KIND_LABEL[card.kind]}{filter === 'due' ? ` · ${when(due)}` : ''}</span>
                <span className="font-bold"><Inline text={card.title} /></span>
              </button>
              {filter === 'reported' && <>
                <p className="text-[15px]">{state.report}</p>
                <button type="button" className="btn self-start" onClick={() => record({ type: 'report', cardId: card.id, text: state.report ?? '', open: false })}>Przywróć do strumienia</button>
              </>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function LibraryView() {
  const [tab, setTab] = useState<'saved' | 'materials' | 'settings'>('saved');
  const pending = useStore((s) => s.userCards.filter((c) => c.state === 'pending').length);
  return (
    <Page title="Biblioteka">
      <div className="max-w-[560px]"><Choice label="Sekcja" value={tab} onChange={setTab} options={[{ value: 'saved', label: 'Karty' }, { value: 'materials', label: pending ? `Materiały (${pending})` : 'Materiały' }, { value: 'settings', label: 'Ustawienia' }]} /></div>
      {tab === 'saved' ? <Section title="Twoje karty"><Saved /></Section> : tab === 'materials' ? <Materials /> : <SettingsPanel />}
    </Page>
  );
}
