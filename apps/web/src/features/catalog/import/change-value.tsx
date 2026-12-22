'use client';

import type { CatalogImportChangeDTO, CatalogImportSetValues } from '@tmt/shared';
import { ArrowRight, CircleDashed } from 'lucide-react';
import type { ReactNode } from 'react';
import { MonoId } from '@/components/common/mono-id';
import { formatDate, pluralize } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { CATALOG_MARKET_STATUS_LABELS } from '@/lib/labels';
import { MarketStatusPill } from '../market-status-pill';
import { SetLabelPill } from '../set-label-pill';
import { CONTROL_PATH_TEXTS } from '../spec-texts';
import { SpecValueText } from '../spec-value';
import { FIELD_TEXTS, fieldValueText } from './field-texts';

function BeforeAfter({ before, after }: { before: ReactNode; after: ReactNode }) {
  const t = useT();
  return (
    <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
      <span className="text-muted-foreground">{before}</span>
      <ArrowRight aria-hidden className="size-3.5 flex-none text-muted-foreground" />
      <span className="sr-only">{t('becomes')}</span>
      <span>{after}</span>
    </span>
  );
}

const Muted = ({ children }: { children: ReactNode }) => (
  <span className="text-[13px] text-muted-foreground">{children}</span>
);

/** "Indoor SW-4210 EE-2410  Outdoor Not recorded". */
function SetIds({ set }: { set: CatalogImportSetValues | null }) {
  const t = useT();
  const none = (
    <Muted>
      <CircleDashed aria-hidden className="mr-1 inline size-3.5 align-[-2px]" />
      {t('Not recorded|catalog')}
    </Muted>
  );
  if (!set) return none;
  const sides = [
    { name: t('Indoor'), ids: [set.swIndoor, set.eepromIndoor] },
    { name: t('Outdoor'), ids: [set.swOutdoor, set.eepromOutdoor] },
  ];
  return (
    <span className="inline-flex flex-wrap items-center gap-x-3 gap-y-1">
      {sides.map(({ name, ids }) => {
        const known = ids.filter((id) => id !== '');
        return (
          <span key={name}>
            <Muted>{name}</Muted>{' '}
            {known.length === 0 ? (
              none
            ) : (
              <MonoId className="font-semibold">{known.join(' ')}</MonoId>
            )}
          </span>
        );
      })}
    </span>
  );
}

/** The column "Now and after import" of one change. */
export function ChangeValue({
  change: c,
  children,
}: {
  change: CatalogImportChangeDTO;
  /** Stands beside the label of IDs. */
  children?: ReactNode;
}) {
  const t = useT();
  switch (c.kind) {
    case 'spec':
      return (
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <BeforeAfter
            before={<SpecValueText value={c.before} />}
            after={<SpecValueText value={c.after} />}
          />
          {c.typedInTmt && <Muted>{t('The value now was typed in TMT')}</Muted>}
        </span>
      );
    case 'ids':
      return (
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <BeforeAfter before={<SetIds set={c.before} />} after={<SetIds set={c.after} />} />
          <span className="inline-flex items-center">
            <SetLabelPill label={c.after.label} />
            {children}
          </span>
          {c.action === 'correct' && <Muted>{t('ID corrected')}</Muted>}
          {c.action === 'new_set' && c.validFrom && (
            <Muted>{t('from {date}', { date: formatDate(c.validFrom) })}</Muted>
          )}
        </span>
      );
    case 'reference':
      return (
        <BeforeAfter
          before={c.before === null ? t('None|class') : t('Class {size}', { size: c.before })}
          after={t('Class {size}', { size: c.size })}
        />
      );
    case 'added':
      return (
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span>{c.markets.join(', ') || t('No market')}</span>
          <span>{c.gen || t('No gen')}</span>
          <MarketStatusPill status={c.marketStatus} />
          <Muted>{pluralize(c.specCount, 'spec value')}</Muted>
        </span>
      );
    case 'market_status':
      return (
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <BeforeAfter
            before={CATALOG_MARKET_STATUS_LABELS[c.before]}
            after={CATALOG_MARKET_STATUS_LABELS[c.after]}
          />
          {c.typedInTmt && <Muted>{t('The value now was typed in TMT')}</Muted>}
        </span>
      );
    case 'field':
      return (
        <BeforeAfter
          before={fieldValueText(c.field, c.before, t)}
          after={fieldValueText(c.field, c.after, t)}
        />
      );
    case 'renamed':
      return <BeforeAfter before={<MonoId>{c.before}</MonoId>} after={<MonoId>{c.code}</MonoId>} />;
    case 'function':
      return <>{t('Added to the list of functions')}</>;
    case 'size':
      return <>{t('Added to the list of classes')}</>;
  }
}

/** The column "Where". */
export function ChangeWhere({ change: c }: { change: CatalogImportChangeDTO }) {
  const t = useT();
  switch (c.kind) {
    case 'spec':
      return <>{t(CONTROL_PATH_TEXTS[c.controlPath].cell, { name: c.functionName })}</>;
    // The IDs of a file always go to the reference class.
    case 'ids':
    case 'reference':
      return <>{t('Class {size} (reference)', { size: c.size })}</>;
    case 'field':
      return <>{t(FIELD_TEXTS[c.field])}</>;
    case 'function':
      return <>{t('{name} in {group}', { name: c.name, group: c.groupName })}</>;
    case 'size':
      return <>{t('Class {size}', { size: c.size })}</>;
    case 'added':
    case 'renamed':
    case 'market_status':
      return <>{t('The whole model')}</>;
  }
}
