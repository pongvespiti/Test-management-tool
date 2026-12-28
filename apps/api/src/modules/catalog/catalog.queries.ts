import { Prisma } from '@tmt/database';
import type { Db, Tx } from '../../prisma/prisma.service.js';
import { APP_SUPPORT_INCLUDE } from './app-version.queries.js';
import { EVIDENCE_INCLUDE } from './catalog-evidence.queries.js';
import { PROPOSAL_INCLUDE } from './catalog-proposal.queries.js';
import { classNotFound, modelNotFound, sizeNotFound } from './catalog.errors.js';

/** Sizes everywhere in the order of the list. */
export const SIZE_ORDER = [
  { sortOrder: 'asc' },
  { size: 'asc' },
] satisfies Prisma.CatalogSizeOrderByWithRelationInput[];

const USER = { select: { id: true, username: true, displayName: true } } as const;

const CLASS_ORDER = SIZE_ORDER.map((size) => ({ size }));

/** The import a row names: a period, or a model that is missing since. */
export const IMPORT_REF = { select: { id: true, fileName: true, createdAt: true } } as const;

export const MODEL_ROW_INCLUDE = {
  missingSinceImport: IMPORT_REF,
  appSupport: { include: APP_SUPPORT_INCLUDE },
  classes: {
    include: {
      size: { select: { size: true } },
      periods: { where: { validTo: null }, include: { configuration: true } },
      _count: { select: { proposals: { where: { status: 'waiting' } } } },
    },
    orderBy: CLASS_ORDER,
  },
} satisfies Prisma.CatalogModelInclude;

/** A set with what it takes to count its change points. */
const SET_WITH_DECISIONS = {
  include: { changePoints: { where: { withdrawnAt: null }, select: { decision: true } } },
} as const;

const CLASS_INCLUDE = {
  size: { select: { size: true } },
  updatedBy: USER,
  periods: {
    include: {
      configuration: SET_WITH_DECISIONS,
      createdBy: USER,
      import: IMPORT_REF,
      proposal: { include: EVIDENCE_INCLUDE },
    },
    // Newest first; an unknown start is before every date.
    orderBy: { validFrom: { sort: 'desc', nulls: 'last' } },
  },
  proposals: {
    where: { status: 'waiting' },
    include: PROPOSAL_INCLUDE,
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
  },
  // One run for each set that runs of the class are linked to.
  runs: {
    where: { configurationId: { not: null } },
    distinct: ['configurationId'],
    select: { configurationId: true, configuration: true },
    orderBy: { configurationId: 'desc' },
  },
  // Requests of any status and runs of any plan: the class cannot be deleted.
  _count: { select: { proposals: true, runs: true } },
} satisfies Prisma.CatalogClassInclude;

const MODEL_DETAIL_INCLUDE = {
  missingSinceImport: IMPORT_REF,
  appSupport: { include: APP_SUPPORT_INCLUDE },
  createdBy: USER,
  updatedBy: USER,
  classes: { include: CLASS_INCLUDE, orderBy: CLASS_ORDER },
} satisfies Prisma.CatalogModelInclude;

const CLASS_OF_MODEL_INCLUDE = {
  ...CLASS_INCLUDE,
  model: { select: { code: true, retiredAt: true } },
} satisfies Prisma.CatalogClassInclude;

export const SIZE_INCLUDE = {
  // A model has a size at most once, so its classes are the models that use it.
  _count: { select: { classes: true } },
} satisfies Prisma.CatalogSizeInclude;

export type ModelRow = Prisma.CatalogModelGetPayload<{ include: typeof MODEL_ROW_INCLUDE }>;
export type ModelDetailRow = Prisma.CatalogModelGetPayload<{
  include: typeof MODEL_DETAIL_INCLUDE;
}>;
export type PeriodRow = ClassRow['periods'][number];
export type ClassRow = Prisma.CatalogClassGetPayload<{ include: typeof CLASS_INCLUDE }>;
/** A class with the code of its model and whether that is retired. */
export type ClassOfModelRow = Prisma.CatalogClassGetPayload<{
  include: typeof CLASS_OF_MODEL_INCLUDE;
}>;
export type SizeRow = Prisma.CatalogSizeGetPayload<{ include: typeof SIZE_INCLUDE }>;

export async function loadModel(db: Db, id: number): Promise<ModelDetailRow> {
  const model = await db.catalogModel.findUnique({
    where: { id },
    include: MODEL_DETAIL_INCLUDE,
  });
  if (!model) throw modelNotFound();
  return model;
}

export async function loadClass(db: Db, id: number): Promise<ClassOfModelRow> {
  const cls = await db.catalogClass.findUnique({
    where: { id },
    include: CLASS_OF_MODEL_INCLUDE,
  });
  if (!cls) throw classNotFound();
  return cls;
}

