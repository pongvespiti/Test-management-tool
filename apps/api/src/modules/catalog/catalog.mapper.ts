import type { CatalogClass, CatalogConfiguration } from '@tmt/database';
import {
  catalogIdsOf,
  catalogRefNo,
  type CatalogClassDTO,
  type CatalogClassRefDTO,
  type CatalogHistoryEntryDTO,
  type CatalogHistoryValues,
  type CatalogImportRefDTO,
  type CatalogModelDetailDTO,
  type CatalogModelDTO,
  type CatalogPeriodDTO,
  type CatalogPeriodSetDTO,
  type CatalogSetClassDTO,
  type CatalogSetDetailDTO,
  type CatalogSetDTO,
  type CatalogSizeDTO,
} from '@tmt/shared';
import { dateOnly, iso } from '../../common/users/user-refs.js';
import { toCatalogAppSupportDTO } from './app-version.mapper.js';
import { changePointCounts, toCatalogChangePointDTO } from './catalog-change-point.mapper.js';
import type { ChangePointRow } from './catalog-change-points.queries.js';
import type { HistoryRow } from './catalog-history.queries.js';
import type { ClassOfSetRow, ReviewedSetRow } from './catalog-sets.queries.js';
import type { ClassRow, ModelDetailRow, ModelRow, PeriodRow, SizeRow } from './catalog.queries.js';

export function toCatalogSetDTO(set: CatalogConfiguration): CatalogSetDTO {
  return { id: set.id, ...catalogIdsOf(set), label: set.label };
}

function toCatalogPeriodSetDTO(set: PeriodRow['configuration']): CatalogPeriodSetDTO {
  return {
    ...toCatalogSetDTO(set),
    finalisedAt: iso(set.finalisedAt),
    changePointCounts: changePointCounts(set.changePoints),
  };
}

function toCatalogSetClassDTO(c: ClassOfSetRow): CatalogSetClassDTO {
  return {
    id: c.id,
    code: c.code,
    size: c.size.size,
    modelId: c.modelId,
    modelCode: c.model.code,
    retired: c.retiredAt !== null || c.model.retiredAt !== null,
  };
}

/** `classes`: all that have or had the set; `points`: those that are not withdrawn, in order. */
export function toCatalogSetDetailDTO(
  set: ReviewedSetRow,
  classes: readonly ClassOfSetRow[],
  points: readonly ChangePointRow[],
): CatalogSetDetailDTO {
  const usesItNow = (c: ClassOfSetRow) => c.periods.some((p) => p.validTo === null);
  return {
    ...toCatalogSetDTO(set),
    currentClasses: classes.filter(usesItNow).map(toCatalogSetClassDTO),
    pastClasses: classes.filter((c) => !usesItNow(c)).map(toCatalogSetClassDTO),
    finalisedAt: iso(set.finalisedAt),
    finalisedBy: set.finalisedBy,
    changePoints: points.map(toCatalogChangePointDTO),
    updatedAt: set.updatedAt.toISOString(),
  };
}

/** Only what the web shows of an import that a row names. */
const toImportRef = (i: CatalogImportRefDTO | null): CatalogImportRefDTO | null =>
  i && { id: i.id, fileName: i.fileName };

export function toCatalogPeriodDTO(p: PeriodRow): CatalogPeriodDTO {
  return {
    id: p.id,
    set: toCatalogPeriodSetDTO(p.configuration),
    validFrom: dateOnly(p.validFrom),
    validTo: dateOnly(p.validTo),
    source: p.source,
    import: toImportRef(p.import),
    recordedBy: p.createdBy,
    recordedAt: p.createdAt.toISOString(),
  };
}

type ClassWithSets = CatalogClass & {
  size: { size: number };
  periods: readonly { validTo: Date | null; configuration: CatalogConfiguration }[];
};

function toClassRef(c: ClassWithSets): CatalogClassRefDTO {
  const current = c.periods.find((p) => p.validTo === null);
  return {
    id: c.id,
    sizeId: c.sizeId,
    size: c.size.size,
    code: c.code,
    marketStatus: c.marketStatus,
    retiredAt: iso(c.retiredAt),
    isReference: c.isReference,
    currentSet: current ? toCatalogSetDTO(current.configuration) : null,
  };
}

function modelFields(m: Omit<ModelRow, 'classes'>): Omit<CatalogModelDTO, 'classes'> {
  return {
    id: m.id,
    refNo: catalogRefNo(m.refNo),
    code: m.code,
    markets: m.markets,
    marketStatus: m.marketStatus,
    gen: m.gen,
    remark: m.remark,
    fitment: m.fitment,
    remoteCode: m.remoteCode,
    manualUrl: m.manualUrl,
    workbookSwId: m.workbookSwId,
    workbookEepromId: m.workbookEepromId,
    missingSince: m.missingSinceImport && {
      id: m.missingSinceImport.id,
      fileName: m.missingSinceImport.fileName,
      importedAt: m.missingSinceImport.createdAt.toISOString(),
    },
    retiredAt: iso(m.retiredAt),
    updatedAt: m.updatedAt.toISOString(),
    appSupport: toCatalogAppSupportDTO(m.appSupport),
  };
}

export function toCatalogModelDTO(m: ModelRow): CatalogModelDTO {
  return { ...modelFields(m), classes: m.classes.map(toClassRef) };
}

export function toCatalogClassDTO(c: ClassRow): CatalogClassDTO {
  return {
    ...toClassRef(c),
    modelId: c.modelId,
    periods: c.periods.map(toCatalogPeriodDTO),
    createdAt: c.createdAt.toISOString(),
    updatedBy: c.updatedBy,
    updatedAt: c.updatedAt.toISOString(),
  };
}

export function toCatalogModelDetailDTO(m: ModelDetailRow): CatalogModelDetailDTO {
  return {
    ...modelFields(m),
    classes: m.classes.map(toCatalogClassDTO),
    createdBy: m.createdBy,
    createdAt: m.createdAt.toISOString(),
    updatedBy: m.updatedBy,
  };
}

export function toCatalogSizeDTO(s: SizeRow): CatalogSizeDTO {
  return { id: s.id, size: s.size, retiredAt: iso(s.retiredAt), modelCount: s._count.classes };
}

/** `size`: of the class or size the row is about (see `loadHistorySizes`). */
export function toCatalogHistoryEntryDTO(
  r: HistoryRow,
  size: number | null,
): CatalogHistoryEntryDTO {
  return {
    id: r.id,
    operationId: r.operationId,
    modelId: r.modelId,
    modelCode: r.modelCode,
    classId: r.classId,
    entityType: r.entityType,
    entityId: r.entityId,
    size,
    action: r.action,
    before: r.before as CatalogHistoryValues | null,
    after: r.after as CatalogHistoryValues | null,
    reason: r.reason,
    source: r.source,
    import: r.import,
    user: r.user,
    at: r.at.toISOString(),
  };
}
