'use client';

import type { EnvEntryDTO } from '@tmt/shared';
import { useId } from 'react';
import { useT } from '@/lib/i18n';
import { UnitFields } from './unit-fields';
import type { UnitForm } from './use-unit-form';

/** The unit of a new run, above its environment (picture 10c). */
export function NewRunUnit({
  unit,
  environment,
  hasTestDate,
}: {
  unit: UnitForm;
  /** The rows as typed: TMT fills the empty ones with the reading. */
  environment: readonly EnvEntryDTO[];
  hasTestDate: boolean;
}) {
  const t = useT();
  const id = useId();
  return (
    <section aria-labelledby={id} className="flex min-w-0 flex-col gap-3">
      <h3 id={id} className="text-sm font-semibold">
        {t('Unit tested (optional)')}
      </h3>
      <UnitFields unit={unit} layout="dialog" environment={environment} hasTestDate={hasTestDate} />
    </section>
  );
}
