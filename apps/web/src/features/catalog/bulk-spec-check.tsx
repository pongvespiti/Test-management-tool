'use client';

import { ArrowLeft, ChevronRight } from 'lucide-react';
import { useState } from 'react';
import { ErrorAlert } from '@/components/common/error-alert';
import { MonoId } from '@/components/common/mono-id';
import { Button } from '@/components/ui/button';
import { pluralize } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { BulkCheckTable, CHUNK } from './bulk-check-table';
import { bulkCellKey } from './bulk-spec-model';
import { BulkBody, BulkFooter, GoneNotice, LimitNotice } from './bulk-spec-parts';
import { CONTROL_PATH_TEXTS, SPEC_VALUE_TEXTS } from './spec-texts';
import type { BulkSpec } from './use-bulk-spec';

/** Step 2: every change before and after; only the ticked ones are saved. */
export function BulkSpecCheck({ bulk }: { bulk: BulkSpec }) {
  const t = useT();
  const { plan, ticked, snapshot, reason } = bulk;
  const changing = new Set(ticked.map((c) => c.modelId));
  const unchanged = snapshot.models.filter((m) => !changing.has(m.id));
  const left = plan.writes.length - ticked.length;
  // The codes stand where the sentence of each language has them, in the font of codes.
  const [before, after] = t('No change for {codes}.', { codes: '\n' }).split('\n');
  // A conflict can end here: somebody else has saved every value that was chosen.
  if (plan.writes.length === 0) return <NothingLeft bulk={bulk} />;
  return (
    <>
      <BulkBody>
        <div className="text-sm">
          <p>
            <b className="font-semibold">
              {t('{values} change in {models}.', {
                values: pluralize(ticked.length, 'value'),
                models: pluralize(changing.size, 'model'),
              })}
            </b>{' '}
            {unchanged.length > 0 && (
              <span>
                {before}
                <MonoId>{unchanged.map((m) => m.code).join(', ')}</MonoId>
                {after}
              </span>
            )}
          </p>
          <p className="text-muted-foreground">
            {left > 0
              ? t('{values} unticked, so not changed.', { values: pluralize(left, 'value') })
              : t('Untick a value that must stay as it was.')}
          </p>
        </div>
        <GoneNotice bulk={bulk} />
        <LimitNotice bulk={bulk} />
        <ErrorAlert title="Could not save the spec" error={bulk.failure} />
        <BulkCheckTable bulk={bulk} />
        <LeftOut bulk={bulk} />
        <p className="text-sm">
          <b className="mr-2 font-semibold">{t('Reason or source')}</b>
          {reason.trim() || t('none|reason')}
        </p>
      </BulkBody>
      <BulkFooter status={t('Nothing is saved yet')}>
        <Button variant="outline" disabled={bulk.saving} onClick={() => bulk.goTo('values')}>
          <ArrowLeft />
          {t('Back to the values')}
        </Button>
        <Button
          loading={bulk.saving}
          disabled={ticked.length === 0 || bulk.overLimit || bulk.gone.length > 0}
          onClick={() => void bulk.submit()}
        >
          {ticked.length === 1 ? t('Save 1 change') : t('Save {n} changes', { n: ticked.length })}
        </Button>
      </BulkFooter>
    </>
  );
}

/** No value differs any more: no table and no save, only the way back or out. */
function NothingLeft({ bulk }: { bulk: BulkSpec }) {
  const t = useT();
  return (
    <>
      <BulkBody>
        <p className="text-sm font-semibold">{t('All models have these values already')}</p>
        <LeftOut bulk={bulk} />
      </BulkBody>
      <BulkFooter status={t('Nothing is saved yet')}>
        <Button variant="outline" onClick={() => bulk.goTo('values')}>
          <ArrowLeft />
          {t('Back to the values')}
        </Button>
        <Button onClick={bulk.close}>{t('Close')}</Button>
      </BulkFooter>
    </>
  );
}

/** The cells that are the same already, folded. */
function LeftOut({ bulk }: { bulk: BulkSpec }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [shown, setShown] = useState(CHUNK);
  const { same } = bulk.plan;
  if (same.length === 0) return null;
  const codes = new Map(bulk.snapshot.models.map((m) => [m.id, m.code]));
  const names = new Map(bulk.functions.map((f) => [f.id, f.name]));
  return (
    <div className="text-sm text-muted-foreground">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="flex min-h-6 items-center gap-2 rounded outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <ChevronRight aria-hidden className={cn('size-4', open && 'rotate-90')} />
        {t('{values} left out: already the same', { values: pluralize(same.length, 'value') })}
      </button>
      {open && (
        <ul className="mt-1 max-h-48 overflow-y-auto pl-6">
          {same.slice(0, shown).map((c) => (
            <li key={bulkCellKey(c)}>
              <MonoId>{codes.get(c.modelId)}</MonoId>{' '}
              {t(CONTROL_PATH_TEXTS[c.controlPath].cell, { name: names.get(c.functionId) })}:{' '}
              {t(SPEC_VALUE_TEXTS[c.value].label)}
            </li>
          ))}
          {same.length > shown && (
            <li>
              <Button variant="ghost" size="sm" onClick={() => setShown((n) => n + CHUNK)}>
                {t('Show more ({n} left)', { n: same.length - shown })}
              </Button>
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
