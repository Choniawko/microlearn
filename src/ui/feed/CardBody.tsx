import { useState } from 'react';
import { useStore, type AnswerView } from '@/app/store';
import type { Card, CardOf } from '@/domain/schemas';
import type { FigureId, SimId } from '@/domain/visuals';
import { FIGURES } from '@/figures';
import { SIMS } from '@/sims';
import { Icon } from '../kit';
import { Inline, Rich, Tex } from '../Rich';

const NONE: AnswerView = {};
const useAnswer = (uid: string) => useStore((s) => s.answers[uid]) ?? NONE;

export function VisualView({ card, active }: { card: Card; active: boolean }) {
  const v = card.visual;
  if (!v) return null;
  if (v.type === 'tex') return <div className="py-4 text-center"><Tex tex={v.tex} block /></div>;
  if (v.type === 'sim') {
    const Sim = Object.hasOwn(SIMS, v.id) ? SIMS[v.id as SimId] : undefined;
    return Sim ? <Sim active={active} params={v.params} /> : null;
  }
  const Figure = Object.hasOwn(FIGURES, v.id) ? FIGURES[v.id as FigureId] : undefined;
  return Figure ? <Figure /> : null;
}

function Verdict({ correct, children }: { correct: boolean; children: string }) {
  return (
    <div className="pop flex flex-col gap-1.5" role="status">
      <p className="flex items-center gap-2 font-bold"><Icon name={correct ? 'check' : 'cross'} size={20} />{correct ? 'Zgadza się' : 'Nie tym razem'}</p>
      <Rich text={children} />
    </div>
  );
}

function Options({ card, uid, options, answer, why }: { card: Card; uid: string; options: string[]; answer: number; why: string }) {
  const { record, answer: save } = useStore.getState();
  const view = useAnswer(uid);
  const done = view.index !== undefined;
  const pick = (i: number) => {
    if (done) return;
    record({ type: 'answer', cardId: card.id, correct: i === answer, given: options[i] });
    save(uid, { index: i, correct: i === answer, given: options[i] });
  };
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-2">
        {options.map((o, i) => {
          const right = done && i === answer;
          const wrong = done && i === view.index && i !== answer;
          return (
            <button key={o} type="button" onClick={() => pick(i)} aria-disabled={done}
              className={`flex min-h-13 items-center justify-between gap-3 rounded-2xl px-4 py-2.5 text-left text-[16px] leading-snug font-semibold ${right ? 'bg-ink text-ground' : 'bg-raised'} ${done && !right && !wrong ? 'opacity-55' : ''} ${wrong ? 'line-through decoration-2' : ''}`}>
              <span><Inline text={o} /></span>
              {right && <Icon name="check" size={20} />}{wrong && <Icon name="cross" size={20} />}
            </button>
          );
        })}
      </div>
      {done && <Verdict correct={view.correct ?? false}>{why}</Verdict>}
    </div>
  );
}

const GRADES = [['again', 'Nie pamiętam'], ['hard', 'Z trudem'], ['good', 'Pamiętam'], ['easy', 'Łatwe']] as const;

function Flashcard({ card, uid }: { card: CardOf<'flashcard'>; uid: string }) {
  const { record, answer: save } = useStore.getState();
  const view = useAnswer(uid);
  if (!view.revealed) return <button type="button" className="btn btn-main min-h-14 text-[17px]" onClick={() => save(uid, { revealed: true })}>Pokaż odpowiedź</button>;
  return (
    <div className="pop flex flex-col gap-5">
      <Rich text={card.back} className="text-[19px]" />
      {view.given
        ? <p className="font-semibold" role="status">Zapisano. Karta wróci w odpowiednim czasie.</p>
        : <div className="grid grid-cols-2 gap-2">{GRADES.map(([g, label]) => (
            <button key={g} type="button" className="btn" onClick={() => { record({ type: 'grade', cardId: card.id, grade: g }); save(uid, { given: g, correct: g !== 'again' }); }}>{label}</button>
          ))}</div>}
    </div>
  );
}

function Thought({ card, uid }: { card: CardOf<'thought'>; uid: string }) {
  const { record, answer: save } = useStore.getState();
  const view = useAnswer(uid);
  if (!view.revealed) return <button type="button" className="btn btn-main min-h-14 text-[17px]" onClick={() => save(uid, { revealed: true })}>Co się naprawdę dzieje?</button>;
  return (
    <div className="pop flex flex-col gap-4">
      <Rich text={card.reveal} />
      {view.given
        ? <p className="font-semibold" role="status">Zapisano.</p>
        : <div className="flex flex-wrap gap-2">
            <button type="button" className="btn" onClick={() => { record({ type: 'grade', cardId: card.id, grade: 'good' }); save(uid, { given: 'good', correct: true }); }}>Też tak myślę</button>
            <button type="button" className="btn" onClick={() => { record({ type: 'grade', cardId: card.id, grade: 'again' }); save(uid, { given: 'again', correct: false }); }}>To coś nowego</button>
          </div>}
    </div>
  );
}

const StepList = ({ steps }: { steps: CardOf<'derivation'>['steps'] }) => (
  <ol className="flex flex-col gap-3">
    {steps.map((s, i) => (
      <li key={i} className="pop grid grid-cols-[1.6rem_minmax(0,1fr)] gap-x-2">
        <span className="font-bold tabular-nums">{i + 1}.</span>
        <div><Inline text={s.text} />{s.tex && <div className="overflow-x-auto overflow-y-hidden py-1 text-[18px]"><Tex tex={`\\displaystyle ${s.tex}`} /></div>}</div>
      </li>
    ))}
  </ol>
);

