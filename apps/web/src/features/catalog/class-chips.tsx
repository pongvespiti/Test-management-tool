'use client';

import { catalogIdCounts, catalogIdState, type CatalogModelDTO } from '@tmt/shared';
import type { ReactNode } from 'react';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { classesInUse } from './class-status-model';
import { matchLines, PLACE_NAMES } from './set-text';

/** Solid = all four IDs, dashed = IDs missing, blue = found by the SW/EEPROM filter. */
const chipClass = ({ complete, found }: { complete: boolean; found: boolean }) =>
  cn(
    'inline-flex h-6 min-w-8 items-center justify-center rounded-md border px-1.5 text-xs font-semibold tabular-nums',
    complete
      ? 'border-transparent bg-secondary'
      : 'border-dashed border-[#adb5bd] text-muted-foreground',
    found && 'border-primary bg-accent text-accent-foreground',
  );

/** The classes in use as chips, how many have all IDs, and where the SW/EEPROM filter matched. */
export function ClassChips({ model, ids }: { model: CatalogModelDTO; ids: string }) {
  const t = useT();
  const classes = classesInUse(model.classes);
  if (classes.length === 0)
    return <span className="text-[13px] text-muted-foreground">{t('No classes yet')}</span>;

  const { total, complete } = catalogIdCounts(model);
  const lines = matchLines(model, ids);
  const found = new Set(lines.flatMap((line) => line.sizes));
  return (
    <>
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
        <ul aria-label={t('Classes')} className="flex flex-wrap gap-1">
          {classes.map((cls) => {
            const all = catalogIdState(cls.currentSet) === 'complete';
            return (
              <li key={cls.id} className={chipClass({ complete: all, found: found.has(cls.size) })}>
                {cls.size}
                <span className="sr-only">
                  {`: ${all ? t('all 4 IDs recorded') : t('IDs missing')}`}
                </span>
              </li>
            );
          })}
        </ul>
        <span className="text-[13px] whitespace-nowrap">
          {t('{n} of {total}|ids', { n: complete, total })}
          <span className="sr-only"> {t('with all 4 IDs')}</span>
        </span>
      </div>
      {lines.length > 0 && (
        <ul className="mt-1 text-[13px] text-accent-foreground">
          {lines.map(({ sizes, place, id }) => (
            <li key={`${place} ${id}`} className="[overflow-wrap:anywhere]">
              {sizes.length === 1
                ? t('Class {size}', { size: sizes[0] })
                : t('Classes {sizes}', { sizes: sizes.join(', ') })}
              : {t(PLACE_NAMES[place])} <span className="font-mono">{id}</span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

/** What the chips mean. */
export function ClassChipsKey({ filtered }: { filtered: boolean }) {
  const t = useT();
  return (
    <ul aria-label={t('Key|legend')} className="flex flex-wrap gap-x-4 gap-y-1">
      <KeyItem complete found={false}>
        {t('all 4 IDs recorded')}
      </KeyItem>
      <KeyItem complete={false} found={false}>
        {t('IDs missing')}
      </KeyItem>
      {filtered && (
        <KeyItem complete found>
          {t('found by the ID filter')}
        </KeyItem>
      )}
    </ul>
  );
}

function KeyItem({
  complete,
  found,
  children,
}: {
  complete: boolean;
  found: boolean;
  children: ReactNode;
}) {
  return (
    <li className="flex items-center gap-1.5">
      <span aria-hidden className={chipClass({ complete, found })}>
        25
      </span>
      {children}
    </li>
  );
}
