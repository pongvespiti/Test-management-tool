import type { CatalogFitment, CatalogMarketStatus, CatalogWorkbookField } from '@tmt/shared';
import type { TFunction } from '@/lib/i18n';
import { CATALOG_FITMENT_LABELS, CATALOG_MARKET_STATUS_LABELS } from '@/lib/labels';

/** Names of the values of a model that a file has besides IDs and spec (English keys). */
export const FIELD_TEXTS: Record<CatalogWorkbookField, string> = {
  markets: 'Markets',
  marketStatus: 'Market status',
  gen: 'Gen',
  fitment: 'Built in or option',
  remark: 'Note',
  remoteCode: 'Remote control code',
  manualUrl: 'Manual link',
};

/** A value of one of these fields as words; '' and [] = nothing. */
export function fieldValueText(
  field: CatalogWorkbookField,
  value: string | readonly string[],
  t: TFunction,
): string {
  const text = typeof value === 'string' ? value : value.join(', ');
  if (text === '') return t('Nothing');
  if (field === 'fitment') return CATALOG_FITMENT_LABELS[text as CatalogFitment] ?? text;
  if (field === 'marketStatus')
    return CATALOG_MARKET_STATUS_LABELS[text as CatalogMarketStatus] ?? text;
  return text;
}
