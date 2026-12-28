/** Why the server refused a change of the list of app versions, in words. */
import {
  CATALOG_ERRORS,
  type AppVersionInUseDetails,
  type AppVersionModelRefDTO,
  type CatalogVersionSupportedDetails,
  type CatalogVersionTakenDetails,
} from '@tmt/shared';
import { pluralize } from '@/lib/format';
import type { TFunction } from '@/lib/i18n';
import { ApiError } from '@/services/client';

const detailsOf = <T>(error: unknown, code: string): Partial<T> | null =>
  error instanceof ApiError && error.code === code ? ((error.details ?? {}) as Partial<T>) : null;

/** "ACU**X, ACU**Y (retired)" */
export const modelNames = (
  models: readonly Pick<AppVersionModelRefDTO, 'code' | 'retired'>[],
  t: TFunction,
): string =>
  models.map((m) => (m.retired ? t('{code} (retired)', { code: m.code }) : m.code)).join(', ');

/** Which version has the name already, and whether it only has to be restored. */
export function versionTakenText(error: unknown, t: TFunction): string | null {
  const details = detailsOf<CatalogVersionTakenDetails>(error, CATALOG_ERRORS.versionTaken);
  if (!details) return null;
  return details.retired
    ? t('{name} is in the list and retired. Restore it instead.', { name: details.name })
    : t('{name} is already in the list.', { name: details.name });
}

/** Which models keep the release date of the version from being cleared. */
export function versionSupportedText(error: unknown, t: TFunction): string | null {
  const details = detailsOf<CatalogVersionSupportedDetails>(error, CATALOG_ERRORS.versionSupported);
  return (
    details &&
    t('The date cannot be cleared. These models are supported since this version: {models}.', {
      models: modelNames(details.models ?? [], t),
    })
  );
}

/** Why the version cannot be edited any more or the edit is incomplete. */
export function versionEditRefusal(error: unknown, t: TFunction): string | null {
  if (!(error instanceof ApiError)) return null;
  switch (error.code) {
    case CATALOG_ERRORS.versionRetired:
      return t('This version was retired meanwhile. Restore it first; nothing was saved.');
    case CATALOG_ERRORS.versionNotFound:
      return t('This version was deleted meanwhile. Nothing was saved.');
    case CATALOG_ERRORS.reasonRequired:
      return t('This change needs a reason.');
    default:
      return null;
  }
}

/** What uses the version that was to be deleted: the models by name, the releases as a count. */
export function versionInUseText(name: string, error: unknown, t: TFunction): string {
  const {
    models: supported = [],
    serverModels = [],
    releases = 0,
  } = detailsOf<AppVersionInUseDetails>(error, CATALOG_ERRORS.inUse) ?? {};
  // A model can be in both lists: by its app support and by its server features.
  const models = [...new Map([...supported, ...serverModels].map((m) => [m.id, m])).values()];
  const users = [
    ...(models.length > 0 ? [modelNames(models, t)] : []),
    ...(releases > 0 ? [pluralize(releases, 'release')] : []),
  ];
  return users.length === 0
    ? t('Something still uses {name}. Retire it instead.', { name })
    : t('{name} is used by {users}. Retire it instead.', { name, users: users.join(', ') });
}
