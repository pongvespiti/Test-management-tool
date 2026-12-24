import type { Prisma } from '@tmt/database';
import type { CatalogStaleAppSupportDTO } from '@tmt/shared';
import type { Db } from '../../prisma/prisma.service.js';
import { APP_SUPPORT_INCLUDE, USER } from './app-version.queries.js';

const SUPPORT_MODEL_SELECT = {
  id: true,
  code: true,
  retiredAt: true,
  createdAt: true,
  appSupport: { include: APP_SUPPORT_INCLUDE },
} satisfies Prisma.CatalogModelSelect;

export type SupportModel = Prisma.CatalogModelGetPayload<{ select: typeof SUPPORT_MODEL_SELECT }>;

/** The models of a save with their app support; lock them first. One that is gone is left out. */
export function loadSupportModels(db: Db, ids: readonly number[]): Promise<SupportModel[]> {
  return db.catalogModel.findMany({
    where: { id: { in: [...ids] } },
    select: SUPPORT_MODEL_SELECT,
    orderBy: { id: 'asc' },
  });
}

/**
 * Who changed the app support of each stale model last, and when: the newest history row, also
 * after it was cleared. A model without one never had an app support: nobody changed it.
 */
export async function loadStaleAppSupports(
  db: Db,
  stale: readonly SupportModel[],
): Promise<CatalogStaleAppSupportDTO[]> {
  const rows = await db.catalogChange.findMany({
    where: { entityType: 'app_support', entityId: { in: stale.map((m) => m.id) } },
    select: { entityId: true, at: true, user: USER },
    distinct: ['entityId'],
    orderBy: [{ at: 'desc' }, { id: 'desc' }],
  });
  const newest = new Map(rows.map((r) => [r.entityId, r]));
  return stale.map((m) => {
    const last = newest.get(m.id);
    return {
      modelId: m.id,
      code: m.code,
      changedBy: last?.user ?? null,
      changedAt: (last?.at ?? m.createdAt).toISOString(),
    };
  });
}
