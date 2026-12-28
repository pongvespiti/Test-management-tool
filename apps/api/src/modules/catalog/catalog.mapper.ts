import type { CatalogClass, CatalogConfiguration } from '@tmt/database';
import {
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
  type CatalogSetDetailDTO,
  type CatalogSizeDTO,
} from '@tmt/shared';
import { dateOnly, iso } from '../../common/users/user-refs.js';
import { toCatalogAppSupportDTO } from './app-version.mapper.js';
import { changePointCounts, toCatalogChangePointDTO } from './catalog-change-point.mapper.js';
import type { ChangePointRow } from './catalog-change-points.queries.js';
import type { TestsOfSet } from './catalog-earlier-tests.js';
import {
  toCatalogEarlierTestDTO,
  toCatalogProposalRefDTO,
  toCatalogRunRefDTO,
} from './catalog-evidence.mapper.js';
import type { HistoryRow } from './catalog-history.queries.js';
import { toCatalogProposalDTO } from './catalog-proposal.mapper.js';
import type { CatalogReader } from './catalog-reader.service.js';
import { linkedSetsOf, type RunRefRow } from './catalog-run-links.js';
import {
  toCatalogSetClassDTO,
  toCatalogSetDTO,
  toCatalogUsedSetDTO,
} from './catalog-set.mapper.js';
import type { ClassOfSetRow, ReviewedSetRow } from './catalog-sets.queries.js';
import { classUses } from './catalog-usage.js';
import type { ClassRow, ModelDetailRow, ModelRow, PeriodRow, SizeRow } from './catalog.queries.js';

function toCatalogPeriodSetDTO(
  set: PeriodRow['configuration'],
  timeZone: string,
): CatalogPeriodSetDTO {
  return {
    ...toCatalogUsedSetDTO(set, timeZone),
    finalisedAt: iso(set.finalisedAt),
    changePointCounts: changePointCounts(set.changePoints),
  };
}

interface SetUses {
  /** All that have or had the set. */
  classes: readonly ClassOfSetRow[];
  /** Those that are not withdrawn, in order. */
  points: readonly ChangePointRow[];
  runs: readonly RunRefRow[];
}

export function toCatalogSetDetailDTO(
  set: ReviewedSetRow,
  { classes, points, runs }: SetUses,
  reader: CatalogReader,
): CatalogSetDetailDTO {
  const usesItNow = (c: ClassOfSetRow) => c.periods.some((p) => p.validTo === null);
  return {
    ...toCatalogSetDTO(set),
    currentClasses: classes.filter(usesItNow).map(toCatalogSetClassDTO),
    pastClasses: classes.filter((c) => !usesItNow(c)).map(toCatalogSetClassDTO),
    runs: runs.map((r) => toCatalogRunRefDTO(r, reader)),
    finalisedAt: iso(set.finalisedAt),
    finalisedBy: set.finalisedBy,
    changePoints: points.map(toCatalogChangePointDTO),
    updatedAt: set.updatedAt.toISOString(),
  };
}

/** Only what the web shows of an import that a row names. */
const toImportRef = (i: CatalogImportRefDTO | null): CatalogImportRefDTO | null =>
  i && { id: i.id, fileName: i.fileName };

export function toCatalogPeriodDTO(
  p: PeriodRow,
  reader: CatalogReader,
  testsOf: TestsOfSet,
): CatalogPeriodDTO {
  return {
    id: p.id,
    set: toCatalogPeriodSetDTO(p.configuration, reader.timeZone),
    validFrom: dateOnly(p.validFrom),
    validTo: dateOnly(p.validTo),
    source: p.source,
    import: toImportRef(p.import),
    proposal: p.proposal && toCatalogProposalRefDTO(p.proposal, reader),
    recordedBy: p.createdBy,
    recordedAt: p.createdAt.toISOString(),
    tests: testsOf(p.configurationId).map((test) => toCatalogEarlierTestDTO(test, reader)),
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

function modelFields(m: Omit<ModelRow, 'classes'>): Omit<CatalogModelDTO, 'classes' | 'waiting'> {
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

const total = <T>(rows: readonly T[], of: (row: T) => number): number =>
  rows.reduce((sum, row) => sum + of(row), 0);

export function toCatalogModelDTO(m: ModelRow): CatalogModelDTO {
  return {
    ...modelFields(m),
    classes: m.classes.map(toClassRef),
    waiting: total(m.classes, (c) => c._count.proposals),
  };
}

export function toCatalogClassDTO(
  c: ClassRow,
  reader: CatalogReader,
  testsOf: TestsOfSet,
): CatalogClassDTO {
  return {
    ...toClassRef(c),
    modelId: c.modelId,
    periods: c.periods.map((p) => toCatalogPeriodDTO(p, reader, testsOf)),
    linkedSets: linkedSetsOf(c).map((set) => toCatalogUsedSetDTO(set, reader.timeZone)),
    waiting: c.proposals.map((p) => toCatalogProposalDTO(p, reader)),
    canDelete: classUses(c) === 0,
    createdAt: c.createdAt.toISOString(),
    updatedBy: c.updatedBy,
    updatedAt: c.updatedAt.toISOString(),
  };
}

export function toCatalogModelDetailDTO(
  m: ModelDetailRow,
  reader: CatalogReader,
  testsOf: (classId: number) => TestsOfSet,
): CatalogModelDetailDTO {
  return {
    ...modelFields(m),
    classes: m.classes.map((c) => toCatalogClassDTO(c, reader, testsOf(c.id))),
    waiting: total(m.classes, (c) => c.proposals.length),
    runCount: total(m.classes, (c) => c._count.runs),
    createdBy: m.createdBy,
    createdAt: m.createdAt.toISOString(),
    updatedBy: m.updatedBy,
  };
}

export function toCatalogSizeDTO(s: SizeRow): CatalogSizeDTO {
  return { id: s.id, size: s.size, retiredAt: iso(s.retiredAt), modelCount: s._count.classes };
}

/** Only the sender sends and withdraws a request. */
const isBySender = ({ entityType, action }: HistoryRow): boolean =>
  entityType === 'proposal' && (action === 'proposed' || action === 'withdrawn');

/** `size`: of the class or size the row is about (see `loadHistorySizes`). */
export function toCatalogHistoryEntryDTO(
  r: HistoryRow,
  size: number | null,
  reader: CatalogReader,
): CatalogHistoryEntryDTO {
  const proposal = r.proposal && toCatalogProposalRefDTO(r.proposal, reader);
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
    proposal,
    user: proposal?.senderHidden && isBySender(r) ? null : r.user,
    at: r.at.toISOString(),
  };
}
