import type { CatalogImportState, CatalogImportWrites } from '@tmt/shared';
import type { Tx } from '../../prisma/prisma.service.js';
import type { CatalogChangeRow } from './catalog-change-rows.js';
import { markMissing, type SpecCell, upsertSpecs } from './catalog-import-bulk.js';
import { writeReferences, writeSets } from './catalog-import-classes.js';
import { writeFunctions, writeSizes, type WrittenFunctions } from './catalog-import-lists.js';
import {
  createModels,
  type ImportedModel,
  rememberFile,
  updateModels,
} from './catalog-import-models.js';
import { specChangeRow } from './catalog-spec-history.js';

export interface WrittenImport {
  /** The history, a model before its classes, sets and spec. */
  rows: CatalogChangeRow[];
  added: (ImportedModel & { refNo: number })[];
  /** The functions that have a column in the file. */
  functionIds: number[];
}

/**
 * Writes what the comparison found, in the transaction that holds `lockCatalog`. `state` is the
 * catalog the comparison was made with.
 */
export async function writeCatalogImport(
  tx: Tx,
  { userId, importId }: { userId: number; importId: number },
  state: CatalogImportState,
  writes: CatalogImportWrites,
): Promise<WrittenImport> {
  const sizes = await writeSizes(tx, userId, writes.sizes);
  const functions = await writeFunctions(tx, userId, state.functions, writes);

  const created = await createModels(
    tx,
    userId,
    writes.models.filter((w) => w.modelId === null),
  );
  const existing = writes.models.flatMap((write): ImportedModel[] =>
    write.modelId === null ? [] : [{ id: write.modelId, code: write.code, write }],
  );
  const stored = new Map(state.models.map((m) => [m.id, m]));
  const changedRows = await updateModels(tx, userId, stored, existing);
  const models = [...created.models, ...existing];
  // Classes get their codes from the models, so these come after every rename.
  const references = await writeReferences(tx, userId, models, sizes.ids);
  // For a new reference class the comparison states both IDs, so none of the old class is left.
  await rememberFile(tx, stored, existing);
  const setRows = await writeSets(tx, { userId, importId }, models, references.added);
  const specRows = await writeSpecs(tx, userId, models, functions);
  await markMissing(tx, importId, writes.missingModelIds);
  return {
    rows: [
      ...sizes.rows,
      ...functions.rows,
      ...created.rows,
      ...changedRows,
      ...references.rows,
      ...setRows,
      ...specRows,
    ],
    added: created.models,
    functionIds: writes.readColumns.map((c) => c.functionId ?? functions.added.get(c.headerKey)!),
  };
}

/** Saves the cells of all models; returns one history row for each model with a changed value. */
async function writeSpecs(
  tx: Tx,
  userId: number,
  models: readonly ImportedModel[],
  { added, names }: WrittenFunctions,
): Promise<CatalogChangeRow[]> {
  const cells: SpecCell[] = [];
  const rows: CatalogChangeRow[] = [];
  for (const model of models) {
    const own = model.write.cells.map(({ headerKey, functionId, ...cell }) => ({
      ...cell,
      functionId: functionId ?? added.get(headerKey)!,
    }));
    const changed = own.filter((c) => c.value !== c.before);
    if (changed.length > 0) rows.push(specChangeRow(model, names, changed));
    for (const { before: _, ...cell } of own) cells.push({ ...cell, modelId: model.id });
  }
  await upsertSpecs(tx, userId, cells);
  return rows;
}
