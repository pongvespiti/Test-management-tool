import {
  CATALOG_ERRORS,
  RUN_UNIT_ERRORS,
  type RunUnitChangedDetails,
  type RunUnitDTO,
} from '@tmt/shared';
import { detailsOf } from '@/features/catalog/catalog-errors';
import { ApiError } from '@/services/client';

/** The unit as it is now, when somebody else saved another one first; null for other errors. */
export const changedUnit = (error: unknown): RunUnitDTO | null =>
  detailsOf<RunUnitChangedDetails>(error, RUN_UNIT_ERRORS.changed)?.unit ?? null;

const RECORD_CHANGED: readonly string[] = [
  RUN_UNIT_ERRORS.answerRequired,
  RUN_UNIT_ERRORS.setDiffers,
  CATALOG_ERRORS.classRetired,
];

/** The catalog or the results of the run changed since the page read them: the form asks anew. */
export const isRecordChanged = (error: unknown): boolean =>
  error instanceof ApiError && RECORD_CHANGED.includes(error.code);
