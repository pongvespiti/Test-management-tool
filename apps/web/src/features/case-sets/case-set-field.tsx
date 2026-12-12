'use client';

import { ComboboxSelect } from '@/components/common/combobox-select';
import { useT } from '@/lib/i18n';
import { useCaseSets } from '@/services/case-sets';

/** Optional case set of a suite for the run forms (empty = no set). */
export function CaseSetField({
  projectId,
  suiteId,
  value,
  onChange,
  id,
}: {
  projectId: number;
  suiteId: number | null;
  value: string | null;
  onChange: (value: string | null) => void;
  id?: string;
}) {
  const t = useT();
  const sets = useCaseSets(projectId, suiteId, suiteId !== null);
  return (
    <ComboboxSelect
      id={id}
      aria-label={t('Case set')}
      options={(sets.data ?? []).map((s) => ({
        value: String(s.id),
        label: s.name,
        hint: t('{count} cases', { count: s.caseCount }),
      }))}
      value={value}
      onChange={onChange}
      placeholder={t('No case set (all cases)')}
      clearLabel={t('No case set (all cases)')}
      emptyText={t('No case sets in this suite')}
      disabled={suiteId === null}
    />
  );
}
