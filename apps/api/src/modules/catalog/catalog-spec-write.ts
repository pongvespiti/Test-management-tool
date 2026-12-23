import { catalogSpecKey, type CatalogSpecWrite } from '@tmt/shared';
import { chunked } from '../../common/lists/chunked.js';
import type { Tx } from '../../prisma/prisma.service.js';
import type { loadSpecs } from './catalog-function.queries.js';

/** The stored cells of one model, with who changed each last. */
export type StoredSpecs = Awaited<ReturnType<typeof loadSpecs>>;

/** What one save writes to one model; `stored` = the cells of that model. */
export interface ModelSpecWrites {
  modelId: number;
  stored: StoredSpecs;
  writes: readonly CatalogSpecWrite[];
}

export function groupedBy<T, K>(rows: readonly T[], key: (row: T) => K): Map<K, T[]> {
  const groups = new Map<K, T[]>();
  for (const row of rows) {
    const group = groups.get(key(row));
    if (group) group.push(row);
    else groups.set(key(row), [row]);
  }
  return groups;
}

/** Values typed here, of one or of many models; what the last file said stays with each cell. */
export async function writeSpecCells(
  tx: Tx,
  userId: number,
  models: readonly ModelSpecWrites[],
): Promise<void> {
  const cells = models.flatMap(({ modelId, stored, writes }) => {
    const ids = new Map(stored.map((s) => [catalogSpecKey(s.functionId, s.controlPath), s.id]));
    return writes.map((w) => ({
      ...w,
      modelId,
      id: ids.get(catalogSpecKey(w.functionId, w.controlPath)),
    }));
  });
  const added = cells.filter((c) => c.id === undefined);
  for (const part of chunked(added)) {
    await tx.catalogSpec.createMany({
      data: part.map(({ modelId, functionId, controlPath, value }) => ({
        modelId,
        functionId,
        controlPath,
        value,
        source: 'manual',
        createdById: userId,
        updatedById: userId,
      })),
    });
  }
  const changed = groupedBy(
    cells.filter((c) => c.id !== undefined),
    (c) => c.value,
  );
  for (const [value, same] of changed) {
    for (const part of chunked(same)) {
      await tx.catalogSpec.updateMany({
        where: { id: { in: part.map((c) => c.id!) } },
        data: { value, source: 'manual', updatedById: userId },
      });
    }
  }
}
