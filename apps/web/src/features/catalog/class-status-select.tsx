'use client';

import type { CatalogMarketStatus } from '@tmt/shared';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useT } from '@/lib/i18n';
import { CATALOG_MARKET_STATUS_LABELS } from '@/lib/labels';
import { useOptions } from '@/services/options';
import { SAME_AS_MODEL, type ClassStatusChoice } from './class-status-model';

/** Market status of a class: as the model, or one of its own. */
export function ClassStatusSelect({
  id,
  value,
  modelStatus,
  onChange,
}: {
  id: string;
  value: ClassStatusChoice;
  modelStatus: CatalogMarketStatus;
  onChange: (value: ClassStatusChoice) => void;
}) {
  const t = useT();
  const statuses = useOptions().data?.values.catalogMarketStatuses;
  return (
    <Select
      value={value}
      onValueChange={(v) => onChange(v as ClassStatusChoice)}
      disabled={!statuses}
    >
      <SelectTrigger id={id} className="w-full">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={SAME_AS_MODEL}>
          {t('Same as the model ({status})', {
            status: CATALOG_MARKET_STATUS_LABELS[modelStatus],
          })}
        </SelectItem>
        {statuses?.map((s) => (
          <SelectItem key={s} value={s}>
            {CATALOG_MARKET_STATUS_LABELS[s]}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
