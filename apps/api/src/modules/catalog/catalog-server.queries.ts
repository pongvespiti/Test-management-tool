import { Prisma } from '@tmt/database';
import type { UserRef } from '@tmt/shared';
import type { Db } from '../../prisma/prisma.service.js';
import { USER } from './app-version.queries.js';

const FEATURE_INCLUDE = {
  updatedBy: USER,
  /** One row per class that has a value: what counts is the model. */
  values: {
    distinct: ['classId'],
    select: { class: { select: { model: { select: { id: true, retiredAt: true } } } } },
  },
} satisfies Prisma.CatalogServerFeatureInclude;

export type ServerFeatureRow = Prisma.CatalogServerFeatureGetPayload<{
  include: typeof FEATURE_INCLUDE;
}>;

/** The order of `compareServerFeatures`. */
const FEATURE_ORDER = [
  { sortOrder: 'asc' },
  { id: 'asc' },
] satisfies Prisma.CatalogServerFeatureOrderByWithRelationInput[];

/** All features in order, retired ones included. */
export const loadServerFeatures = (db: Db): Promise<ServerFeatureRow[]> =>
  db.catalogServerFeature.findMany({ include: FEATURE_INCLUDE, orderBy: FEATURE_ORDER });

export const findServerFeature = (db: Db, id: number): Promise<ServerFeatureRow | null> =>
  db.catalogServerFeature.findUnique({ where: { id }, include: FEATURE_INCLUDE });

export const loadFeaturesInUse = (db: Db) =>
  db.catalogServerFeature.findMany({ where: { retiredAt: null }, orderBy: FEATURE_ORDER });

const VALUE_INCLUDE = {
  fromVersion: true,
  updatedBy: USER,
} satisfies Prisma.CatalogServerEnablementInclude;

export type ServerValueRow = Prisma.CatalogServerEnablementGetPayload<{
  include: typeof VALUE_INCLUDE;
}>;

const VALUE_ORDER = [
  { classId: 'asc' },
  { featureId: 'asc' },
  { market: 'asc' },
] satisfies Prisma.CatalogServerEnablementOrderByWithRelationInput[];

const CLASS_SELECT = {
  id: true,
  modelId: true,
  code: true,
  retiredAt: true,
  createdAt: true,
  size: { select: { size: true } },
  model: { select: { code: true, markets: true, retiredAt: true } },
} satisfies Prisma.CatalogClassSelect;

export type ServerClassRow = Prisma.CatalogClassGetPayload<{ select: typeof CLASS_SELECT }>;

/** The classes of a save with their models; lock them first. */
export const loadServerClasses = (db: Db, ids: readonly number[]): Promise<ServerClassRow[]> =>
  db.catalogClass.findMany({ where: { id: { in: [...ids] } }, select: CLASS_SELECT });

/** The values of the features in use, of the classes named or of all. */
export const loadServerValues = (db: Db, classIds?: readonly number[]): Promise<ServerValueRow[]> =>
  db.catalogServerEnablement.findMany({
    where: {
      feature: { retiredAt: null },
      ...(classIds && { classId: { in: [...classIds] } }),
    },
    include: VALUE_INCLUDE,
    orderBy: VALUE_ORDER,
  });

/** What a save looks at: every stored value of its classes and features. */
export const loadValuesOf = (
  db: Db,
  classIds: readonly number[],
  featureIds: readonly number[],
): Promise<ServerValueRow[]> =>
  db.catalogServerEnablement.findMany({
    where: { classId: { in: [...classIds] }, featureId: { in: [...featureIds] } },
    include: VALUE_INCLUDE,
  });

export interface LastServerChange {
  featureId: number;
  classId: number;
  market: string;
  at: Date;
  user: UserRef | null;
}

/**
 * The newest history row of every feature, class and market. The market is in `after`, or in
 * `before` when the value was cleared.
 */
export async function loadLastServerChanges(
  db: Db,
  classIds: readonly number[],
  featureIds: readonly number[],
): Promise<LastServerChange[]> {
  const rows = await db.$queryRaw<{ id: number; market: string }[]>`
    SELECT DISTINCT ON (entity_id, class_id, market) id, market
    FROM (
      SELECT id, at, entity_id, class_id, COALESCE(after, before) ->> 'market' AS market
      FROM catalog_changes
      WHERE entity_type = 'server_value'
        AND entity_id IN (${Prisma.join([...featureIds])})
        AND class_id IN (${Prisma.join([...classIds])})
    ) AS changes
    ORDER BY entity_id, class_id, market, at DESC, id DESC`;
  const markets = new Map(rows.map((r) => [r.id, r.market]));
  const found = await db.catalogChange.findMany({
    where: { id: { in: [...markets.keys()] } },
    select: { id: true, entityId: true, classId: true, at: true, user: USER },
  });
  return found.map(({ id, entityId, classId, at, user }) => ({
    featureId: entityId,
    classId: classId!,
    market: markets.get(id)!,
    at,
    user,
  }));
}
