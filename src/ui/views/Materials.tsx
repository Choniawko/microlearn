import { useRef, useState } from 'react';
import { useStore } from '@/app/store';
import { createGenerator } from '@/ai/generators';
import { documentFromFile, documentFromText } from '@/ai/importers';
import { runPipeline, type Stage } from '@/ai/pipeline';
import { verify } from '@/ai/verify';
import type { Card, SourceDocument, UserCard } from '@/domain/schemas';
import { Section } from '../kit';
import { KIND_LABEL, plural } from '../labels';
import { Inline, Rich } from '../Rich';

const STAGE: Record<Stage, string> = { analyze: 'Szukam pojęć', compose: 'Układam karty', critique: 'Recenzuję', verify: 'Sprawdzam' };

function Preview({ card }: { card: Card }) {
  return (
    <div className="flex flex-col gap-2">
      <p className="text-[14px] text-soft">{KIND_LABEL[card.kind]}</p>
      <p className="font-bold"><Inline text={card.title} /></p>
      {card.body && <Rich text={card.body} />}
      {card.kind === 'flashcard' && <Rich text={card.back} />}
      {card.kind === 'single' && <ul className="list-disc pl-5">{card.options.map((o, i) => <li key={i} className={i === card.answer ? 'font-bold' : ''}><Inline text={o} />{i === card.answer ? ' (poprawna)' : ''}</li>)}</ul>}
      {card.kind === 'boolean' && <p className="font-bold">{card.answer ? 'Prawda' : 'Fałsz'}</p>}
      {(card.kind === 'single' || card.kind === 'boolean') && <Rich text={card.why} />}
    </div>
  );
}

function Editor({ item, onDone }: { item: UserCard; onDone: () => void }) {
  const { lib, documents, putUserCards } = useStore.getState();
  const main = item.card.kind === 'flashcard' ? item.card.back : item.card.kind === 'single' || item.card.kind === 'boolean' ? item.card.why : item.card.body;
  const [title, setTitle] = useState(item.card.title);
  const [text, setText] = useState(main);
  const save = () => {
    const base = { title: title.trim(), version: item.card.version + 1 };
    const card = (item.card.kind === 'flashcard' ? { ...item.card, ...base, back: text } : item.card.kind === 'single' || item.card.kind === 'boolean' ? { ...item.card, ...base, why: text } : { ...item.card, ...base, body: text }) as Card;
    putUserCards([{ ...item, card, issues: verify({ card, document: documents.find((d) => d.id === item.documentId), lib, siblings: [] }) }]);
    onDone();
  };
  return (
    <div className="flex flex-col gap-2">
      <label className="text-[14px]">Tytuł<input className="field" value={title} onChange={(e) => setTitle(e.target.value)} /></label>
      <label className="text-[14px]">Treść<textarea className="field" rows={4} value={text} onChange={(e) => setText(e.target.value)} /></label>
      <div className="flex gap-2"><button type="button" className="btn btn-main" disabled={!title.trim()} onClick={save}>Zapisz zmiany</button><button type="button" className="btn" onClick={onDone}>Anuluj</button></div>
    </div>
  );
}

function Review({ item }: { item: UserCard }) {
  const putUserCards = useStore((s) => s.putUserCards);
  const [editing, setEditing] = useState(false);
  const blocked = item.issues.some((i) => i.severity === 'error');
  const src = item.card.provenance.sources[0];
  const decide = (state: 'approved' | 'rejected') => putUserCards([{
    ...item, state, card: { ...item.card, provenance: { ...item.card.provenance, status: state === 'approved' ? 'human-approved' : item.card.provenance.status } },
  }]);
  return (
    <li className="flex flex-col gap-3 rounded-2xl bg-raised p-4" data-testid="review-card">
      {editing ? <Editor item={item} onDone={() => setEditing(false)} /> : <Preview card={item.card} />}
      {src?.quote && <blockquote className="border-l-2 border-ink pl-3 text-[15px] text-soft">{src.quote}<footer className="mt-1 not-italic">{src.title}, s. {src.page}</footer></blockquote>}
      {item.issues.length > 0 && <ul className="flex flex-col gap-1 text-[15px]">{item.issues.map((i, k) => <li key={k}><strong>{i.severity === 'error' ? 'Błąd: ' : 'Uwaga: '}</strong>{i.message}</li>)}</ul>}
      {!editing && <div className="flex flex-wrap gap-2">
        <button type="button" className="btn btn-main" disabled={blocked} onClick={() => decide('approved')}>Zatwierdź</button>
        <button type="button" className="btn" onClick={() => setEditing(true)}>Popraw</button>
        <button type="button" className="btn" onClick={() => decide('rejected')}>Odrzuć</button>
      </div>}
    </li>
  );
}

