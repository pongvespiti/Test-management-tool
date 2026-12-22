import { catalogClassCode } from '@tmt/shared';
import type { Tx } from '../../prisma/prisma.service.js';
import {
  type CatalogChangeRow,
  classSubject,
  classValues,
  updatedRows,
} from './catalog-change-rows.js';
import { codeFields } from './catalog-codes.js';
import type { ModelDetailRow } from './catalog.queries.js';

/** Gives every class of `model` the code that follows from `code`; returns the history rows. */
export async function renameClasses(
  tx: Tx,
  userId: number,
  model: ModelDetailRow,
  code: string,
): Promise<CatalogChangeRow[]> {
  // A new code may still belong to a sister class (ACU**X to ACU1**X with 25 and 125), so all
  // keys first step aside. `~` is in no code.
  await tx.$executeRaw`
    UPDATE catalog_classes SET code_key = '~' || id WHERE model_id = ${model.id}`;
  const rows: CatalogChangeRow[] = [];
  for (const cls of model.classes) {
    const classCode = catalogClassCode(code, cls.size.size);
    await tx.catalogClass.update({
      where: { id: cls.id },
      data: { ...codeFields(classCode), updatedById: userId },
    });
    rows.push(...updatedRows(classSubject(cls, code), classValues(cls), { code: classCode }));
  }
  return rows;
}
