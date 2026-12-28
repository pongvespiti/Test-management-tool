import type { CatalogClass, CatalogFunction, CatalogModel, CatalogSize } from '@tmt/database';
import {
  catalogValueChanges,
  type CatalogAction,
  type CatalogEntityType,
  type CatalogHistoryCell,
  type CatalogHistoryValues,
} from '@tmt/shared';

/** The record a history row is about. */
export interface CatalogSubject {
  entityType: CatalogEntityType;
  entityId: number;
  modelId: number | null;
  modelCode: string | null;
  classId: number | null;
}

/** Where a change comes from: typed in TMT, an Excel import, or a request to change model data. */
export type CatalogOrigin =
  | { source: 'manual'; importId: null; proposalId: null }
  | { source: 'workbook'; importId: number; proposalId: null }
  | { source: 'proposal'; importId: null; proposalId: number };

export const TYPED: CatalogOrigin = { source: 'manual', importId: null, proposalId: null };
export const fromImport = (importId: number): CatalogOrigin => ({
  source: 'workbook',
  importId,
  proposalId: null,
});
export const fromProposal = (proposalId: number): CatalogOrigin => ({
  source: 'proposal',
  importId: null,
  proposalId,
});

/** One history row; what it holds per action is described at `CatalogHistoryEntryDTO`. */
export interface CatalogChangeRow extends CatalogSubject {
  action: CatalogAction;
  before: CatalogHistoryValues | null;
  after: CatalogHistoryValues | null;
  /** Why; a correction has one, and a spec save of several models may. */
  reason?: string;
}

export function modelSubject({ id, code }: Pick<CatalogModel, 'id' | 'code'>): CatalogSubject {
  return { entityType: 'model', entityId: id, modelId: id, modelCode: code, classId: null };
}

export function classSubject(
  { id, modelId }: Pick<CatalogClass, 'id' | 'modelId'>,
  modelCode: string,
): CatalogSubject {
  return { entityType: 'class', entityId: id, modelId, modelCode, classId: id };
}

/** A request to change the IDs of a class; it stands in the history of the model and the class. */
export function proposalSubject(
  proposalId: number,
  { id, modelId, model }: Pick<CatalogClass, 'id' | 'modelId'> & { model: { code: string } },
): CatalogSubject {
  return {
    entityType: 'proposal',
    entityId: proposalId,
    modelId,
    modelCode: model.code,
    classId: id,
  };
}

export function sizeSubject({ id }: Pick<CatalogSize, 'id'>): CatalogSubject {
  return { entityType: 'size', entityId: id, modelId: null, modelCode: null, classId: null };
}

export function functionSubject({ id }: Pick<CatalogFunction, 'id'>): CatalogSubject {
  return { entityType: 'function', entityId: id, modelId: null, modelCode: null, classId: null };
}

/** A row of an app version; its values name the version themselves (`versionName`). */
export function versionSubject({ id }: { id: number }): CatalogSubject {
  return { entityType: 'app_version', entityId: id, modelId: null, modelCode: null, classId: null };
}

/** The app support of a model: the record is named by the model, also after it was cleared. */
export function appSupportSubject({ id, code }: Pick<CatalogModel, 'id' | 'code'>): CatalogSubject {
  return { entityType: 'app_support', entityId: id, modelId: id, modelCode: code, classId: null };
}

/** A row of a server feature; its values name the feature themselves (`featureName`). */
export function serverFeatureSubject({ id }: { id: number }): CatalogSubject {
  return {
    entityType: 'server_feature',
    entityId: id,
    modelId: null,
    modelCode: null,
    classId: null,
  };
}

/** One value of a server feature: the record is named by the feature, also after it was cleared. */
export function serverValueSubject(
  featureId: number,
  { id, modelId, model }: Pick<CatalogClass, 'id' | 'modelId'> & { model: { code: string } },
): CatalogSubject {
  return {
    entityType: 'server_value',
    entityId: featureId,
    modelId,
    modelCode: model.code,
    classId: id,
  };
}

export function functionValues({
  name,
  nameTh,
  groupName,
}: Pick<CatalogFunction, 'name' | 'nameTh' | 'groupName'>): CatalogHistoryValues {
  return { name, nameTh, groupName };
}

/**
 * `recorded` and `corrected`: a set that was corrected away is used again, because a class records it
 * or a correction gives it to one, and its old label or review goes.
 */
