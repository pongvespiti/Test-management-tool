import type { CatalogClass, CatalogModel, CatalogSize } from '@tmt/database';
import {
  catalogValueChanges,
  type CatalogAction,
  type CatalogEntityType,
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

/** One history row; what it holds per action is described at `CatalogHistoryEntryDTO`. */
export interface CatalogChangeRow extends CatalogSubject {
  action: CatalogAction;
  before: CatalogHistoryValues | null;
  after: CatalogHistoryValues | null;
  /** Why; only a correction has one. */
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

export function modelValues(
  m: Pick<CatalogModel, 'code' | 'markets' | 'marketStatus' | 'gen' | 'remark'>,
): CatalogHistoryValues {
  return {
    code: m.code,
    markets: m.markets,
    marketStatus: m.marketStatus,
    gen: m.gen,
    remark: m.remark,
  };
}

export function classValues(
  c: Pick<CatalogClass, 'code' | 'marketStatus'> & { size: { size: number } },
): CatalogHistoryValues {
  return { code: c.code, size: c.size.size, marketStatus: c.marketStatus };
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
