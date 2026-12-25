import { useRef, useState } from 'react';
import { useStore } from '@/app/store';
import { DEFAULT_MIX, type FeedMix, type LlmSettings } from '@/domain/schemas';
import { Choice, Slider } from '@/sims/kit';
import { Section } from '../kit';
import { plural } from '../labels';

const MIX_LABEL: Record<keyof FeedMix, string> = { new: 'Nowe', review: 'Powtórki', exercise: 'Ćwiczenia', apply: 'Praktyka', fact: 'Ciekawostki' };

export function SettingsPanel() {
  const settings = useStore((s) => s.settings);
  const lib = useStore((s) => s.lib);
  const { updateSettings, exportData, importData, reset, notify } = useStore.getState();
  const file = useRef<HTMLInputElement>(null);
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState<string>();
  const mixSum = Object.values(settings.mix).reduce((a, b) => a + b, 0) || 1;
  const llm = (patch: Partial<LlmSettings>) => updateSettings({ llm: { ...settings.llm, ...patch } });

  const download = () => {
    const url = URL.createObjectURL(new Blob([exportData()], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `microlearn-${new Date().toLocaleDateString('sv')}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  };

  return (
    <div className="grid gap-x-12 gap-y-10 md:grid-cols-2">
      <Section title="Wygląd i ruch">
        <Choice label="Motyw" value={settings.theme} onChange={(theme) => updateSettings({ theme })} options={[{ value: 'system', label: 'Jak system' }, { value: 'light', label: 'Jasny' }, { value: 'dark', label: 'Ciemny' }]} />
        <Choice label="Animacje" value={settings.motion} onChange={(motion) => updateSettings({ motion })} options={[{ value: 'system', label: 'Jak system' }, { value: 'full', label: 'Pełny ruch' }, { value: 'reduced', label: 'Mniej ruchu' }]} />
      </Section>
      <Section title="Ścieżki" note="Wybrane ścieżki częściej pojawiają się w strumieniu.">
        <div className="flex flex-col">
          {lib.paths.map((p) => (
            <label key={p.id} className="flex min-h-12 items-center gap-3 font-semibold">
              <input type="checkbox" className="size-5 accent-(--ink)" checked={settings.goals.includes(p.id)} onChange={(e) => updateSettings({ goals: e.target.checked ? [...settings.goals, p.id] : settings.goals.filter((g) => g !== p.id) })} />{p.name}
            </label>
          ))}
        </div>
      </Section>
      <Section title="Proporcje strumienia">
        {(Object.keys(MIX_LABEL) as (keyof FeedMix)[]).map((k) => (
          <Slider key={k} label={MIX_LABEL[k]} min={0} max={60} step={5} value={settings.mix[k]} onChange={(v) => updateSettings({ mix: { ...settings.mix, [k]: v } })} format={(v) => `${Math.round((v / mixSum) * 100)}%`} />
        ))}
        <button type="button" className="btn self-start" onClick={() => updateSettings({ mix: DEFAULT_MIX })}>Przywróć domyślne</button>
      </Section>
      <Section title="Dziedziny" note="Ustaw, co Cię ciekawi i od jakiego poziomu zaczynasz.">
        {lib.domains.map((d) => (
          <fieldset key={d.id} className="border-t-2 border-(--line) pt-2">
            <legend className="float-left font-semibold">{d.name}</legend>
            <div className="clear-both">
              <Slider label="Ciekawość" min={0} max={2} step={0.2} value={settings.interests[d.id] ?? 1} onChange={(v) => updateSettings({ interests: { ...settings.interests, [d.id]: v } })} format={(v) => (v < 0.6 ? 'mała' : v <= 1.2 ? 'zwykła' : 'duża')} />
              <Slider label="Poziom" min={1} max={5} value={settings.baseline[d.id] ?? 2} onChange={(v) => updateSettings({ baseline: { ...settings.baseline, [d.id]: v } })} format={String} />
            </div>
          </fieldset>
        ))}
      </Section>
      <Section title="Generowanie kart" note="Aplikacja działa bez modelu. Model przydaje się do tekstów opisowych.">
        <Choice label="Dostawca" value={settings.llm.provider} onChange={(provider) => llm({ provider })} options={[{ value: 'offline', label: 'Bez AI' }, { value: 'openai-compatible', label: 'Lokalny lub inny' }, { value: 'anthropic', label: 'Claude' }]} />
        {settings.llm.provider === 'openai-compatible' && <>
          <label className="text-[15px]">Adres serwera<input className="field" value={settings.llm.baseUrl} onChange={(e) => llm({ baseUrl: e.target.value })} inputMode="url" autoCapitalize="none" /></label>
          <p className="text-[14px] text-soft">Zgodny z OpenAI, np. Ollama lub LM Studio. Serwer musi zezwalać na połączenia z tej strony (CORS).</p>
        </>}
        {settings.llm.provider !== 'offline' && <>
          <label className="text-[15px]">Model<input className="field" value={settings.llm.model} onChange={(e) => llm({ model: e.target.value })} placeholder={settings.llm.provider === 'anthropic' ? 'identyfikator z dokumentacji Claude' : 'nazwa modelu na serwerze'} autoCapitalize="none" /></label>
          <label className="text-[15px]">Klucz API{settings.llm.provider === 'openai-compatible' ? ' (jeśli wymagany)' : ''}<input className="field" type="password" autoComplete="off" value={settings.llm.apiKey} onChange={(e) => llm({ apiKey: e.target.value })} /></label>
          <p className="text-[14px] text-soft">Klucz jest zapisany bez szyfrowania na tym urządzeniu i nie trafia do eksportu. Użyj osobnego klucza z limitem wydatków.</p>
        </>}
      </Section>
      <Section title="Twoje dane" note="Wszystko jest zapisane tylko na tym urządzeniu. iOS może usunąć dane strony, której długo nie otwierasz, więc dodaj aplikację do ekranu początkowego i co jakiś czas zapisz kopię.">
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-main" onClick={download}>Eksportuj dane</button>
          <button type="button" className="btn" onClick={() => file.current?.click()}>Importuj dane</button>
          <input ref={file} type="file" accept="application/json,.json" className="hidden" data-testid="import" onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            setError(undefined);
            void f?.text().then((t) => { const r = importData(t); notify(`Zaimportowano: ${plural(r.events, 'zdarzenie', 'zdarzenia', 'zdarzeń')}, ${plural(r.cards, 'karta', 'karty', 'kart')}.`); }).catch((x: unknown) => setError(x instanceof Error ? x.message : String(x)));
          }} />
        </div>
        {error && <p role="alert" className="font-semibold text-(--bad)">{error}</p>}
        <p className="text-[15px] text-soft">Import dodaje brakującą historię do obecnej. Niczego nie usuwa, ale przywraca ustawienia z kopii.</p>
        {confirm
          ? <div className="flex flex-wrap items-center gap-2"><p className="w-full font-semibold">Usunąć cały postęp, karty i materiały? Tego nie da się cofnąć.</p><button type="button" className="btn btn-main" onClick={() => { void reset(); setConfirm(false); notify('Dane usunięte.'); }}>Usuń wszystko</button><button type="button" className="btn" onClick={() => setConfirm(false)}>Anuluj</button></div>
          : <button type="button" className="btn self-start" onClick={() => setConfirm(true)}>Usuń dane</button>}
      </Section>
    </div>
  );
}
