import {
  CATALOG_ERRORS,
  type CatalogChangedDetails,
  type CatalogCodeTakenDetails,
  type CatalogInUseDetails,
  type CatalogPeriodOverlapDetails,
  type CatalogSetLabelDetails,
  type CatalogSizeTakenDetails,
  type UserRef,
} from '@tmt/shared';
import { conflict, notFound, unprocessable } from '../../common/errors/app.exception.js';

/** Codes only the API uses; those the web acts on are `CATALOG_ERRORS` in @tmt/shared. */
export const CATALOG_NOT_FOUND = {
  model: 'CATALOG_MODEL_NOT_FOUND',
  class: 'CATALOG_CLASS_NOT_FOUND',
  size: 'CATALOG_SIZE_NOT_FOUND',
  set: 'CATALOG_SET_NOT_FOUND',
} as const;
/** 422: a size id in the body that does not exist. */
export const BAD_CATALOG_SIZE = 'BAD_CATALOG_SIZE';

export const modelNotFound = () => notFound('Model', CATALOG_NOT_FOUND.model);
export const classNotFound = () => notFound('Class', CATALOG_NOT_FOUND.class);
export const sizeNotFound = () => notFound('Size', CATALOG_NOT_FOUND.size);

export const setNotFound = () => notFound('SW/EEPROM set', CATALOG_NOT_FOUND.set);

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

/** `why`: what uses the record, e.g. "Size 25 is used by 2 model(s)". */
export const inUse = (why: string, count: number) =>
  conflict(CATALOG_ERRORS.inUse, `${why}: retire it instead`, {
    count,
  } satisfies CatalogInUseDetails);

export const recordChanged = (changedBy: UserRef | null, changedAt: Date) =>
  conflict(CATALOG_ERRORS.changed, 'Someone else changed this record first', {
    changedBy,
    changedAt: changedAt.toISOString(),
  } satisfies CatalogChangedDetails);

export const startRequired = () =>
  unprocessable(CATALOG_ERRORS.startRequired, 'Only the first set may have an unknown start');

export const sameSet = () =>
  unprocessable(CATALOG_ERRORS.sameSet, 'The class uses these four IDs already');

export const periodOverlap = ({ earliestStart, latestStart }: CatalogPeriodOverlapDetails) =>
  conflict(
    CATALOG_ERRORS.periodOverlap,
    earliestStart === null
      ? `The start must be ${latestStart} or earlier`
      : `The start must be from ${earliestStart} to ${latestStart}`,
    { earliestStart, latestStart } satisfies CatalogPeriodOverlapDetails,
  );

export const setLabelDiffers = (details: CatalogSetLabelDetails) =>
  conflict(
    CATALOG_ERRORS.setLabel,
    `The only possible label of these IDs is ${details.label}`,
    details,
  );

export const classRetired = (code: string) =>
  unprocessable(
    CATALOG_ERRORS.classRetired,
    `Class ${code} or its model is retired: restore it first`,
  );

export const nothingToCorrect = () =>
  unprocessable(CATALOG_ERRORS.nothingToCorrect, 'Neither an ID nor the start date changes');
