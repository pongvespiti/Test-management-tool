'use client';

import type { CatalogServerFeatureDTO } from '@tmt/shared';
import { useId, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useT } from '@/lib/i18n';
import { useOptions } from '@/services/options';
import type { useServerFeatureActions } from '../use-catalog-actions';

/** The question in the row below the feature (picture 14), with an optional reason. */
export function RetireFeatureQuestion({
  feature,
  actions,
  onClose,
}: {
  feature: CatalogServerFeatureDTO;
  actions: Pick<ReturnType<typeof useServerFeatureActions>, 'retire'>;
  onClose: (retiredNow: boolean) => void;
}) {
  const t = useT();
  const questionId = useId();
  const reasonId = useId();
  const max = useOptions().data?.limits.catalog.maxReason;
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const { name, modelCount } = feature;
  const retire = async () => {
    setBusy(true);
    const retired = await actions.retire(feature, reason);
    setBusy(false);
    // Refused, the typed reason stays with the question.
    if (retired) onClose(true);
  };
  return (
    <form
      noValidate
      aria-labelledby={questionId}
      className="flex flex-col gap-3 text-sm"
      onSubmit={(e) => {
        e.preventDefault();
        void retire();
      }}
    >
      <p id={questionId}>
        <b>{t('Retire {name}?', { name })}</b> {usedText(modelCount, t)}{' '}
        {modelCount === 1
          ? t(
              'Its values and history stay, but the feature leaves the pages and pick lists. You can restore it later.',
            )
          : t(
              'Their values and history stay, but the feature leaves the pages and pick lists. You can restore it later.',
            )}
      </p>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex min-w-60 flex-1 flex-col gap-2">
          <Label htmlFor={reasonId} className="gap-1">
            {t('Reason')}
            <span className="font-normal text-muted-foreground">{t('(optional)')}</span>
          </Label>
          <Input
            id={reasonId}
            autoFocus
            autoComplete="off"
            className="bg-card"
            maxLength={max}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </div>
        <div className="flex gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={busy}
            onClick={() => onClose(false)}
          >
            {t('Cancel')}
          </Button>
          <Button
            type="submit"
            size="sm"
            variant="outline"
            className="border-destructive text-destructive"
            loading={busy}
          >
            {t('Retire {name}', { name })}
          </Button>
        </div>
      </div>
    </form>
  );
}

const usedText = (models: number, t: ReturnType<typeof useT>): string => {
  if (models === 0) return t('No model in use has a value for it.');
  return models === 1
    ? t('1 model has a value for it.')
    : t('{n} models have a value for it.', { n: models });
};