export type ReviewAction = Extract<
  CatalogAction,
  'recorded' | 'corrected' | 'finalised' | 'points_changed' | 'reopened'
>;

interface ReviewedClass extends Pick<CatalogClass, 'id' | 'modelId'> {
  model: Pick<CatalogModel, 'code'>;
}

/**
 * A change of the label or the change points of a set: one row for each class that has or had it,
 * so the history of a class shows it; without a class one row for the set alone. For `recorded` and
 * `corrected` only the classes that get the set now: before that no class had it.
 */
export function reviewRows(
  setId: number,
  classes: readonly ReviewedClass[],
  change: Pick<CatalogChangeRow, 'before' | 'after' | 'reason'> & { action: ReviewAction },
): [CatalogChangeRow, ...CatalogChangeRow[]] {
  const row = (cls: ReviewedClass | null): CatalogChangeRow => ({
    entityType: 'configuration',
    entityId: setId,
    modelId: cls?.modelId ?? null,
    modelCode: cls?.model.code ?? null,
    classId: cls?.id ?? null,
    ...change,
  });
  const [first, ...others] = classes;
  return first ? [row(first), ...others.map(row)] : [row(null)];
}

/** The classes of a change as its line in the activity log names them. */
export function namedClasses(codes: readonly string[]): string {
  const [first] = codes;
  if (first === undefined) return 'no class';
  return codes.length === 1 ? `class ${first}` : `${codes.length} classes`;
}

/** One row for a save of the spec of a model; `before` and `after` hold the cells in one order. */
export function specRow(
  { id, code }: Pick<CatalogModel, 'id' | 'code'>,
  before: CatalogHistoryCell[],
  after: CatalogHistoryCell[],
): CatalogChangeRow {
  return {
    entityType: 'spec',
    entityId: id,
    modelId: id,
    modelCode: code,
    classId: null,
    action: 'updated',
    before: { cells: before },
    after: { cells: after },
  };
}

/** Kept with the target; `before` is the removed duplicate. */
export function mergedRow(
  target: Pick<CatalogFunction, 'id' | 'name' | 'groupName'>,
  duplicate: Pick<CatalogFunction, 'name' | 'groupName'>,
): CatalogChangeRow {
  const named = ({ name, groupName }: typeof duplicate) => ({ name, groupName });
  return {
    ...functionSubject(target),
    action: 'merged',
    before: named(duplicate),
    after: named(target),
  };
}

export function modelValues(
  m: Pick<
    CatalogModel,
    'code' | 'markets' | 'marketStatus' | 'gen' | 'remark' | 'fitment' | 'remoteCode' | 'manualUrl'
  >,
): CatalogHistoryValues {
  return {
    code: m.code,
    markets: m.markets,
    marketStatus: m.marketStatus,
    gen: m.gen,
    remark: m.remark,
    fitment: m.fitment,
    remoteCode: m.remoteCode,
    manualUrl: m.manualUrl,
  };
}

export function classValues(
  c: Pick<CatalogClass, 'code' | 'marketStatus' | 'isReference'> & { size: { size: number } },
): CatalogHistoryValues {
  return {
    code: c.code,
    size: c.size.size,
    marketStatus: c.marketStatus,
    // Told only of the one class that is.
    ...(c.isReference && { isReference: true }),
  };
}

export function createdRow(
  subject: CatalogSubject,
  values: CatalogHistoryValues,
): CatalogChangeRow {
  return { ...subject, action: 'created', before: null, after: values };
}

export function deletedRow(
  subject: CatalogSubject,
  values: CatalogHistoryValues,
): CatalogChangeRow {
  return { ...subject, action: 'deleted', before: values, after: null };
}

/** One row per value that `next` changes; a value that is not in `next` stays. */
export function updatedRows(
  subject: CatalogSubject,
  current: CatalogHistoryValues,
  next: CatalogHistoryValues,
): CatalogChangeRow[] {
  return catalogValueChanges(current, next).map((change) => ({
    ...subject,
    action: 'updated',
    ...change,
  }));
}

export function retiredRow(subject: CatalogSubject, retired: boolean): CatalogChangeRow {
  return {
    ...subject,
    action: retired ? 'retired' : 'restored',
    before: { retired: !retired },
    after: { retired },
  };
}
