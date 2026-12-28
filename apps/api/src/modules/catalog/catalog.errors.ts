import {
  CATALOG_ERRORS,
  type AppVersionInUseDetails,
  type AppVersionModelRefDTO,
  type CatalogStaleAppSupportDTO,
  type CatalogVersionSupportedDetails,
  type CatalogVersionTakenDetails,
  type CatalogChangedDetails,
  type CatalogCodeTakenDetails,
  type CatalogFunctionNameTakenDetails,
  type CatalogImportDecisionsDetails,
  type CatalogInUseDetails,
  type CatalogMergeChoicesDetails,
  type CatalogPeriodOverlapDetails,
  type CatalogProposalWaitingDetails,
  type CatalogServerFeatureTakenDetails,
  type CatalogServerRefusedDetails,
  type CatalogStaleServerValueDTO,
  type CatalogSetLabel,
  type CatalogSetLabelDetails,
  type CatalogSizeTakenDetails,
  type CatalogSpecCellDTO,
  type CatalogStaleModelCellDTO,
  type UserRef,
} from '@tmt/shared';
import { conflict, notFound, unprocessable } from '../../common/errors/app.exception.js';

/** Codes only the API uses; those the web acts on are `CATALOG_ERRORS` in @tmt/shared. */
export const CATALOG_NOT_FOUND = {
  model: 'CATALOG_MODEL_NOT_FOUND',
  class: 'CATALOG_CLASS_NOT_FOUND',
  size: 'CATALOG_SIZE_NOT_FOUND',
  set: 'CATALOG_SET_NOT_FOUND',
  function: 'CATALOG_FUNCTION_NOT_FOUND',
  import: 'CATALOG_IMPORT_NOT_FOUND',
} as const;
/** 422: a size id in the body that does not exist. */
export const BAD_CATALOG_SIZE = 'BAD_CATALOG_SIZE';
/** 422: a function id in the body or query that does not exist. */
export const BAD_CATALOG_FUNCTION = 'BAD_CATALOG_FUNCTION';

export const modelNotFound = () => notFound('Model', CATALOG_NOT_FOUND.model);
/** `details`: of a save of server values, all that is unknown. */
export const classNotFound = (details?: CatalogServerRefusedDetails) =>
  notFound('Class', CATALOG_NOT_FOUND.class, details);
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
export const inUse = (why: string, count: number, runs = 0) =>
  conflict(CATALOG_ERRORS.inUse, `${why}: retire it instead`, {
    count,
    ...(runs > 0 && { runs }),
  } satisfies CatalogInUseDetails);

/** `cells`: of a spec save, those that are not as the person saw them. */
export const recordChanged = (
  changedBy: UserRef | null,
  changedAt: Date,
  cells?: CatalogSpecCellDTO[],
) =>
  conflict(CATALOG_ERRORS.changed, 'Someone else changed this record first', {
    changedBy,
    changedAt: changedAt.toISOString(),
    ...(cells && { cells }),
  } satisfies CatalogChangedDetails);

/** A save of several models; who and when = those of the newest of the stale cells. */
export const modelCellsChanged = (modelCells: CatalogStaleModelCellDTO[]) => {
  const newest = modelCells.reduce((a, b) => (b.changedAt > a.changedAt ? b : a));
  return conflict(CATALOG_ERRORS.changed, 'Someone else changed this record first', {
    changedBy: newest.changedBy,
    changedAt: newest.changedAt,
    modelCells,
  } satisfies CatalogChangedDetails);
};

export const modelRetired = (code: string, details?: CatalogServerRefusedDetails) =>
  unprocessable(CATALOG_ERRORS.modelRetired, `Model ${code} is retired: restore it first`, details);

export const functionNotFound = () => notFound('Function', CATALOG_NOT_FOUND.function);

export const badFunction = () =>
  unprocessable(BAD_CATALOG_FUNCTION, 'A chosen function does not exist');

