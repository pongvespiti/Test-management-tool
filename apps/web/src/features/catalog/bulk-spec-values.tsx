'use client';

import type { CatalogControlPath, CatalogSpecValue } from '@tmt/shared';
import { Plus } from 'lucide-react';
import { useId, useRef } from 'react';
import { ErrorAlert } from '@/components/common/error-alert';
import { MonoId } from '@/components/common/mono-id';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { pluralize } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { useOptions } from '@/services/options';
import { BulkFunctionCard } from './bulk-function-card';
import { BulkFunctionPicker } from './bulk-function-picker';
import { BulkBody, BulkFooter, GoneNotice, LimitNotice } from './bulk-spec-parts';
import type { BulkSpec } from './use-bulk-spec';

/** Step 1: which functions, and their new values. */
export function BulkSpecValues({
  bulk,
  paths,
  specValues,
}: {
  bulk: BulkSpec;
  paths: readonly CatalogControlPath[];
  specValues: readonly CatalogSpecValue[];
}) {
  const t = useT();
  const reasonId = useId();
  const pickerButton = useRef<HTMLButtonElement>(null);
  // The button that closes the list goes with it; the focus moves to the one that opens it.
  const donePicking = () => {
    bulk.setPicking(false);
    pickerButton.current?.focus();
  };
  const maxReason = useOptions().data?.limits.catalog.maxReason;
  const { plan, functions, picking } = bulk;
  // All of them, unticked ones too: the way back to the check step must stay open.
  const changes = plan.writes.length;
  const status =
    changes > 0
      ? t('{values} will change. Nothing is saved yet.', { values: pluralize(changes, 'value') })
      : functions.length === 0
        ? t('No function chosen yet')
        : plan.same.length > 0
          ? t('All models have these values already')
          : t('Choose a new value first');
  return (
    <>
      <BulkBody>
        <div className="flex max-h-32 shrink-0 flex-wrap items-center gap-2 overflow-y-auto rounded-xl bg-muted px-4 py-3 text-sm">
          <span className="mr-1 font-semibold">{t('Models')}</span>
          {bulk.snapshot.models.map((m) => (
            <MonoId key={m.id} className="rounded-md border bg-card px-2 py-0.5">
              {m.code}
            </MonoId>
          ))}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold">{t('Functions to change')}</h3>
          <Button
            ref={pickerButton}
            variant="outline"
            aria-expanded={picking}
            onClick={() => bulk.setPicking(!picking)}
          >
            <Plus />
            {bulk.chosen.size > 0 ? t('Add or remove functions') : t('Choose functions')}
          </Button>
        </div>
        {picking ? (
          <BulkFunctionPicker bulk={bulk} onDone={donePicking} />
        ) : (
          <>
            {functions.length === 0 && (
              <p className="text-sm text-muted-foreground">
                {t(
                  'Choose the functions first. Then give each one a new value via app, via remote or both.',
                )}
              </p>
            )}
            {functions.map((fn) => (
              <BulkFunctionCard
                key={fn.id}
                bulk={bulk}
                fn={fn}
                paths={paths}
                specValues={specValues}
              />
            ))}
            <div className="flex flex-col gap-2">
              <Label htmlFor={reasonId}>
                <span className="font-semibold">{t('Reason or source')}</span>{' '}
                <span className="font-normal text-muted-foreground">{t('(optional)')}</span>
              </Label>
              <Input
                id={reasonId}
                value={bulk.reason}
                maxLength={maxReason}
                autoComplete="off"
                onChange={(e) => bulk.setReason(e.target.value)}
              />
              <p className="text-[13px] text-muted-foreground">
                {t('It is kept in the history of each model that changes.')}
              </p>
            </div>
          </>
        )}
        <GoneNotice bulk={bulk} />
        <LimitNotice bulk={bulk} />
        <ErrorAlert title="Could not save the spec" error={bulk.failure} />
      </BulkBody>
      <BulkFooter status={status}>
        <Button variant="outline" onClick={bulk.requestClose}>
          {t('Cancel')}
        </Button>
        <Button disabled={changes === 0 || bulk.overLimit} onClick={() => bulk.goTo('check')}>
          {changes === 0
            ? t('Check changes')
            : changes === 1
              ? t('Check 1 change')
              : t('Check {n} changes', { n: changes })}
        </Button>
      </BulkFooter>
    </>
  );
}