export async function loadSize(db: Db, id: number): Promise<SizeRow> {
  const size = await db.catalogSize.findUnique({ where: { id }, include: SIZE_INCLUDE });
  if (!size) throw sizeNotFound();
  return size;
}

/*
 * Locks. Every change takes them in this order: codes, sets, functions, server features, app
 * versions, then models, classes, sizes; several rows of a table in the order of their ids. The row
 * of a model also protects its classes, its spec values, its app support and its server values, so a
 * rename, a delete, a new set and a save of any of those never cross.
 */

/**
 * For changes that give out codes. A code can collide with a class of any other model, so these
 * changes run one after the other and the check of `catalog-codes.ts` stays true until the end.
 */
export async function lockCodes(tx: Tx): Promise<void> {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('catalog_codes'))`;
}

/** Locks a model with its classes and reads them. */
export async function lockModel(tx: Tx, id: number): Promise<ModelDetailRow> {
  await tx.$queryRaw`SELECT id FROM catalog_models WHERE id = ${id} FOR UPDATE`;
  return loadModel(tx, id);
}

/** Locks several models in the order of their ids; one that is gone is left out. */
export async function lockModels(tx: Tx, ids: readonly number[]): Promise<void> {
  await tx.$queryRaw`
    SELECT id FROM catalog_models WHERE id IN (${Prisma.join([...ids])}) ORDER BY id FOR UPDATE`;
}

/** Locks the model of a class and reads the class, which may be gone by then. */
export async function lockClass(tx: Tx, id: number): Promise<ClassOfModelRow> {
  const { modelId } = await loadClass(tx, id);
  await tx.$queryRaw`SELECT id FROM catalog_models WHERE id = ${modelId} FOR UPDATE`;
  return loadClass(tx, id);
}

/**
 * For every change of SW/EEPROM sets, so finding or creating a set and "nothing uses it any more"
 * stay true until the end.
 */
export async function lockSets(tx: Tx): Promise<void> {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('catalog_sets'))`;
}

/**
 * For every change of unit functions and of spec values, so a function cannot be retired, merged or
 * deleted while its spec or a change point that names it is saved, and names and order stay unique.
 */
export async function lockFunctions(tx: Tx): Promise<void> {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('catalog_functions'))`;
}

/**
 * For every write of a server feature and of its values, so a feature cannot be retired or deleted
 * while somebody saves a value for it, and names and order stay unique.
 */
export async function lockServerFeatures(tx: Tx): Promise<void> {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('catalog_server_features'))`;
}

/**
 * For every write of an app version, of an app support, of a server value and of a release that names a
 * version, so a
 * version cannot be retired, deleted or un-released while somebody picks it.
 */
export async function lockAppVersions(tx: Tx): Promise<void> {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('catalog_app_versions'))`;
}

/** Locks classes with their models, both by id; one that is gone is left out. */
export async function lockClassRows(tx: Tx, ids: readonly number[]): Promise<void> {
  const list = Prisma.join([...ids]);
  await tx.$queryRaw`
    SELECT id FROM catalog_models
    WHERE id IN (SELECT model_id FROM catalog_classes WHERE id IN (${list}))
    ORDER BY id FOR UPDATE`;
  await tx.$queryRaw`
    SELECT id FROM catalog_classes WHERE id IN (${list}) ORDER BY id FOR UPDATE`;
}

/** Locks classes with their models and reads them by id. */
export async function lockClasses(tx: Tx, ids: readonly number[]): Promise<ClassOfModelRow[]> {
  await lockClassRows(tx, ids);
  return tx.catalogClass.findMany({
    where: { id: { in: [...ids] } },
    include: CLASS_OF_MODEL_INCLUDE,
    orderBy: { id: 'asc' },
  });
}

/** Locks a size: no class can be made of it meanwhile. */
export async function lockSize(tx: Tx, id: number): Promise<SizeRow> {
  await tx.$queryRaw`SELECT id FROM catalog_sizes WHERE id = ${id} FOR UPDATE`;
  return loadSize(tx, id);
}

/**
 * For the Excel import, which reads and writes everything: waits for the changes that are under
 * way and keeps every new one out until the end. Reading stays possible.
 */
export async function lockCatalog(tx: Tx): Promise<void> {
  await lockCodes(tx);
  await lockSets(tx);
  await lockFunctions(tx);
  await tx.$executeRaw`SELECT id FROM catalog_models ORDER BY id FOR UPDATE`;
  // The whole table: a size is added without any other lock.
  await tx.$executeRaw`LOCK TABLE catalog_sizes IN EXCLUSIVE MODE`;
}
