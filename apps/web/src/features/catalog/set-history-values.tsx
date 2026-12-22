'use client';

import { MonoId } from '@/components/common/mono-id';
import { useT } from '@/lib/i18n';
import type { SetHistoryValues } from './catalog-history-model';
import { SetLabelPill } from './set-label-pill';

/** An SW/EEPROM set in the history: every ID with its name, the label and the start. */
export function SetHistoryCell({ values }: { values: SetHistoryValues | null }) {
  const t = useT();
  if (!values) return <>—</>;
  const { ids, label, start } = values;
  return (
    <div className="flex flex-col items-start gap-1.5">
      <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-2 gap-y-0.5 text-[13px]">
        {ids.map(({ name, id }) => (
          <div key={name} className="contents">
            <dt className="text-muted-foreground">{name}</dt>
            <dd>
              {id ? (
                <MonoId className="font-semibold whitespace-normal [overflow-wrap:anywhere]">
                  {id}
                </MonoId>
              ) : (
                <span className="text-muted-foreground">{t('Not recorded|catalog')}</span>
              )}
            </dd>
          </div>
        ))}
        {start && (
          <div className="contents">
            <dt className="text-muted-foreground">{t('Start date')}</dt>
            <dd className="whitespace-nowrap">{start}</dd>
          </div>
        )}
      </dl>
      {label && <SetLabelPill label={label} />}
    </div>
  );
}
