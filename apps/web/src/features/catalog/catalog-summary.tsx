'use client';

import {
  catalogModelTotals,
  type CatalogAppChoice,
  type CatalogModelDTO,
  type CatalogModelFilter,
} from '@tmt/shared';
import { useId, useMemo, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { formatNumber, pluralize } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { APP_CHOICE_TEXTS } from './app-support/app-support-texts';

/**
 * The numbers above the AC models: their app support, the SW/EEPROM IDs of their classes, and the
 * requests that wait. They count everything in use, whatever the filters are, so a press shows
 * exactly these models: its filter takes the place of the others. Requests count for retired models
 * too, like the number of the menu.
 */
export function CatalogSummary({
  models,
  appChoices,
  onShow,
}: {
  models: readonly CatalogModelDTO[];
  appChoices: readonly CatalogAppChoice[];
  onShow: (filter: Partial<Pick<CatalogModelFilter, 'appSupports' | 'view'>>) => void;
}) {
  const t = useT();
  const { appSupport, ids, waiting } = useMemo(() => catalogModelTotals(models), [models]);
  // The view lists models, not classes: every one that misses an ID.
  const showMissing = () => onShow({ view: 'ids_missing' });
  return (
    <Card className="mb-4 grid gap-0 py-0 max-sm:divide-y sm:auto-cols-auto sm:grid-flow-col sm:justify-start sm:divide-x">
      <Block title={t('App support, models')}>
        {appChoices.map((choice) => (
          <Total
            key={choice}
            count={appSupport[choice]}
            label={t(APP_CHOICE_TEXTS[choice].label)}
            onClick={() => onShow({ appSupports: [choice] })}
          />
        ))}
      </Block>
      <Block
        title={t('SW/EEPROM IDs, {classes}', { classes: pluralize(ids.total, 'class', 'classes') })}
      >
        <Total count={ids.complete} label={t('with all 4|ids')} />
        <Total count={ids.partial} label={t('with some|ids')} onClick={showMissing} />
        <Total count={ids.none} label={t('with none|ids')} onClick={showMissing} />
      </Block>
      {waiting > 0 && (
        <Block title={t('Work to do, items')}>
          <Total
            count={waiting}
            label={t('Waiting for approval')}
            onClick={() => onShow({ view: 'waiting' })}
          />
        </Block>
      )}
    </Card>
  );
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  const titleId = useId();
  return (
    <div role="group" aria-labelledby={titleId} className="px-5 py-3">
      <p id={titleId} className="text-[13px] text-muted-foreground">
        {title}
      </p>
      <div className="mt-0.5 flex flex-wrap gap-x-3.5">{children}</div>
    </div>
  );
}

/** One number with its words; without `onClick` there is no list to open. */
function Total({ count, label, onClick }: { count: number; label: string; onClick?: () => void }) {
  const number = <b className="text-lg font-semibold tabular-nums">{formatNumber(count)}</b>;
  if (!onClick)
    return (
      <span className="flex h-8 items-center gap-1.5 text-[13px] whitespace-nowrap">
        {number} {label}
      </span>
    );
  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={onClick}
      className="gap-1.5 px-0 text-[13px] font-normal hover:bg-transparent hover:underline [&>b]:text-primary"
    >
      {number} {label}
    </Button>
  );
}
