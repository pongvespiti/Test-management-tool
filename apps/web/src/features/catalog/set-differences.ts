import { CATALOG_ID_PLACES, type CatalogProposalPeriodDTO } from '@tmt/shared';
import type { TFunction } from '@/lib/i18n';
import { CATALOG_SET_LABELS } from '@/lib/labels';
import { PLACE_NAMES, startText } from './set-text';

type SeenSet = Pick<CatalogProposalPeriodDTO, 'set' | 'validFrom'>;

/** Name and new value of what somebody else changed in a period, for "Show the new value". */
export function periodDifferences(
  seen: SeenSet | null,
  now: SeenSet | null,
  t: TFunction,
): { label: string; value: string }[] {
  if (!now) return seen ? [{ label: t('SW/EEPROM'), value: t('Not recorded|catalog') }] : [];
  const rows = CATALOG_ID_PLACES.filter((place) => seen?.set[place] !== now.set[place]).map(
    (place) => ({
      label: t(PLACE_NAMES[place]),
      value: now.set[place] || t('Not recorded|catalog'),
    }),
  );
  if (seen?.set.label !== now.set.label)
    rows.push({ label: t('Label'), value: CATALOG_SET_LABELS[now.set.label] });
  if (!seen || seen.validFrom !== now.validFrom)
    rows.push({ label: t('Start date'), value: startText(now.validFrom, t) });
  return rows;
}
