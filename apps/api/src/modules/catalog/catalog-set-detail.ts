import type { CatalogSetDetailDTO } from '@tmt/shared';
import type { Db } from '../../prisma/prisma.service.js';
import { loadChangePoints } from './catalog-change-points.queries.js';
import { loadClassesOfSet, loadReviewedSet } from './catalog-sets.queries.js';
import { toCatalogSetDetailDTO } from './catalog.mapper.js';

/** The set is read first: what changes meanwhile then comes with the old `updatedAt`. */
export async function loadSetDetail(db: Db, id: number): Promise<CatalogSetDetailDTO> {
  const set = await loadReviewedSet(db, id);
  return toCatalogSetDetailDTO(set, await loadClassesOfSet(db, id), await loadChangePoints(db, id));
}
