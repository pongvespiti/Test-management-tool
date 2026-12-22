import {
  CATALOG_ERRORS,
  type CatalogChangedDetails,
  type CatalogCodeTakenDetails,
  type CatalogInUseDetails,
  type CatalogSizeTakenDetails,
  type UserRef,
} from '@tmt/shared';
import { conflict, notFound, unprocessable } from '../../common/errors/app.exception.js';

/** Codes only the API uses; those the web acts on are `CATALOG_ERRORS` in @tmt/shared. */
export const CATALOG_NOT_FOUND = {
  model: 'CATALOG_MODEL_NOT_FOUND',
  class: 'CATALOG_CLASS_NOT_FOUND',
  size: 'CATALOG_SIZE_NOT_FOUND',
} as const;
/** 422: a size id in the body that does not exist. */
export const BAD_CATALOG_SIZE = 'BAD_CATALOG_SIZE';

export const modelNotFound = () => notFound('Model', CATALOG_NOT_FOUND.model);
export const classNotFound = () => notFound('Class', CATALOG_NOT_FOUND.class);
export const sizeNotFound = () => notFound('Size', CATALOG_NOT_FOUND.size);

export const badSize = () => unprocessable(BAD_CATALOG_SIZE, 'A chosen size does not exist');

export const sizeRetired = (size: number) =>
  unprocessable(CATALOG_ERRORS.sizeRetired, `Size ${size} is retired: restore it first`);

export const codeTaken = (code: string) =>
  conflict(CATALOG_ERRORS.codeTaken, `The code ${code} exists already`, {
    code,
  } satisfies CatalogCodeTakenDetails);

export const sizeTaken = (size: number) =>
  conflict(CATALOG_ERRORS.sizeTaken, `Size ${size} is already in the list`, {
    size,
  } satisfies CatalogSizeTakenDetails);

export const inUse = (what: string, count: number) =>
  conflict(CATALOG_ERRORS.inUse, `${what} is used by ${count} model(s): retire it instead`, {
    count,
  } satisfies CatalogInUseDetails);

export const recordChanged = (changedBy: UserRef | null, changedAt: Date) =>
  conflict(CATALOG_ERRORS.changed, 'Someone else changed this record first', {
    changedBy,
    changedAt: changedAt.toISOString(),
  } satisfies CatalogChangedDetails);
