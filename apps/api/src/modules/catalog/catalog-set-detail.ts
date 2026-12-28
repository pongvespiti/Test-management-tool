import type { CatalogSetDetailDTO } from '@tmt/shared';
import type { Db } from '../../prisma/prisma.service.js';
import { loadChangePoints } from './catalog-change-points.queries.js';
import type { CatalogReader } from './catalog-reader.service.js';
import { loadRunsOfSet } from './catalog-run-links.js';
import { loadClassesOfSet, loadReviewedSet } from './catalog-sets.queries.js';
import { toCatalogSetDetailDTO } from './catalog.mapper.js';

/** The set is read first: what changes meanwhile then comes with the old `updatedAt`. */
export async function loadSetDetail(
  db: Db,
  id: number,
  reader: CatalogReader,
): Promise<CatalogSetDetailDTO> {
  const set = await loadReviewedSet(db, id);
  const uses = {
    classes: await loadClassesOfSet(db, id),
    points: await loadChangePoints(db, id),
    runs: await loadRunsOfSet(db, id),
  };
  return toCatalogSetDetailDTO(set, uses, reader);
}
