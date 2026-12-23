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

/** Where a change comes from: typed in TMT, or an Excel import. */
export type CatalogOrigin =
  { source: 'manual'; importId: null } | { source: 'workbook'; importId: number };

export const TYPED: CatalogOrigin = { source: 'manual', importId: null };
export const fromImport = (importId: number): CatalogOrigin => ({ source: 'workbook', importId });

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

export function sizeSubject({ id }: Pick<CatalogSize, 'id'>): CatalogSubject {
  return { entityType: 'size', entityId: id, modelId: null, modelCode: null, classId: null };
}

export function functionSubject({ id }: Pick<CatalogFunction, 'id'>): CatalogSubject {
  return { entityType: 'function', entityId: id, modelId: null, modelCode: null, classId: null };
}

export function functionValues({
  name,
  nameTh,
  groupName,
}: Pick<CatalogFunction, 'name' | 'nameTh' | 'groupName'>): CatalogHistoryValues {
  return { name, nameTh, groupName };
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
