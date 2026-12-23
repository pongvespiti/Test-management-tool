import type { Prisma } from '@tmt/database';
import type { Db } from '../../prisma/prisma.service.js';

const USER = { select: { id: true, username: true, displayName: true } } as const;

const POINT_INCLUDE = {
  decidedBy: USER,
  functions: { include: { function: true } },
} satisfies Prisma.CatalogChangePointInclude;

export type ChangePointRow = Prisma.CatalogChangePointGetPayload<{
  include: typeof POINT_INCLUDE;
}>;

/** The change points of a set that are not withdrawn, in order. */
export function loadChangePoints(db: Db, configurationId: number): Promise<ChangePointRow[]> {
  return db.catalogChangePoint.findMany({
    where: { configurationId, withdrawnAt: null },
    include: POINT_INCLUDE,
    orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
  });
}

const WHO_AND_WHEN = {
  select: { at: true, user: USER },
  orderBy: [{ at: 'desc' }, { id: 'desc' }],
} satisfies Prisma.CatalogChangeFindFirstArgs;

/**
 * Who deleted one of these functions, or merged it away, and when. The history of a merge does not
 * keep the id of the duplicate, so for that it is the newest merge.
 */
export async function loadFunctionRemoval(db: Db, functionIds: readonly number[]) {
  const deleted = await db.catalogChange.findFirst({
    where: { entityType: 'function', action: 'deleted', entityId: { in: [...functionIds] } },
    ...WHO_AND_WHEN,
  });
  return (
    deleted ??
    db.catalogChange.findFirst({
      where: { entityType: 'function', action: 'merged' },
      ...WHO_AND_WHEN,
    })
  );
}
