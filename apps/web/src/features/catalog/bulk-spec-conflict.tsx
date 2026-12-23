'use client';

import type { CatalogSpecValue } from '@tmt/shared';
import { TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import { MonoId } from '@/components/common/mono-id';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { formatDateTime, pluralize } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { CHUNK } from './bulk-check-table';
import { bulkCellKey } from './bulk-spec-model';
import { BulkBody, BulkFooter } from './bulk-spec-parts';
import { NOTICE_FOCUS } from './focus-notice';
import { FunctionName } from './function-name';
import { CONTROL_PATH_TEXTS } from './spec-texts';
import { SpecValueText } from './spec-value';
import type { BulkConflict, BulkSpec } from './use-bulk-spec';

/** Nothing was saved because somebody else changed some cells: what they were, are and would be. */
export function BulkSpecConflict({ bulk, conflict }: { bulk: BulkSpec; conflict: BulkConflict }) {
  const t = useT();
  const { details, stale, total } = conflict;
  const { changedBy, changedAt } = details;
  const names = new Map(bulk.functions.map((f) => [f.id, f]));
  const others = total - stale.length;
  const [shown, setShown] = useState(CHUNK);
  return (
    <>
      <BulkBody>
        <Alert variant="warning" {...NOTICE_FOCUS} className="shrink-0 outline-none">
          <TriangleAlert />
          <AlertTitle className="line-clamp-none">
            {t('Nothing was saved. Somebody else changed some of these values.')}
          </AlertTitle>
          <AlertDescription className="text-foreground">
            {changedBy && changedAt
              ? t(
                  '{name} saved on {date}, after you opened this list. Your choices are still here.',
                  { name: changedBy.displayName, date: formatDateTime(changedAt) },
                )
              : t('Somebody saved after you opened this list. Your choices are still here.')}
          </AlertDescription>
        </Alert>
        <h3 className="text-sm font-semibold">
          {t('Changed by somebody else: {n} of your {values}', {
            n: stale.length,
            values: pluralize(total, 'value'),
          })}
        </h3>
        {stale.slice(0, shown).map((cell) => {
          const fn = names.get(cell.functionId)!;
          return (
            <section
              key={bulkCellKey(cell)}
              aria-label={`${cell.modelCode} ${fn.name}`}
              className="flex shrink-0 flex-col gap-3 rounded-xl border p-4 text-sm"
            >
              <h4 className="flex flex-wrap items-baseline gap-x-4">
                <MonoId className="font-semibold">{cell.modelCode}</MonoId>
                <span className="font-semibold">
                  <FunctionName fn={fn} />
                </span>
                <span className="text-muted-foreground">
                  {t(CONTROL_PATH_TEXTS[cell.controlPath].toggle)}
                </span>
              </h4>
              <dl className="grid gap-3 sm:grid-cols-3">
                <Value label={t('You saw')} value={cell.seen} />
                <Value label={t('Value now')} value={cell.value} now />
                <Value label={t('Your new value')} value={cell.mine} />
              </dl>
              <p>
                {cell.value === cell.mine
                  ? t('The same as yours, so it will be left out.')
                  : t(
                      'Yours is different. In the next step, save yours or untick it to keep the value now.',
                    )}
              </p>
            </section>
          );
        })}
        {stale.length > shown && (
          <Button
            variant="ghost"
            size="sm"
            className="shrink-0 self-center"
            onClick={() => setShown((n) => n + CHUNK)}
          >
            {t('Show more ({n} left)', { n: stale.length - shown })}
          </Button>
        )}
        {others > 0 && (
          <p className="text-sm text-muted-foreground">
            {t('Your other {values} did not change meanwhile and are not saved either.', {
              values: pluralize(others, 'value'),
            })}
          </p>
        )}
      </BulkBody>
      <BulkFooter status={t('Nothing is saved yet')}>
        <Button variant="outline" onClick={bulk.close}>
          {t('Cancel my changes')}
        </Button>
        <Button onClick={bulk.checkAgain}>{t('Check again with the values now')}</Button>
      </BulkFooter>
    </>
  );
}

function Value({ label, value, now }: { label: string; value: CatalogSpecValue; now?: boolean }) {
  return (
    <div
      className={cn(
        'rounded-lg border border-transparent bg-muted px-4 py-3',
        now && 'border-warning bg-card',
      )}
    >
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd>
        <SpecValueText value={value} />
      </dd>
    </div>
  );
}