export const functionNameTaken = (details: CatalogFunctionNameTakenDetails) =>
  conflict(
    CATALOG_ERRORS.functionNameTaken,
    `The group ${details.groupName} has the function ${details.name} already`,
    details,
  );

export const functionRetired = (name: string) =>
  unprocessable(CATALOG_ERRORS.functionRetired, `Function ${name} is retired: restore it first`);

export const mergeSelf = () =>
  unprocessable(CATALOG_ERRORS.mergeSelf, 'A function cannot be merged into itself');

export const mergeChoices = (details: CatalogMergeChoicesDetails) =>
  unprocessable(
    CATALOG_ERRORS.mergeChoices,
    'Choose which value to keep where the two functions differ',
    details,
  );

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

const SET_LABEL_NAMES = { develop: 'Develop', final: 'Final' } satisfies Record<
  CatalogSetLabel,
  string
>;

export const setLabelDiffers = (details: CatalogSetLabelDetails) =>
  conflict(
    CATALOG_ERRORS.setLabel,
    `The label of these IDs stays ${SET_LABEL_NAMES[details.label]}: only Change to Final or Back to Develop changes it`,
    details,
  );

export const setNotDevelop = () =>
  unprocessable(CATALOG_ERRORS.notDevelop, 'These IDs are Final already');

export const setNotFinal = () =>
  unprocessable(CATALOG_ERRORS.notFinal, 'These IDs are Develop already');

export const setNotReviewed = () =>
  unprocessable(
    CATALOG_ERRORS.notReviewed,
    'The change points of these IDs were never reviewed: there is nothing to edit',
  );

export const classRetired = (code: string, details?: CatalogServerRefusedDetails) =>
  unprocessable(
    CATALOG_ERRORS.classRetired,
    `Class ${code} or its model is retired: restore it first`,
    details,
  );

export const nothingToCorrect = () =>
  unprocessable(CATALOG_ERRORS.nothingToCorrect, 'Neither an ID nor the start date changes');

export const proposalNotFound = () => notFound('Request', CATALOG_ERRORS.proposalNotFound);

export const proposalWaiting = (proposalId: number) =>
  conflict(CATALOG_ERRORS.proposalWaiting, 'A request for this class and these IDs waits already', {
    proposalId,
  } satisfies CatalogProposalWaitingDetails);

export const proposalShared = () =>
  conflict(
    CATALOG_ERRORS.proposalShared,
    'Somebody else read a unit with these IDs too, so only a lead or manager can end the request',
  );

export const setKnown = () =>
  unprocessable(CATALOG_ERRORS.setKnown, 'The class uses or used these four IDs already');

export const noSet = (code: string) =>
  unprocessable(CATALOG_ERRORS.noSet, `Class ${code} has no SW/EEPROM set to correct`);

export const correctionReasonRequired = () =>
  unprocessable(CATALOG_ERRORS.reasonRequired, 'A correction needs a reason');

export const importNotFound = () => notFound('Import', CATALOG_NOT_FOUND.import);

/** Without this check, an empty file would mark every model as missing. */
export const importEmpty = (sheet: string) =>
  unprocessable(CATALOG_ERRORS.importEmpty, `Sheet ${sheet} has no model that can be read`);

/** `changedBy` null: the file is another one than that of the preview. */
export const importChanged = (changedBy: UserRef | null, changedAt: Date) =>
  conflict(
    CATALOG_ERRORS.importChanged,
    'The file or the catalog changed since the preview: check the file again',
    { changedBy, changedAt: changedAt.toISOString() } satisfies CatalogChangedDetails,
  );

export const importDecisions = (details: CatalogImportDecisionsDetails) =>
  unprocessable(
    CATALOG_ERRORS.importDecisions,
    'An answer is missing or does not fit any more',
    details,
  );

export const versionNotFound = () => notFound('App version', CATALOG_ERRORS.versionNotFound);