export function Materials() {
  const { addDocument, removeDocument, putUserCards } = useStore.getState();
  const documents = useStore((s) => s.documents);
  const userCards = useStore((s) => s.userCards);
  const llm = useStore((s) => s.settings.llm);
  const [title, setTitle] = useState('');
  const [text, setText] = useState('');
  const [status, setStatus] = useState<string>();
  const [error, setError] = useState<string>();
  const abort = useRef<AbortController>(undefined);
  const file = useRef<HTMLInputElement>(null);
  const pending = userCards.filter((c) => c.state === 'pending');

  const attempt = async (work: () => Promise<void>) => {
    setError(undefined);
    try { await work(); } catch (e) { if (!abort.current?.signal.aborted) setError(e instanceof Error ? e.message : String(e)); } finally { setStatus(undefined); abort.current = undefined; }
  };
  const generate = (doc: SourceDocument) => attempt(async () => {
    abort.current = new AbortController();
    const cards = await runPipeline(doc, createGenerator(llm), {
      lib: useStore.getState().lib, signal: abort.current.signal,
      onProgress: (stage, done, total) => setStatus(`${STAGE[stage]}: fragment ${Math.min(done + 1, total)} z ${total}`),
    });
    if (cards.length === 0) throw new Error(llm.provider === 'offline' ? 'Nie znaleziono zdań definicyjnych („X to…”, „X jest to…”). Tekst opisowy wymaga modelu językowego: wybierz go w ustawieniach.' : 'Model nie znalazł treści nadającej się na karty.');
    putUserCards(cards);
  });

  return (
    <div className="flex flex-col gap-9">
      <Section title="Dodaj materiał" note={llm.provider === 'offline' ? 'Pracujesz bez modelu AI. Karty powstaną ze zdań definicyjnych, a tekst zostanie na tym urządzeniu.' : 'Tekst materiału zostanie wysłany do modelu wybranego w ustawieniach.'}>
        <div className="flex max-w-[620px] flex-col gap-3">
          <label className="text-[15px]">Tytuł<input className="field" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="np. Notatki z maszyn elektrycznych" /></label>
          <label className="text-[15px]">Tekst<textarea className="field" rows={6} value={text} onChange={(e) => setText(e.target.value)} placeholder="Wklej notatki" /></label>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn btn-main" disabled={!text.trim() || status !== undefined} onClick={() => void attempt(async () => { const d = documentFromText(title, text); addDocument(d); setTitle(''); setText(''); await generate(d); })}>Dodaj i utwórz karty</button>
            <button type="button" className="btn" disabled={status !== undefined} onClick={() => file.current?.click()}>Wybierz plik PDF lub tekstowy</button>
            <input ref={file} type="file" accept=".pdf,.txt,.md,text/plain,application/pdf" className="hidden" onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (f) void attempt(async () => { setStatus('Czytam plik'); const d = await documentFromFile(f); addDocument(d); await generate(d); });
            }} />
          </div>
          {status && <p role="status" className="flex items-center gap-3 font-semibold">{status}…<button type="button" className="btn" onClick={() => abort.current?.abort()}>Przerwij</button></p>}
          {error && <p role="alert" className="font-semibold text-(--bad)">{error}</p>}
        </div>
      </Section>
      {pending.length > 0 && (
        <Section title={`Do sprawdzenia: ${plural(pending.length, 'karta', 'karty', 'kart')}`} note="Karty mogą zawierać błędy. Do strumienia trafią dopiero po zatwierdzeniu.">
          <ul className="grid gap-3 md:grid-cols-2">{pending.map((c) => <Review key={c.id} item={c} />)}</ul>
        </Section>
      )}
      {documents.length > 0 && (
        <Section title="Dodane materiały">
          <ul>{documents.map((d) => {
            const own = userCards.filter((c) => c.documentId === d.id);
            return (
              <li key={d.id} className="flex flex-wrap items-center justify-between gap-3 border-t-2 border-(--line) py-3">
                <div><p className="font-bold">{d.title}</p><p className="text-[14px] text-soft">{plural(d.pages.length, 'strona', 'strony', 'stron')}, zatwierdzone karty: {own.filter((c) => c.state === 'approved').length}</p></div>
                <div className="flex gap-2"><button type="button" className="btn" disabled={status !== undefined} onClick={() => void generate(d)}>Utwórz karty</button><button type="button" className="btn" onClick={() => { if (window.confirm(`Usunąć materiał „${d.title}”? Utworzone karty zostaną.`)) removeDocument(d.id); }}>Usuń materiał</button></div>
              </li>
            );
          })}</ul>
        </Section>
      )}
    </div>
  );
}
