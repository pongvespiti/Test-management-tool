'use client';

import type { CatalogFunctionDTO } from '@tmt/shared';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { pluralize } from '@/lib/format';
import { useT } from '@/lib/i18n';
import type { useFunctionActions } from './use-catalog-actions';

/** The question in the row below the function (as picture 14). */
export function RetireFunctionQuestion({
  fn,
  actions,
  onClose,
}: {
  fn: CatalogFunctionDTO;
  actions: Pick<ReturnType<typeof useFunctionActions>, 'retire'>;
  onClose: (retiredNow: boolean) => void;
}) {
  const t = useT();
  const [busy, setBusy] = useState(false);
  const retire = async () => {
    setBusy(true);
    const retired = await actions.retire(fn);
    setBusy(false);
    onClose(retired);
  };
  return (
    <div className="flex flex-col gap-3 text-sm">
      <p>
        <b>{t('Retire {name}?', { name: fn.name })}</b>{' '}
        {fn.modelCount > 0
          ? t(
              'It has a spec in {models}. The values and history stay, but the function leaves the pages and pick lists. You can restore it later.',
              { models: pluralize(fn.modelCount, 'model') },
            )
          : t(
              'No model has a spec for it. It leaves the pages and pick lists. You can restore it later.',
            )}
      </p>
      <div className="flex justify-end gap-2">
        <Button size="sm" variant="outline" disabled={busy} onClick={() => onClose(false)}>
          {t('Cancel')}
        </Button>
        <Button
          size="sm"
          variant="outline"
          className="border-destructive text-destructive"
          loading={busy}
          onClick={() => void retire()}
        >
          {t('Retire {name}', { name: fn.name })}
        </Button>
      </div>
    </div>
  );
}
