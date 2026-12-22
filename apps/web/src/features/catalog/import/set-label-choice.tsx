'use client';

import type { CatalogSetLabel } from '@tmt/shared';
import { SegmentedControl } from '@/components/common/list-controls';
import { useT } from '@/lib/i18n';
import { CATALOG_SET_LABELS } from '@/lib/labels';
import { useOptions } from '@/services/options';
import { SetLabelPill } from '../set-label-pill';

/** Develop or Final. A set that is there already has its label: then it is only shown. */
export function SetLabelChoice({
  name,
  value,
  fixed = false,
  onChange,
}: {
  /** Accessible name, already translated. */
  name: string;
  /** Null = different ones (the control for all rows). */
  value: CatalogSetLabel | null;
  fixed?: boolean;
  onChange: (label: CatalogSetLabel) => void;
}) {
  const t = useT();
  const options = useOptions().data;
  if (fixed && value)
    return (
      <span title={t('These four IDs are in the catalog already, with this label.')}>
        <SetLabelPill label={value} />
      </span>
    );
  return (
    <SegmentedControl<CatalogSetLabel | ''>
      aria-label={name}
      value={value ?? ''}
      disabled={!options}
      onChange={(label) => label && onChange(label)}
      options={(options?.values.catalogSetLabels ?? []).map((label) => ({
        value: label,
        label: CATALOG_SET_LABELS[label],
      }))}
    />
  );
}
