/**
 * The words of server features in the history. A row says what was typed then; whether its version
 * is released today is not for the history to judge.
 */
import type { CatalogHistoryEntryDTO, CatalogHistoryValues, ServerHistoryLine } from '@tmt/shared';
import type { TFunction } from '@/lib/i18n';
import { notRecordedText, serverOffText } from './server-texts';

/** One side of a changed value: "On from 1.1.8", "On in every version", "Off", "Not recorded". */
export function serverHistoryValue(values: CatalogHistoryValues | null, t: TFunction): string {
  if (!values) return notRecordedText(t);
  if (!values.enabled) return serverOffText(t);
  return values.fromVersion
    ? t('On from {version}|server', { version: values.fromVersion.name })
    : t('On in every version|server');
}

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
