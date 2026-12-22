import type { CatalogConfiguration, Prisma } from '@tmt/database';
import { CATALOG_SET_LABEL_CLASSES, type CatalogIds } from '@tmt/shared';
import type { Db } from '../../prisma/prisma.service.js';
import { setNotFound } from './catalog.errors.js';

export async function loadSet(db: Db, id: number): Promise<CatalogConfiguration> {
  const set = await db.catalogConfiguration.findUnique({ where: { id } });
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

/** Every class that has or had the set, by code, each with its periods of this set only. */
export function loadClassesOfSet(db: Db, configurationId: number): Promise<ClassOfSetRow[]> {
  return db.catalogClass.findMany({
    where: { periods: { some: { configurationId } } },
    include: classOfSetInclude(configurationId),
    orderBy: { code: 'asc' },
  });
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

/** Who last changed the sets of one of the classes, or deleted it, and when. */
export function loadLastSetChange(db: Db, classIds: readonly number[]) {
  return db.catalogChange.findFirst({
    where: {
      entityType: 'class',
      entityId: { in: [...classIds] },
      action: { in: ['recorded', 'corrected', 'deleted'] },
    },
    select: { at: true, user: { select: { id: true, username: true, displayName: true } } },
    orderBy: [{ at: 'desc' }, { id: 'desc' }],
  });
}
