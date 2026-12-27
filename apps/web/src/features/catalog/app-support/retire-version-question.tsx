'use client';

import type { AppVersionDTO } from '@tmt/shared';
import { Button } from '@/components/ui/button';
import { pluralize } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { useCatalogModels } from '@/services/catalog';

/** The question in the row below the version; it names the models that are planned for it. */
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
  const { name, plannedModels } = version;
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
    <div className="flex flex-col gap-3 text-sm">
      <p className="[overflow-wrap:anywhere]">
        <b>{t('Retire {name}?', { name })}</b>{' '}
        {plannedModels > 0 || planned.length > 0
          ? t('Planned for it: {models}. They keep this plan until somebody moves them.', {
              models,
            })
          : t('No model is planned for it.')}{' '}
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
