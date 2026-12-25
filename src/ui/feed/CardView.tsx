import { memo, useState } from 'react';
import { useStore } from '@/app/store';
import type { FeedItem } from '@/engine/recommender';
import { isTestable } from '@/domain/schemas';
import { Icon, type IconName } from '../kit';
import { KIND_LABEL } from '../labels';
import { Inline, Tex } from '../Rich';
import { CardBody, VisualView } from './CardBody';
import { ActionsSheet, DetailsSheet } from './sheets';

function Action({ icon, label, on, onClick }: { icon: IconName; label: string; on?: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} {...(on === undefined ? {} : { 'aria-pressed': on })}
      className={`flex min-h-13 flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl text-[12.5px] leading-none font-semibold ${on ? 'bg-ink text-ground' : ''}`}>
      <Icon name={icon} size={23} filled={on === true && icon === 'save'} />{label}
    </button>
  );
}

export const CardView = memo(function CardView({ item, active }: { item: FeedItem; active: boolean }) {
  const card = useStore((s) => s.lib.cards.get(item.cardId));
  const domain = useStore((s) => s.lib.domains.find((d) => d.id === s.lib.concepts.get(card?.concepts[0] ?? '')?.domain));
  const state = useStore((s) => s.progress.cards.get(item.cardId));
  const answered = useStore((s) => s.answers[item.uid]);
  const [sheet, setSheet] = useState<'details' | 'actions'>();
  if (!card) return null;
  const { record } = useStore.getState();

  // W pytaniach ilustracja bywa podpowiedzią, więc pojawia się dopiero po odpowiedzi.
  const spoiler = (card.kind === 'single' || card.kind === 'boolean') && card.visual !== undefined && !answered;
  const visual = card.kind === 'formula' ? 'formula' : card.visual && !spoiler ? 'visual' : undefined;
  const big = !visual && card.body.length + (card.kind === 'explain' || card.kind === 'fact' || card.kind === 'practice' ? 0 : 400) < 420;

  return (
    <article className="flex h-full flex-col" aria-label={card.title} data-kind={card.kind} data-card={card.id}>
      <div className="card-scroll flex min-h-0 flex-1 flex-col lg:flex-row lg:items-stretch">
        {visual && (
          <div className="flex shrink-0 flex-col justify-center bg-panel px-4 pt-[calc(60px+env(safe-area-inset-top))] short:pt-[calc(54px+env(safe-area-inset-top))] pb-3 short:pb-1.5 lg:w-[54%] lg:px-10">
            <div className="mx-auto w-full max-w-[560px]">
              {card.kind === 'formula' ? <div className="py-8 text-center"><Tex tex={card.tex} block /></div> : <VisualView card={card} active={active} />}
            </div>
          </div>
        )}
        <div className={`mx-auto flex w-full max-w-[620px] flex-1 flex-col gap-3.5 px-5 pb-4 short:gap-2.5 short:pb-3 ${visual ? 'pt-4 short:pt-3 lg:justify-center lg:px-10' : 'justify-center pt-[calc(68px+env(safe-area-inset-top))]'}`}>
          <p className="text-[14px] font-semibold text-soft">{domain?.name} · {KIND_LABEL[card.kind]}</p>
          <h2 className={`display ${visual ? 'text-[25px] short:text-[22px]' : 'text-[31px] short:text-[27px]'}`}><Inline text={card.title} /></h2>
          <div className={`flex flex-col gap-4 short:gap-3 ${big ? 'text-[19px] short:text-[18px]' : 'short:text-[16px] short:leading-[1.42]'}`}><CardBody card={card} uid={item.uid} /></div>
        </div>
      </div>
      <div className="mx-auto flex w-full max-w-[620px] shrink-0 gap-0.5 px-2 py-1 short:py-0">
        <Action icon="check" label="Rozumiem" on={state?.understood ?? false} onClick={() => record({ type: 'mark', cardId: card.id, mark: 'understood', on: !state?.understood })} />
        <Action icon="hard" label="Trudne" on={state?.hard ?? false} onClick={() => record({ type: 'mark', cardId: card.id, mark: 'hard', on: !state?.hard })} />
        <Action icon="explain" label="Wyjaśnij" onClick={() => setSheet('details')} />
        <Action icon="save" label="Zapisz" on={state?.favorite ?? false} onClick={() => record({ type: 'favorite', cardId: card.id, on: !state?.favorite })} />
        <Action icon="more" label="Więcej" onClick={() => setSheet('actions')} />
      </div>
      {sheet === 'details' && <DetailsSheet card={card} locked={isTestable(card) && !answered} palette={domain?.palette} onClose={() => setSheet(undefined)} />}
      {sheet === 'actions' && <ActionsSheet card={card} item={item} palette={domain?.palette} onClose={() => setSheet(undefined)} />}
    </article>
  );
});
