import { useMemo, useState } from 'react';
import { useStore } from '@/app/store';
import { overview, pathProgress, type LevelCounts } from '@/engine/stats';
import { SkillMeters, ConceptSheet } from '../feed/sheets';
import { Section } from '../kit';
import { LEVEL_LABEL, MODE_LABEL, plural } from '../labels';
import { Inline } from '../Rich';
import { go } from '../route';
import { Page } from './Page';

const ORDER = ['solid', 'learning', 'seen', 'none'] as const;
/** Jeden odcień o malejącej intensywności: im ciemniej, tym lepiej udowodniona wiedza. */
const SHADE = { solid: 'var(--ink)', learning: 'color-mix(in oklab, var(--ink) 58%, var(--ground))', seen: 'color-mix(in oklab, var(--ink) 28%, var(--ground))', none: 'var(--raised)' } as const;

function LevelBar({ levels, total, h = 14 }: { levels: LevelCounts; total: number; h?: number }) {
  return (
    <div className="flex gap-0.5 overflow-hidden rounded-md" style={{ height: h }} role="img" aria-label={ORDER.map((l) => `${LEVEL_LABEL[l]}: ${levels[l]}`).join(', ')}>
      {ORDER.map((l) => levels[l] > 0 && <div key={l} title={`${LEVEL_LABEL[l]}: ${levels[l]} z ${total}`} style={{ flexGrow: levels[l], flexBasis: 0, background: SHADE[l] }} />)}
    </div>
  );
}

const minutes = (ms: number) => (ms < 60_000 ? 'mniej niż minuta' : ms < 3_600_000 ? `${Math.round(ms / 60_000)} min` : `${Math.floor(ms / 3_600_000)} h ${Math.round((ms % 3_600_000) / 60_000)} min`);
const rate = (r: { correct: number; total: number }) => (r.total >= 5 ? `${Math.round((r.correct / r.total) * 100)}%` : 'za mało danych');

