/**
 * The words of server features in the history. A row says what was typed then; whether its version
 * is released today is not for the history to judge.
 */
import type { CatalogHistoryEntryDTO, CatalogHistoryValues, ServerHistoryLine } from '@tmt/shared';
import type { TFunction } from '@/lib/i18n';
import { storedValueText } from './server-texts';

/** One side of a changed value; null = Not recorded. */
export const serverHistoryValue = (values: CatalogHistoryValues | null, t: TFunction): string =>
  storedValueText(
    values && { enabled: values.enabled ?? false, version: values.fromVersion ?? null },
    t,
  );

/** "Classes 25, 35", with the market when the value is only for one: "Class 25, TW". */
export function serverHistoryWhere({ sizes, market }: ServerHistoryLine, t: TFunction): string {
  const classes =
    sizes.length === 1
      ? t('Class {size}', { size: sizes[0]! })
      : t('Classes {sizes}', { sizes: sizes.join(', ') });
  return market ? t('{classes}, only {market}|server', { classes, market }) : classes;
}

/** A feature of the list was renamed; `null` for every other change. */
export function serverFeatureSentence(
  { entityType, action, before, after }: CatalogHistoryEntryDTO,
  name: string,
  t: TFunction,
): string | null {
  if (entityType !== 'server_feature' || action !== 'updated') return null;
  return after?.featureNameTh === undefined
    ? t('{old} renamed to {name}', { old: before?.featureName ?? '', name })
    : t('Thai name of {name} changed', { name });
}
