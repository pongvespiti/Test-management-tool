import type { Tx } from '../../prisma/prisma.service.js';
import { type CatalogChangeRow, classSubject, updatedRows } from './catalog-change-rows.js';

/*
 * The reference class of a model: the one whose indoor IDs a workbook has. The caller holds the
 * lock of the model and writes the history rows.
 */

/** The model has no reference class any more; returns the history row of the one it had. */
export async function clearReference(
  tx: Tx,
  userId: number,
  modelId: number,
): Promise<CatalogChangeRow[]> {
  // At most one, and at once: two of a model are never allowed, not even for a moment.
  const cleared = await tx.catalogClass.updateManyAndReturn({
    where: { modelId, isReference: true },
    data: { isReference: false, updatedById: userId },
    select: { id: true, modelId: true, model: { select: { code: true } } },
  });
  return cleared.flatMap((c) =>
    updatedRows(classSubject(c, c.model.code), { isReference: true }, { isReference: false }),
  );
}

/** What the last file said about the IDs was about another class: the next file is compared anew. */
export async function forgetWorkbookIds(tx: Tx, userId: number, modelId: number): Promise<void> {
  await tx.catalogModel.updateMany({
    where: {
      id: modelId,
      OR: [{ workbookSwId: { not: null } }, { workbookEepromId: { not: null } }],
    },
    data: { workbookSwId: null, workbookEepromId: null, updatedById: userId },
  });
}
