import { Prisma } from '@tmt/database';
import type { CatalogImportModelWrite, CatalogImportStoredModel } from '@tmt/shared';
import { chunked } from '../../common/lists/chunked.js';
import type { Tx } from '../../prisma/prisma.service.js';
import {
  type CatalogChangeRow,
  createdRow,
  modelSubject,
  modelValues,
  updatedRows,
} from './catalog-change-rows.js';
import { codeFields } from './catalog-codes.js';
import { rememberModels, type RememberedModel } from './catalog-import-bulk.js';
import { renameClasses } from './catalog-renames.js';
import { loadModel } from './catalog.queries.js';

/** A model that the import writes, now that it has an id. */
export interface ImportedModel {
  id: number;
  /** After the import. */
  code: string;
  write: CatalogImportModelWrite;
}

/** The models as they were before the import, by id. */
type StoredModels = ReadonlyMap<number, CatalogImportStoredModel>;

/** Adds the new models; `refNo` follows the order of the file. */
export async function createModels(
  tx: Tx,
  userId: number,
  writes: readonly CatalogImportModelWrite[],
): Promise<{ models: (ImportedModel & { refNo: number })[]; rows: CatalogChangeRow[] }> {
  const byCode = new Map(writes.map((w) => [w.code, w]));
  const models: (ImportedModel & { refNo: number })[] = [];
  const rows: CatalogChangeRow[] = [];
  for (const part of chunked(writes)) {
    const created = await tx.catalogModel.createManyAndReturn({
      data: part.map((w) => ({
        ...w.create!,
        ...codeFields(w.code),
        workbookSwId: w.workbookIds.swIndoor ?? null,
        workbookEepromId: w.workbookIds.eepromIndoor ?? null,
        workbookFields: (w.workbookFields ?? Prisma.DbNull) as Prisma.InputJsonValue,
        createdById: userId,
        updatedById: userId,
      })),
    });
    for (const m of created) {
      models.push({ id: m.id, code: m.code, refNo: m.refNo, write: byCode.get(m.code)! });
      rows.push(createdRow(modelSubject(m), modelValues(m)));
    }
  }
  return { models, rows };
}

/** Writes the changed values; a new code renames the classes too. Returns the history rows. */
export async function updateModels(
  tx: Tx,
  userId: number,
  stored: StoredModels,
  models: readonly ImportedModel[],
): Promise<CatalogChangeRow[]> {
  const rows: CatalogChangeRow[] = [];
  for (const { id, code, write } of models) {
    const { update } = write;
    if (Object.keys(update).length === 0) continue;
    const old = modelValues(stored.get(id)!);
    rows.push(...updatedRows(modelSubject({ id, code }), old, { ...update }));
    await tx.catalogModel.update({
      where: { id },
      data: { ...update, ...(update.code && codeFields(update.code)), updatedById: userId },
    });
    if (update.code) {
      rows.push(...(await renameClasses(tx, userId, await loadModel(tx, id), update.code)));
    }
  }
  return rows;
}

/** Remembers what the file said of the models that are there. */
export async function rememberFile(
  tx: Tx,
  stored: StoredModels,
  models: readonly ImportedModel[],
): Promise<void> {
  const remembered = models.flatMap(({ id, write }): RememberedModel[] => {
    const { workbookIds, workbookFields, found } = write;
    if (!found && !workbookFields && Object.keys(workbookIds).length === 0) return [];
    const last = stored.get(id)!;
    const { swIndoor: swId, eepromIndoor: eepromId } = { ...last.workbookIds, ...workbookIds };
    return [{ id, swId, eepromId, fields: workbookFields ?? last.workbookFields, found }];
  });
  await rememberModels(tx, remembered);
}
