import {
  CATALOG_ERRORS,
  type CatalogChangedDetails,
  type CatalogCodeTakenDetails,
  type CatalogInUseDetails,
  type CatalogSizeTakenDetails,
} from '@tmt/shared';
import type { TFunction } from '@/lib/i18n';
import { ApiError } from '@/services/client';

const detailsOf = <T>(error: unknown, code: string): Partial<T> | null =>
  error instanceof ApiError && error.code === code ? ((error.details ?? {}) as Partial<T>) : null;

/** Who saved first, when the record changed since it was opened. */
export const changedDetails = (error: unknown) =>
  detailsOf<CatalogChangedDetails>(error, CATALOG_ERRORS.changed);

/** How many records use the thing that was to be deleted. */
export const inUseDetails = (error: unknown) =>
  detailsOf<CatalogInUseDetails>(error, CATALOG_ERRORS.inUse);

/** "ACU25X is already in the catalog", or `null` for any other error. */
export function codeTakenText(error: unknown, t: TFunction): string | null {
  const details = detailsOf<CatalogCodeTakenDetails>(error, CATALOG_ERRORS.codeTaken);
  return details && t('{code} is already in the catalog', { code: details.code });
}

export function sizeTakenText(error: unknown, t: TFunction): string | null {
  const details = detailsOf<CatalogSizeTakenDetails>(error, CATALOG_ERRORS.sizeTaken);
  return details && t('Class {size} is already in the list', { size: details.size });
}

/** A chosen class left the list while the form was open. */
export function sizeRetiredText(error: unknown, t: TFunction): string | null {
  return (
    detailsOf(error, CATALOG_ERRORS.sizeRetired) &&
    t('A class you chose was retired meanwhile. Choose another one.')
  );
}
