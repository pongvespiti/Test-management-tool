import type { CatalogConfiguration, Prisma } from '@tmt/database';
import { CATALOG_SET_LABEL_CLASSES, type CatalogIds } from '@tmt/shared';
import type { Db, Tx } from '../../prisma/prisma.service.js';
import { setNotFound } from './catalog.errors.js';
import { lockClasses } from './catalog.queries.js';

export async function loadSet(db: Db, id: number): Promise<CatalogConfiguration> {
  const set = await db.catalogConfiguration.findUnique({ where: { id } });
  if (!set) throw setNotFound();
  return set;
}

const USER = { select: { id: true, username: true, displayName: true } } as const;

const REVIEWED_SET_INCLUDE = {
  finalisedBy: USER,
  updatedBy: USER,
} satisfies Prisma.CatalogConfigurationInclude;

/** A set with who reviewed its change points and who changed it last. */
export type ReviewedSetRow = Prisma.CatalogConfigurationGetPayload<{
  include: typeof REVIEWED_SET_INCLUDE;
}>;

export async function loadReviewedSet(db: Db, id: number): Promise<ReviewedSetRow> {
  const set = await db.catalogConfiguration.findUnique({
    where: { id },
    include: REVIEWED_SET_INCLUDE,
  });
  if (!set) throw setNotFound();
  return set;
}

/** The set with exactly these four IDs. */
export function findSetByIds(db: Db, ids: CatalogIds): Promise<CatalogConfiguration | null> {
  return db.catalogConfiguration.findUnique({
    where: { swIndoor_swOutdoor_eepromIndoor_eepromOutdoor: ids },
  });
}

const classOfSetInclude = (configurationId: number) =>
  ({
    size: { select: { size: true } },
    model: { select: { code: true, retiredAt: true } },
    periods: { where: { configurationId }, select: { validTo: true } },
  }) satisfies Prisma.CatalogClassInclude;

export type ClassOfSetRow = Prisma.CatalogClassGetPayload<{
  include: ReturnType<typeof classOfSetInclude>;
}>;

/** The classes that have or had the set, also those of which only a run is linked to it. */
const usesSet = (configurationId: number): Prisma.CatalogClassWhereInput => ({
  OR: [{ periods: { some: { configurationId } } }, { runs: { some: { configurationId } } }],
});

/** Every class that has or had the set, by code, each with its periods of this set only. */
export function loadClassesOfSet(db: Db, configurationId: number): Promise<ClassOfSetRow[]> {
  return db.catalogClass.findMany({
    where: usesSet(configurationId),
    include: classOfSetInclude(configurationId),
    orderBy: { code: 'asc' },
  });
}

/** Locks every class that has or had the set, with its model. Call it after `lockSets`. */
export async function lockClassesOfSet(tx: Tx, configurationId: number): Promise<void> {
  const classes = await tx.catalogClass.findMany({
    where: usesSet(configurationId),
    select: { id: true },
  });
  if (classes.length > 0) {
    await lockClasses(
      tx,
      classes.map((c) => c.id),
    );
  }
}

/** How many classes use the set now and the codes of the first few. */
export async function loadSetUsers(
  db: Db,
  configurationId: number,
): Promise<{ classCodes: string[]; classCount: number }> {
  const where = { periods: { some: { configurationId, validTo: null } } };
  const classes = await db.catalogClass.findMany({
    where,
    select: { code: true },
    orderBy: { code: 'asc' },
    take: CATALOG_SET_LABEL_CLASSES,
  });
  return {
    classCodes: classes.map((c) => c.code),
    classCount: await db.catalogClass.count({ where }),
  };
}

/**
 * Who last changed the sets of one of the classes, or deleted it, and when. A new label or new
 * change points leave the class with the same set, so they are not looked at.
 */
export function loadLastSetChange(db: Db, classIds: readonly number[]) {
  return db.catalogChange.findFirst({
    where: {
      entityType: 'class',
      entityId: { in: [...classIds] },
      action: { in: ['recorded', 'corrected', 'deleted'] },
    },
    select: { at: true, user: USER },
    orderBy: [{ at: 'desc' }, { id: 'desc' }],
  });
}
