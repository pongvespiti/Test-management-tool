import type { CatalogHistoryEntryDTO, CatalogHistoryValues } from '@tmt/shared';
import { CATALOG_MARKET_STATUS_LABELS } from '@/lib/labels';
import type { TFunction } from '@/lib/i18n';

/** Values of a change in a fixed order; the server may send its JSON keys in any order. */
const VALUE_ORDER = [
  'code',
  'size',
  'markets',
  'marketStatus',
  'gen',
  'remark',
  'retired',
] as const satisfies readonly (keyof CatalogHistoryValues)[];

type ValueKey = (typeof VALUE_ORDER)[number];

const FIELD_NAMES = {
  code: 'Model code',
  size: 'Class (size)',
  markets: 'Markets',
  marketStatus: 'Market status',
  gen: 'Gen',
  remark: 'Note',
  retired: 'In use or retired',
} as const satisfies Record<ValueKey, string>;

/** What the change is about: "Class 60", or the model itself. */
export function historySubject(entry: CatalogHistoryEntryDTO, t: TFunction): string {
  if (entry.entityType === 'model') return entry.modelCode ?? t('Model');
  return entry.size === null ? t('Class') : t('Class {size}', { size: entry.size });
}

/** What was done: "Added", or the name of the changed value. */
export function historyAction(entry: CatalogHistoryEntryDTO, t: TFunction): string {
  switch (entry.action) {
    case 'created':
      return t('Added|history');
    case 'retired':
      return t('Retired');
    case 'restored':
      return t('Restored');
    case 'deleted':
      return t('Deleted|history');
    case 'recorded':
      return t('Set recorded');
    case 'corrected':
      return t('Set corrected');
    case 'updated': {
      const key = VALUE_ORDER.find(
        (k) => entry.after?.[k] !== undefined || entry.before?.[k] !== undefined,
      );
      return key ? fieldName(entry, key, t) : t('Changed');
    }
  }
}

const fieldName = (entry: CatalogHistoryEntryDTO, key: ValueKey, t: TFunction): string =>
  key === 'code' && entry.entityType === 'class' ? t('Class code') : t(FIELD_NAMES[key]);

function valueText(
  entry: CatalogHistoryEntryDTO,
  values: CatalogHistoryValues,
  key: ValueKey,
  t: TFunction,
): string | null {
  if (key === 'marketStatus') {
    if (values.marketStatus) return CATALOG_MARKET_STATUS_LABELS[values.marketStatus];
    return values.marketStatus === null ? t('Same as the model') : null;
  }
  if (key === 'retired') {
    if (values.retired === undefined) return null;
    return values.retired ? t('Retired') : t('In use|catalog');
  }
  if (key === 'markets') return values.markets?.join(', ') || null;
  // The size of a class is already in the subject of the row.
  if (key === 'size' && entry.entityType === 'class') return null;
  const value = values[key];
  return value === undefined || value === null || value === '' ? null : String(value);
}

/** The old or new values as text, `null` when there is nothing to show. */
export function historyValues(
  entry: CatalogHistoryEntryDTO,
  side: 'before' | 'after',
  t: TFunction,
): string | null {
  const values = entry[side];
  if (!values) return null;
  const texts = VALUE_ORDER.map((key) => valueText(entry, values, key, t)).filter(
    (v): v is string => v !== null,
  );
  return texts.length > 0 ? texts.join(' · ') : null;
}

/** One line for the history of a list: "Class 71 added". */
export function historySentence(entry: CatalogHistoryEntryDTO, t: TFunction): string {
  const name = historySubject(entry, t);
  switch (entry.action) {
    case 'created':
      return t('{name} added', { name });
    case 'retired':
      return t('{name} retired', { name });
    case 'restored':
      return t('{name} restored', { name });
    case 'deleted':
      return t('{name} deleted', { name });
    case 'recorded':
    case 'corrected':
    case 'updated':
      return t('{name} changed', { name });
  }
}

/** What a saved operation did: the action of its first row, or "Changed" for any edit. */
export const operationAction = (
  entries: readonly CatalogHistoryEntryDTO[],
  t: TFunction,
): string => {
  const first = entries[0]!;
  return first.action === 'updated' ? t('Changed') : historyAction(first, t);
};

/** The things one saved operation touched, each once, for its closed row. */
export const operationSubjects = (
  entries: readonly CatalogHistoryEntryDTO[],
  t: TFunction,
): string => [...new Set(entries.map((e) => historySubject(e, t)))].join(', ');
