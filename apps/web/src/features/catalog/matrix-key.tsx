'use client';

import type { CatalogSpecValue } from '@tmt/shared';
import { pluralize } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { SPEC_VALUE_TEXTS } from './spec-texts';
import { SpecChip } from './spec-value';

/** The line under the matrix: what the chips mean and how many models are shown. */
export function MatrixKey({
  values,
  shown,
  total,
  byId,
}: {
  values: readonly CatalogSpecValue[];
  shown: number;
  total: number;
  /** The SW/EEPROM filter is on: it finds classes, but the values are about the model. */
  byId: boolean;
}) {
  const t = useT();
  return (
    <div className="flex flex-none flex-wrap items-center justify-between gap-x-6 gap-y-1 border-t px-4 py-1.5 text-[13px]">
      <ul aria-label={t('Key|legend')} className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <li className="font-semibold">{t('Spec')}</li>
        {values.map((value) => (
          <li key={value} className="flex items-center gap-1.5">
            <span aria-hidden className="flex">
              <SpecChip value={value} />
            </span>
            {t(SPEC_VALUE_TEXTS[value].label)}
          </li>
        ))}
      </ul>
      <p role="status" className="text-muted-foreground">
        {t('{shown} of {models}', { shown, models: pluralize(total, 'model') })}
      </p>
      {byId && (
        <p className="basis-full text-muted-foreground">
          {t('Each value is about all classes of the model, not only the classes that match.')}
        </p>
      )}
    </div>
  );
}
