import type { Prisma } from '@tmt/database';
import {
  catalogRefNo,
  latestCalendarDate,
  type CatalogImportState,
  type CatalogImportStoredClass,
  type CatalogImportStoredModel,
  type CatalogRevision,
  type CatalogLastFileFields,
} from '@tmt/shared';
import type { Db } from '../../prisma/prisma.service.js';
import { toCatalogFunctionRefDTO } from './catalog-function.mapper.js';
import { storedPeriods } from './catalog-periods.js';
import { importNotFound } from './catalog.errors.js';
import { toCatalogSetDTO } from './catalog-set.mapper.js';

const USER = { select: { id: true, username: true, displayName: true } } as const;

const STATE_INCLUDE = {
  classes: {
    include: { size: { select: { size: true } }, periods: { include: { createdBy: USER } } },
  },
  specs: {
    select: {
      functionId: true,
      controlPath: true,
      value: true,
      workbookValue: true,
      source: true,
    },
  },
} satisfies Prisma.CatalogModelInclude;

type StateModel = Prisma.CatalogModelGetPayload<{ include: typeof STATE_INCLUDE }>;

/** The whole catalog as the comparison of an import takes it; read it in one transaction. */
export async function loadCatalogImportState(db: Db): Promise<CatalogImportState> {
  const sizes = await db.catalogSize.findMany({ select: { size: true, retiredAt: true } });
  const functions = await db.catalogFunction.findMany({ orderBy: { id: 'asc' } });
  const headers = await db.catalogFunctionHeader.findMany();
  const sets = await db.catalogConfiguration.findMany();
  const models = await db.catalogModel.findMany({
    include: STATE_INCLUDE,
    orderBy: { refNo: 'asc' },
  });
  return {
    latestDate: latestCalendarDate(new Date()),
    sizes: sizes.map((s) => ({ size: s.size, retired: s.retiredAt !== null })),
    functions: functions.map((f) => ({
      ...toCatalogFunctionRefDTO(f),
      retired: f.retiredAt !== null,
    })),
    headers,
    sets: sets.map((s) => ({ ...toCatalogSetDTO(s), correctedAway: s.correctedToId !== null })),
    models: models.map(toStoredModel),
  };
}

function toStoredModel(m: StateModel): CatalogImportStoredModel {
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
    retired: m.retiredAt !== null,
    missing: m.missingSinceImportId !== null,
    workbookIds: { swIndoor: m.workbookSwId, eepromIndoor: m.workbookEepromId },
    workbookFields: m.workbookFields as CatalogLastFileFields | null,
    classes: m.classes.map(toStoredClass),
    specs: m.specs,
  };
}

function toStoredClass(c: StateModel['classes'][number]): CatalogImportStoredClass {
  const spans = storedPeriods(c);
  return {
    id: c.id,
    size: c.size.size,
    code: c.code,
    isReference: c.isReference,
    retired: c.retiredAt !== null,
    periods: c.periods.map((p, i) => ({
      ...spans[i]!,
      source: p.source,
      recordedBy: p.createdBy,
      recordedAt: p.createdAt.toISOString(),
    })),
  };
}

/**
 * The history an import can be out of date by. It never touches the app versions, the app support
 * or the server features of a model, so a change of those leaves an open preview as it is.
 */
const IMPORT_RELEVANT = {
  entityType: {
    notIn: ['app_version', 'app_support', 'server_feature', 'server_value', 'proposal'],
  },
} satisfies Prisma.CatalogChangeWhereInput;

/** What the fingerprint of a preview says about the catalog. */
export async function loadCatalogRevision(db: Db): Promise<CatalogRevision> {
  const { _max, _count } = await db.catalogChange.aggregate({
    where: IMPORT_RELEVANT,
    _max: { id: true },
    _count: true,
  });
  const { _max: imports } = await db.catalogImport.aggregate({ _max: { id: true } });
  return { lastChangeId: _max.id, changeCount: _count, lastImportId: imports.id };
}

/** Who changed the catalog last and when, also by an import without history. */
export async function loadLastCatalogChange(db: Db) {
  const change = await db.catalogChange.findFirst({
    where: IMPORT_RELEVANT,
    select: { at: true, user: USER },
    orderBy: [{ at: 'desc' }, { id: 'desc' }],
  });
  const last = await db.catalogImport.findFirst({
    select: { createdAt: true, createdBy: USER },
    orderBy: { id: 'desc' },
  });
  if (last && (!change || last.createdAt > change.at)) {
    return { user: last.createdBy, at: last.createdAt };
  }
  return change;
}

const IMPORT_SELECT = {
  id: true,
  fileName: true,
  sheet: true,
  stats: true,
  createdBy: USER,
  createdAt: true,
} satisfies Prisma.CatalogImportSelect;

const IMPORT_DETAIL_SELECT = {
  ...IMPORT_SELECT,
  decisions: true,
  diff: true,
} satisfies Prisma.CatalogImportSelect;

export type ImportRow = Prisma.CatalogImportGetPayload<{ select: typeof IMPORT_SELECT }>;
export type ImportDetailRow = Prisma.CatalogImportGetPayload<{
  select: typeof IMPORT_DETAIL_SELECT;
}>;

/** Newest first, without what each one changed. */
export function loadImports(db: Db): Promise<ImportRow[]> {
  return db.catalogImport.findMany({ select: IMPORT_SELECT, orderBy: { id: 'desc' } });
}

export async function loadImport(db: Db, id: number): Promise<ImportDetailRow> {
  const row = await db.catalogImport.findUnique({ where: { id }, select: IMPORT_DETAIL_SELECT });
  if (!row) throw importNotFound();
  return row;
}
