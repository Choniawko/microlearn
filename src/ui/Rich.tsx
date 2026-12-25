import katex from 'katex';
import { Fragment, memo, useMemo } from 'react';

/** KaTeX domyślnie nie dopuszcza poleceń wstawiających HTML ani adresy, więc wynik jest bezpieczny także dla treści z LLM. */
export const Tex = memo(function Tex({ tex, block }: { tex: string; block?: boolean }) {
  const html = useMemo(() => katex.renderToString(tex, { throwOnError: false, displayMode: block ?? false, output: 'htmlAndMathml' }), [tex, block]);
  return <span className={block ? 'tex-block block overflow-x-auto overflow-y-hidden py-1' : undefined} dangerouslySetInnerHTML={{ __html: html }} />;
});

/** Tekst z akapitami, **wyróżnieniem** i wzorami $…$. Reszta znaków trafia na ekran dosłownie. */
export const Rich = memo(function Rich({ text, className = '' }: { text: string; className?: string }) {
  return (
    <div className={`flex flex-col gap-2.5 ${className}`}>
      {text.split(/\n\n+/).map((para, i) => <p key={i}><Inline text={para} /></p>)}
    </div>
  );
});

/** Liczba nie rozstaje się z jednostką, a jednoliterowe słowo nie zostaje na końcu wiersza. */
const glue = (s: string) => s
  .replace(/(\d) (?=(?:[kMGmµ]?(?:V|A|W|VA|Ω|Hz|F|H|T|N|J|m|s|g)|mm²|kvar|kWh|MWh|kWp|obr\.\/min|N·m|°C|zł)(?![\p{L}]))/gu, '$1\u00a0')
  .replace(/(?<=^|[\s(])([aiouwzAIOUWZ]) (?=\S)/g, '$1\u00a0');

export function Inline({ text }: { text: string }) {
  return text.split(/(\$[^$]+\$|\*\*[^*]+\*\*|\n)/).map((part, i) => {
    if (part === '\n') return <br key={i} />;
    if (/^\$[^$]+\$$/.test(part)) return <Tex key={i} tex={part.slice(1, -1)} />;
    if (/^\*\*[^*]+\*\*$/.test(part)) return <strong key={i} className="font-bold">{glue(part.slice(2, -2))}</strong>;
    return <Fragment key={i}>{glue(part)}</Fragment>;
  });
}
