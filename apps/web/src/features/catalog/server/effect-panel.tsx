'use client';

import type { ServerContext, ServerEffect, ServerMarketValue } from '@tmt/shared';
import { ArrowRight } from 'lucide-react';
import type { ReactNode } from 'react';
import { useT, type TFunction } from '@/lib/i18n';
import { ServerCellPill, ServerSummaryPill } from './server-pill';
import { serverCellText, serverRestTexts } from './server-texts';

/** "What will change when you save": each value and the whole model, before and after. */
export function EffectPanel({ effect, context }: { effect: ServerEffect; context: ServerContext }) {
  const t = useT();
  const { changes, before, after, markets } = effect;
  const differing = markets.filter((m) => m.differs);
  return (
    <section
      aria-label={t('What will change when you save')}
      className="flex flex-col gap-2 rounded-lg bg-muted px-4 py-3 text-sm"
    >
      <h3 className="font-semibold">{t('What will change when you save')}</h3>
      <dl className="grid grid-cols-[auto_1fr] gap-x-5 gap-y-2">
        {changes.map(({ cls, market, before: from, after: to }) => (
          <Row
            key={`${cls.id}:${market}`}
            name={market ? t('{code}, {market} only|server', { code: cls.code, market }) : cls.code}
            before={<ServerCellPill cell={from} context={context} />}
            after={<ServerCellPill cell={to} context={context} />}
          />
        ))}
        <div className="col-span-2 border-t" role="presentation" />
        <Row
          name={t('Whole model')}
          before={<ServerSummaryPill summary={before} />}
          after={<ServerSummaryPill summary={after} />}
        >
          {serverRestTexts(after, t).map((text) => (
            <span key={text}>{text}</span>
          ))}
          {differing.map((value) => (
            <span key={`${value.cls.id}:${value.market}`}>{marketText(value, context, t)}</span>
          ))}
        </Row>
      </dl>
    </section>
  );
}

/** An exception that will be there: "ACM35R: Off in TW." */
export const marketText = (
  { cls, market, cell }: ServerMarketValue,
  context: ServerContext,
  t: TFunction,
): string => {
  const values = { code: cls.code, market, value: serverCellText(cell, context, t) };
  // "Off in TW" reads well; "Will be on in 1.1.8 in TW" does not.
  return cell.state === 'off'
    ? t('{code}: {value} in {market}.|server', values)
    : t('{code} in {market}: {value}.|server', values);
};

function Row({
  name,
  before,
  after,
  children,
}: {
  name: string;
  before: ReactNode;
  after: ReactNode;
  children?: ReactNode;
}) {
  const t = useT();
  return (
    <div className="contents">
      <dt className="pt-0.5">{name}</dt>
      <dd className="flex flex-col gap-1.5">
        <span className="flex flex-wrap items-center gap-2">
          {before}
          <ArrowRight aria-hidden className="size-4 shrink-0 text-muted-foreground" />
          <span className="sr-only">{t('changes to|server')}</span>
          {after}
        </span>
        {children}
      </dd>
    </div>
  );
}