/** A version id in a body that does not exist. */
export const badAppVersion = (details?: CatalogServerRefusedDetails) =>
  unprocessable(CATALOG_ERRORS.badAppVersion, 'The chosen app version does not exist', details);

/** `details`: the version that has the key of the name. */
export const versionTaken = (details: CatalogVersionTakenDetails) =>
  conflict(
    CATALOG_ERRORS.versionTaken,
    details.retired
      ? `Version ${details.name} exists already and is retired: restore it instead`
      : `Version ${details.name} exists already`,
    details,
  );

export const versionSupported = (name: string, models: AppVersionModelRefDTO[]) =>
  conflict(
    CATALOG_ERRORS.versionSupported,
    `Models are supported since version ${name}: its release date stays`,
    { models } satisfies CatalogVersionSupportedDetails,
  );

export const versionInUse = (name: string, details: AppVersionInUseDetails) =>
  conflict(
    CATALOG_ERRORS.inUse,
    `Version ${name} is used by ${details.models.length} model(s), the server features of ${details.serverModels.length} model(s) and ${details.releases} release(s): it cannot be deleted`,
    details,
  );

export const versionRetired = (name: string, details?: CatalogServerRefusedDetails) =>
  unprocessable(
    CATALOG_ERRORS.versionRetired,
    `Version ${name} is retired: restore it first`,
    details,
  );

export const versionReleased = (name: string) =>
  unprocessable(
    CATALOG_ERRORS.versionReleased,
    `Version ${name} is released: a model cannot be planned for it`,
  );

export const versionNotReleased = (name: string) =>
  unprocessable(
    CATALOG_ERRORS.versionNotReleased,
    `Version ${name} is not released: a model cannot be supported since it`,
  );

export const reasonRequired = () =>
  unprocessable(CATALOG_ERRORS.reasonRequired, 'This change of the app support needs a reason');

export const targetReasonRequired = () =>
  unprocessable(CATALOG_ERRORS.reasonRequired, 'A new planned release date needs a reason');

/** An app support save; who and when = those of the newest of the stale models. */
export const appSupportChanged = (appSupports: CatalogStaleAppSupportDTO[]) => {
  const newest = appSupports.reduce((a, b) => (b.changedAt > a.changedAt ? b : a));
  return conflict(CATALOG_ERRORS.changed, 'Someone else changed this record first', {
    changedBy: newest.changedBy,
    changedAt: newest.changedAt,
    appSupports,
  } satisfies CatalogChangedDetails);
};

export const serverFeatureNotFound = (details?: CatalogServerRefusedDetails) =>
  notFound('Server feature', CATALOG_ERRORS.serverFeatureNotFound, details);

export const serverFeatureTaken = (details: CatalogServerFeatureTakenDetails) =>
  conflict(
    CATALOG_ERRORS.serverFeatureTaken,
    details.retired
      ? `Server feature ${details.name} exists already and is retired: restore it instead`
      : `Server feature ${details.name} exists already`,
    details,
  );

export const serverFeatureRetired = (name: string, details?: CatalogServerRefusedDetails) =>
  unprocessable(
    CATALOG_ERRORS.serverFeatureRetired,
    `Server feature ${name} is retired: restore it first`,
    details,
  );

/** `what`: the classes with the market, e.g. "ACU25X in TW". */
export const serverMarketUnknown = (what: string, details: CatalogServerRefusedDetails) =>
  unprocessable(CATALOG_ERRORS.serverMarket, `Not a market of the model: ${what}`, details);

/** A save of server values; who and when = those of the newest of the stale values. */
export const serverValuesChanged = (serverValues: CatalogStaleServerValueDTO[]) => {
  const newest = serverValues.reduce((a, b) => (b.changedAt > a.changedAt ? b : a));
  return conflict(CATALOG_ERRORS.changed, 'Someone else changed this record first', {
    changedBy: newest.changedBy,
    changedAt: newest.changedAt,
    serverValues,
  } satisfies CatalogChangedDetails);
};