function Derivation({ card, uid }: { card: CardOf<'derivation'>; uid: string }) {
  const { answer: save } = useStore.getState();
  const shown = (useAnswer(uid).index ?? 0) + 1;
  return (
    <div className="flex flex-col gap-4">
      <StepList steps={card.steps.slice(0, shown)} />
      {shown < card.steps.length && <button type="button" className="btn btn-main self-start" onClick={() => save(uid, { index: shown, revealed: true })}>Następny krok</button>}
    </div>
  );
}

/** „2,88”, „2.88” i „1 500” to poprawne zapisy. */
export const parseNumber = (s: string): number => {
  const t = s.replace(/[\s\u00a0]/g, '').replace(',', '.');
  return t === '' ? NaN : Number(t);
};

function Problem({ card, uid }: { card: CardOf<'problem'>; uid: string }) {
  const { record, answer: save } = useStore.getState();
  const view = useAnswer(uid);
  const [text, setText] = useState('');
  const value = parseNumber(text);
  const done = view.revealed;
  return (
    <div className="flex flex-col gap-4">
      {!done && (
        <form className="flex flex-col gap-3" onSubmit={(e) => {
          e.preventDefault();
          if (!Number.isFinite(value)) return;
          const correct = Math.abs(value - card.answer) <= card.tolerance * Math.abs(card.answer);
          record({ type: 'answer', cardId: card.id, correct, given: `${text} ${card.unit}` });
          save(uid, { revealed: true, correct, given: text });
        }}>
          <label className="flex items-center gap-2">
            <span className="sr-only">Odpowiedź</span>
            <input className="field max-w-40 text-[20px] font-semibold" inputMode="decimal" autoComplete="off" value={text} onChange={(e) => setText(e.target.value)} placeholder="wynik" />
            <span className="text-[20px] font-semibold">{card.unit}</span>
          </label>
          <div className="flex flex-wrap gap-2">
            <button type="submit" className="btn btn-main" disabled={!Number.isFinite(value)}>Sprawdź</button>
            <button type="button" className="btn" onClick={() => save(uid, { revealed: true })}>Pokaż rozwiązanie</button>
          </div>
        </form>
      )}
      {done && <>
        {view.correct !== undefined && <p className="flex items-center gap-2 font-bold" role="status"><Icon name={view.correct ? 'check' : 'cross'} size={20} />{view.correct ? `Zgadza się: ${view.given} ${card.unit}` : `Twój wynik: ${view.given} ${card.unit}`}</p>}
        <StepList steps={card.steps} />
      </>}
    </div>
  );
}

function Compare({ card }: { card: CardOf<'compare'> }) {
  return (
    <table className="w-full table-fixed border-collapse text-[15px] leading-snug">
      <thead><tr className="text-left text-[17px]"><th className="w-1/2 pr-3 pb-1 font-bold">{card.left}</th><th className="pb-1 font-bold">{card.right}</th></tr></thead>
      {card.rows.map((r) => (
        <tbody key={r.aspect}>
          <tr><th colSpan={2} scope="rowgroup" className="border-t-2 border-(--line) pt-2 text-left text-[14px] font-normal text-soft">{r.aspect}</th></tr>
          <tr className="align-top font-semibold"><td className="pr-3 pb-2"><Inline text={r.left} /></td><td className="pb-2"><Inline text={r.right} /></td></tr>
        </tbody>
      ))}
    </table>
  );
}

/** Część karty zależna od jej rodzaju, poniżej tytułu. */
export function CardBody({ card, uid }: { card: Card; uid: string }) {
  const body = card.body && <Rich text={card.body} />;
  switch (card.kind) {
    case 'single': return <>{body}<Options card={card} uid={uid} options={card.options} answer={card.answer} why={card.why} /></>;
    case 'identify': return <>{body}<Options card={card} uid={uid} options={card.options} answer={card.answer} why={card.why} /></>;
    case 'boolean': return <>{body}<Options card={card} uid={uid} options={['Fałsz', 'Prawda']} answer={Number(card.answer)} why={card.why} /></>;
    case 'flashcard': return <>{body}<Flashcard card={card} uid={uid} /></>;
    case 'thought': return <>{body}<Thought card={card} uid={uid} /></>;
    case 'derivation': return <>{body}<Derivation card={card} uid={uid} /></>;
    case 'problem': return <>{body}<Problem card={card} uid={uid} /></>;
    case 'compare': return <>{body}<Compare card={card} /></>;
    case 'formula': return (
      <>{body}
        <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2">
          {card.terms.map((t) => <div key={t.symbol} className="contents"><dt className="font-semibold"><Tex tex={t.symbol} /></dt><dd><Inline text={t.meaning} /></dd></div>)}
        </dl>
      </>
    );
    case 'mistake': return (
      <>{body}
        <div className="rounded-2xl bg-raised px-4 py-3"><p className="mb-1 flex items-center gap-2 text-[15px] font-bold"><Icon name="cross" size={18} />Błędnie</p><Rich text={card.wrong} /></div>
        <div><p className="mb-1 flex items-center gap-2 text-[15px] font-bold"><Icon name="check" size={18} />Naprawdę</p><Rich text={card.correct} /></div>
      </>
    );
    default: return body || null;
  }
}