export function ProgressView() {
  const lib = useStore((s) => s.lib);
  const progress = useStore((s) => s.progress);
  const [now] = useState(Date.now);
  const [open, setOpen] = useState<string>();
  const o = useMemo(() => overview(lib, progress, now), [lib, progress, now]);
  const paths = useMemo(() => lib.paths.map((p) => ({ path: p, ...pathProgress(p, lib, progress, now) })), [lib, progress, now]);
  const started = o.levels.learning + o.levels.solid;
  const modeMax = Math.max(1, ...Object.values(progress.modeMs));
  const linkRow = 'flex min-h-12 w-full items-center justify-between gap-3 border-t-2 border-(--line) py-2 text-left';

  return (
    <Page title="Postęp">
      <section className="flex flex-col gap-4">
        <p className="display text-[26px]">
          {o.levels.solid > 0 ? `${plural(o.levels.solid, 'utrwalone pojęcie', 'utrwalone pojęcia', 'utrwalonych pojęć')} z ${o.total}` : started > 0 ? `${plural(started, 'pojęcie', 'pojęcia', 'pojęć')} w trakcie nauki` : 'Tu pojawi się to, co naprawdę umiesz'}
        </p>
        <LevelBar levels={o.levels} total={o.total} h={30} />
        <ul className="flex flex-wrap gap-x-5 gap-y-1 text-[15px]">
          {ORDER.map((l) => <li key={l} className="flex items-center gap-2"><span className="size-3.5 rounded-sm" style={{ background: SHADE[l], boxShadow: 'inset 0 0 0 1.5px var(--line)' }} />{LEVEL_LABEL[l]} <strong>{o.levels[l]}</strong></li>)}
        </ul>
        <p className="max-w-[62ch] text-[15px] text-soft">„Utrwalone” wymaga co najmniej trzech poprawnych odpowiedzi w dwóch różnych dniach. Oglądanie kart i przycisk „Rozumiem” do tego nie wystarczą.</p>
      </section>

      <div className="grid gap-x-12 gap-y-9 md:grid-cols-2">
        <Section title="Powtórki">
          <dl className="grid grid-cols-[1fr_auto] gap-y-2 [&>dd]:text-right [&>dd]:font-bold">
            <dt>Czeka teraz</dt><dd>{o.dueNow}</dd><dt>W ciągu tygodnia</dt><dd>{o.dueWeek}</dd>
            <dt>Poprawne przy powtórce</dt><dd>{rate(o.retention)}</dd><dt>Poprawne za pierwszym razem</dt><dd>{rate(o.firstTry)}</dd>
          </dl>
          <p className="text-[15px] text-soft">Zaległości nie rosną w nieskończoność. Strumień sam wybiera najpilniejsze.</p>
        </Section>
        <Section title="Cztery wymiary wiedzy" note="Średnia z pojęć, które były już sprawdzane."><SkillMeters values={o.skills} hints /></Section>
      </div>

      <Section title="Ścieżki">
        <div className="grid gap-4 md:grid-cols-2">
          {paths.map(({ path, levels, total, next }) => (
            <article key={path.id} data-palette={{ 'pp-see': 'blue', 'pp-isd': 'moss', ele02: 'ochre', ele05: 'brick' }[path.id] ?? 'slate'} className="flex flex-col gap-3 rounded-3xl p-5">
              <div><h4 className="display text-[20px]">{path.name}</h4><p className="mt-1 text-[14px] text-soft">{path.subtitle}</p></div>
              <LevelBar levels={levels} total={total} />
              <p className="text-[15px]"><strong>{levels.solid}</strong> utrwalone, <strong>{levels.learning}</strong> w trakcie, razem {total}</p>
              {next.length > 0 && <div className="flex flex-wrap items-center gap-2"><span className="text-[15px]">Dalej:</span>{next.map((c) => <button key={c.id} type="button" className="btn" onClick={() => setOpen(c.id)}>{c.name}</button>)}</div>}
              <p className="text-[14px] text-soft">{path.note}</p>
            </article>
          ))}
        </div>
      </Section>

      <Section title="Dziedziny">
        <div className="grid gap-x-12 gap-y-3 md:grid-cols-2">
          {o.domains.map((d) => (
            <div key={d.id}><div className="mb-1 flex justify-between gap-3 text-[15px]"><span className="font-semibold">{d.name}</span><span>{d.levels.solid + d.levels.learning} z {d.total} sprawdzanych</span></div><LevelBar levels={d.levels} total={d.total} /></div>
          ))}
        </div>
      </Section>

      <div className="grid gap-x-12 gap-y-9 md:grid-cols-2">
        <Section title="Do pogłębienia">
          {o.weak.length === 0 ? <p className="text-soft">Nic tu jeszcze nie ma. Lista powstaje z odpowiedzi i kart oznaczonych jako trudne.</p>
            : <ul>{o.weak.slice(0, 8).map((w) => <li key={w.concept.id}><button type="button" className={linkRow} onClick={() => setOpen(w.concept.id)}><span className="font-semibold">{w.concept.name}</span><span className="text-right text-[14px] text-soft">{w.reason}</span></button></li>)}</ul>}
        </Section>
        <Section title="Mocne strony">
          {o.strong.length === 0 ? <p className="text-soft">Pojawią się po kilku poprawnych odpowiedziach w trybie średniej lub wysokiej energii.</p>
            : <ul>{o.strong.slice(0, 8).map((w) => <li key={w.concept.id}><button type="button" className={linkRow} onClick={() => setOpen(w.concept.id)}><span className="font-semibold">{w.concept.name}</span><span className="text-[14px] text-soft">{Math.round(w.strength * 100)}%</span></button></li>)}</ul>}
        </Section>
        <Section title="Najczęstsze błędy">
          {o.mistakes.length === 0 ? <p className="text-soft">Brak błędnych odpowiedzi.</p>
            : <ul>{o.mistakes.slice(0, 6).map((m) => <li key={m.cardId}><button type="button" className={linkRow} onClick={() => { go('feed'); useStore.getState().openCard(m.cardId); }}><span><span className="font-semibold"><Inline text={m.title} /></span>{m.lastGiven && <span className="block text-[14px] text-soft">Twoja odpowiedź: <Inline text={m.lastGiven} /></span>}</span><span className="shrink-0 text-[14px]">{m.wrong} z {m.total}</span></button></li>)}</ul>}
        </Section>
        <Section title="Czas według energii">
          <div className="flex flex-col gap-3">
            {(['passive', 'active', 'deep'] as const).map((m) => (
              <div key={m}><div className="mb-1 flex justify-between text-[15px]"><span className="font-semibold">{MODE_LABEL[m]}</span><span>{progress.modeMs[m] ? minutes(progress.modeMs[m]) : 'jeszcze nic'}</span></div>
                <div className="h-2.5 rounded-full bg-ink" style={{ width: `${(progress.modeMs[m] / modeMax) * 100}%` }} /></div>
            ))}
          </div>
        </Section>
      </div>
      {open && <ConceptSheet key={open} id={open} onClose={() => setOpen(undefined)} />}
    </Page>
  );
}
