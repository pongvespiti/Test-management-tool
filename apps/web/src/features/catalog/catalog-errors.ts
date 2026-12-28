import {
  CATALOG_ERRORS,
  type CatalogChangedDetails,
  type CatalogCodeTakenDetails,
  type CatalogFunctionNameTakenDetails,
  type CatalogImportNoModelsDetails,
  type CatalogInUseDetails,
  type CatalogPeriodOverlapDetails,
  type CatalogProposalWaitingDetails,
  type CatalogServerFeatureTakenDetails,
  type CatalogSetLabelDetails,
  type CatalogSizeTakenDetails,
  type CatalogStaleServerValueDTO,
} from '@tmt/shared';
import { formatDate } from '@/lib/format';
import type { TFunction } from '@/lib/i18n';
import { ApiError } from '@/services/client';
import { todayHere } from './set-form-model';

export const detailsOf = <T>(error: unknown, code: string): Partial<T> | null =>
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

/** Which function has the name already, and whether it only has to be restored. */
export function functionNameTakenText(error: unknown, t: TFunction): string | null {
  const details = detailsOf<CatalogFunctionNameTakenDetails>(
    error,
    CATALOG_ERRORS.functionNameTaken,
  );
  if (!details) return null;
  const { name = '', groupName: group = '' } = details;
  return details.retired
    ? t('“{name}” is retired in {group}. Restore it instead.', { name, group })
    : t('{group} already has “{name}”', { name, group });
}

/** Which server feature has the name already, and whether it only has to be restored. */
export function serverFeatureTakenText(error: unknown, t: TFunction): string | null {
  const details = detailsOf<CatalogServerFeatureTakenDetails>(
    error,
    CATALOG_ERRORS.serverFeatureTaken,
  );
  if (!details) return null;
  return details.retired
    ? t('“{name}” is in the list and retired. Restore it instead.', { name: details.name })
    : t('“{name}” is already in the list.', { name: details.name });
}

/** The server values somebody else changed since the person saw them, each with what it is now. */
export function staleServerValues(error: unknown): CatalogStaleServerValueDTO[] | null {
  const stale = detailsOf<CatalogChangedDetails>(error, CATALOG_ERRORS.changed)?.serverValues;
  return stale?.length ? stale : null;
}

/** A chosen class left the list while the form was open. */
export function sizeRetiredText(error: unknown, t: TFunction): string | null {
  return (
    detailsOf(error, CATALOG_ERRORS.sizeRetired) &&
    t('A class you chose was retired meanwhile. Choose another one.')
  );
}

/** The label the four IDs have already, and the classes that use them. */
export const setLabelDetails = (error: unknown) =>
  detailsOf<CatalogSetLabelDetails>(error, CATALOG_ERRORS.setLabel);

/**
 * Why the start date does not fit, with the days that do; `null` for any other error. The server
 * allows the latest date anywhere on earth; the person can choose only up to today.
 */
export function periodOverlapText(error: unknown, t: TFunction): string | null {
  const details = detailsOf<CatalogPeriodOverlapDetails>(error, CATALOG_ERRORS.periodOverlap);
  if (!details) return null;
  const { earliestStart, latestStart } = details;
  const today = todayHere();
  const last = latestStart && latestStart > today ? today : latestStart;
  // The current set may start tomorrow, recorded by somebody who is a day ahead.
  if (!last || (earliestStart && earliestStart > last))
    return t('This date overlaps another period of the class.');
  return earliestStart
    ? t('This date overlaps another period of the class. Choose a day from {from} to {to}.', {
        from: formatDate(earliestStart),
        to: formatDate(last),
      })
    : t('This date overlaps another period of the class. Choose {to} or an earlier day.', {
        to: formatDate(last),
      });
}

const isCode = (error: unknown, code: string) => error instanceof ApiError && error.code === code;

/** The class got its first set meanwhile, so the start of this one must be known. */
export const isStartRequired = (error: unknown) => isCode(error, CATALOG_ERRORS.startRequired);
export const isSameSet = (error: unknown) => isCode(error, CATALOG_ERRORS.sameSet);
export const isNothingToCorrect = (error: unknown) =>
  isCode(error, CATALOG_ERRORS.nothingToCorrect);
export const isClassRetired = (error: unknown) => isCode(error, CATALOG_ERRORS.classRetired);

/** Somebody changed the catalog after the preview of an import. */
export const importChangedDetails = (error: unknown) =>
  detailsOf<CatalogChangedDetails>(error, CATALOG_ERRORS.importChanged);
/** An answer of the import no longer fits. */
export const isImportRefused = (error: unknown) => isCode(error, CATALOG_ERRORS.importDecisions);
/** The workbook has no column for the model code; the headers that were found. */
export const noModelsDetails = (error: unknown) =>
  detailsOf<CatalogImportNoModelsDetails>(error, CATALOG_ERRORS.importNoModels);
/** The sheet has the column, and no model in it. */
export const isImportEmpty = (error: unknown) => isCode(error, CATALOG_ERRORS.importEmpty);

/** A function that was chosen anew for a change point is retired. */
export const isFunctionRetired = (error: unknown) => isCode(error, CATALOG_ERRORS.functionRetired);
/** The set is not Develop, not Final or not reviewed any more: somebody else was faster. */
export const isSetStateChanged = (error: unknown) =>
  [CATALOG_ERRORS.notDevelop, CATALOG_ERRORS.notFinal, CATALOG_ERRORS.notReviewed].some((code) =>
    isCode(error, code),
  );

/** A request for the class and these IDs waits already: which one. */
export const proposalWaitingDetails = (error: unknown) =>
  detailsOf<CatalogProposalWaitingDetails>(error, CATALOG_ERRORS.proposalWaiting);
/** Somebody else's reading is on the request, so its sender cannot withdraw it. */
export const isProposalShared = (error: unknown) => isCode(error, CATALOG_ERRORS.proposalShared);
/** The class uses or used the IDs that were read. */
export const isSetKnown = (error: unknown) => isCode(error, CATALOG_ERRORS.setKnown);
/** The class has nothing to correct any more. */
export const isNoSet = (error: unknown) => isCode(error, CATALOG_ERRORS.noSet);
export const isReasonRequired = (error: unknown) => isCode(error, CATALOG_ERRORS.reasonRequired);
