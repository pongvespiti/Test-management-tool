/** The words of app support. The rules are in `@tmt/shared`; only the wording is here. */
import {
  appSupportFace,
  CATALOG_ERRORS,
  type AppSupportFace,
  type AppSupportWords,
  type CatalogAppChoice,
  type CatalogAppSupportDTO,
  type CatalogStaleAppSupportDTO,
} from '@tmt/shared';
import { formatDateTime } from '@/lib/format';
import type { TFunction } from '@/lib/i18n';
import { ApiError } from '@/services/client';

/** The four places a model can have in the plan, without a version: quick views, filter, counts. */
export const APP_CHOICE_TEXTS: Record<CatalogAppChoice, { label: string }> = {
  supported: { label: 'Supported|app support' },
  planned: { label: 'Planned|app support' },
  not_planned: { label: 'Not planned|app support' },
  not_set: { label: 'Not set|app support' },
};

/** The words of the pill; `version` is the name of the version it goes with. */
export function appSupportText(face: AppSupportFace, version: string, t: TFunction): string {
  switch (face) {
    case 'supported':
      return t('Supported since {version}', { version });
    case 'planned':
      return t('Planned for {version}', { version });
    case 'out':
      return t('{version} is out, confirm support', { version });
    case 'not_planned':
      return t('Not planned|app support');
    case 'not_set':
      return t('Not set|app support');
  }
}

/** The same for the app support of a model as it is now. */
export const supportText = (support: CatalogAppSupportDTO | null, t: TFunction): string =>
  appSupportText(appSupportFace(support), support?.version?.name ?? '', t);

/** "Planned for 1.1.9 (Demo Lead, Dec 18, 2026)": what somebody else saved for a model. */
export const staleSupportText = (
  { changedBy, changedAt }: CatalogStaleAppSupportDTO,
  now: CatalogAppSupportDTO | null,
  t: TFunction,
): string =>
  t('{value} ({name}, {date})', {
    value: supportText(now, t),
    name: changedBy?.displayName ?? t('Unknown'),
    date: formatDateTime(changedAt),
  });

/** What a history row of an app support reads; `version` is the one the row went to. */
export function appSupportWordText(words: AppSupportWords, version: string, t: TFunction): string {
  switch (words) {
    case 'first_plan':
      return t('First plan');
    case 'planned_for':
      return t('Planned for {version}', { version });
    case 'set_supported':
      return t('Set to Supported');
    case 'set_not_planned':
      return t('Set to Not planned');
    case 'confirmed':
      return t('Support confirmed');
    case 'moved_earlier':
      return t('Moved earlier');
    case 'moved_later':
      return t('Moved later');
    case 'plan_changed':
      return t('Plan changed|app support');
    case 'corrected':
      return t('Status corrected');
    case 'cleared':
      return t('Cleared to Not set');
  }
}

/** Why the server refused a chosen version that is gone or retired; null for every other error. */
export function versionRefusalText(error: unknown, t: TFunction): string | null {
  if (!(error instanceof ApiError)) return null;
  if (error.code === CATALOG_ERRORS.versionRetired)
    return t('This version was retired meanwhile. Choose again.');
  if (error.code === CATALOG_ERRORS.badAppVersion)
    return t('This version does not exist any more. Choose again.');
  return null;
}

/** One of the models of a save was deleted or retired meanwhile. */
export const isModelGone = (error: unknown): boolean =>
  error instanceof ApiError && (error.status === 404 || error.code === CATALOG_ERRORS.modelRetired);

/**
 * Why an app support save was refused because of the version, the model or a missing reason;
 * null for every other error.
 */
export function appSupportRefusalText(error: unknown, t: TFunction): string | null {
  if (!(error instanceof ApiError)) return null;
  switch (error.code) {
    case CATALOG_ERRORS.versionReleased:
      return t('This version is released now, so nothing can be planned for it. Choose again.');
    case CATALOG_ERRORS.versionNotReleased:
      return t('This version is not released, so no model is supported since it. Choose again.');
    case CATALOG_ERRORS.modelRetired:
      return t('This model was retired meanwhile. Restore it first.');
    case CATALOG_ERRORS.reasonRequired:
      return t('This change needs a reason.');
    default:
      return versionRefusalText(error, t);
  }
}
