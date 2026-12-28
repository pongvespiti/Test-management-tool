'use client';

import type { AppVersionDTO } from '@tmt/shared';
import { useId } from 'react';
import { Button } from '@/components/ui/button';
import { pluralize } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { useCatalogModels } from '@/services/catalog';
import { NOTICE_FOCUS } from '../focus-notice';

/**
 * The question in the row below the version; it names the models that are planned for it. It takes
 * the focus, because the button that opened it is off while it is open.
 */
export function RetireVersionQuestion({
  version,
  busy,
  onCancel,
  onRetire,
}: {
  version: AppVersionDTO;
  busy: boolean;
  onCancel: () => void;
  onRetire: () => void;
}) {
  const t = useT();
  const questionId = useId();
  const { name, plannedModels, serverModels } = version;
  const planned = (useCatalogModels().data ?? [])
    .filter(
      ({ retiredAt, appSupport }) =>
        !retiredAt && appSupport?.status === 'planned' && appSupport.version?.id === version.id,
    )
    .map((model) => model.code);
  // Until the models are read (or when they cannot be), the number of the list says it.
  const models =
    planned.length > 0
      ? `${pluralize(planned.length, 'model')} (${planned.join(', ')})`
      : pluralize(plannedModels, 'model');
  return (
    <div
      {...NOTICE_FOCUS}
      role="group"
      aria-labelledby={questionId}
      className="flex flex-col gap-3 text-sm outline-none"
    >
      <p id={questionId} className="[overflow-wrap:anywhere]">
        <b>{t('Retire {name}?', { name })}</b>{' '}
        {plannedModels > 0 || planned.length > 0
          ? t('Planned for it: {models}. This plan stays until somebody changes it.', {
              models,
            })
          : t('No model is planned for it.')}{' '}
        {serverModels > 0 && (
          <>
            {t('Server features start in it in {models}. These values stay.', {
              models: pluralize(serverModels, 'model'),
            })}{' '}
          </>
        )}
        {t(
          'It leaves the lists where people choose. Its data and history stay, and you can restore it later.',
        )}
      </p>
      <div className="flex justify-end gap-2">
        <Button size="sm" variant="outline" disabled={busy} onClick={onCancel}>
          {t('Cancel')}
        </Button>
        <Button
          size="sm"
          variant="outline"
          className="border-destructive text-destructive"
          loading={busy}
          onClick={onRetire}
        >
          {t('Retire {name}', { name })}
        </Button>
      </div>
    </div>
  );
}
