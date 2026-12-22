import { catalogClassCode, type CatalogImportSetWrite } from '@tmt/shared';
import { chunked } from '../../common/lists/chunked.js';
import type { Tx } from '../../prisma/prisma.service.js';
import {
  type CatalogChangeRow,
  classSubject,
  createdRow,
  fromImport,
  updatedRows,
} from './catalog-change-rows.js';
import { codeFields } from './catalog-codes.js';
import type { ImportedModel } from './catalog-import-models.js';
import { clearReference } from './catalog-reference.js';
import { correctClassConfigurations, setClassConfiguration } from './catalog-set-changes.js';
import { loadSet } from './catalog-sets.queries.js';
import { classNotFound } from './catalog.errors.js';
import { type ClassOfModelRow, lockClasses } from './catalog.queries.js';

export interface WrittenReferences {
  rows: CatalogChangeRow[];
  /** Id of an added class by its model. */
  added: ReadonlyMap<number, number>;
}

/** Makes the chosen classes the reference classes; one that is not there yet is added. */
export async function writeReferences(
  tx: Tx,
  userId: number,
  models: readonly ImportedModel[],
  sizeIds: ReadonlyMap<number, number>,
): Promise<WrittenReferences> {
  const rows: CatalogChangeRow[] = [];
  const chosen: { id: number; model: ImportedModel }[] = [];
  const fresh: { size: number; model: ImportedModel }[] = [];
  for (const model of models) {
    const { reference, modelId } = model.write;
    if (!reference) continue;
    if (modelId !== null) rows.push(...(await clearReference(tx, userId, modelId)));
    if (reference.classId === null) fresh.push({ size: reference.size, model });
    else chosen.push({ id: reference.classId, model });
  }
  await tx.catalogClass.updateMany({
    where: { id: { in: chosen.map((c) => c.id) } },
    data: { isReference: true, updatedById: userId },
  });
  for (const { id, model } of chosen) {
    const subject = classSubject({ id, modelId: model.id }, model.code);
    rows.push(...updatedRows(subject, { isReference: false }, { isReference: true }));
  }

  const added = new Map<number, number>();
  const byModel = new Map(fresh.map((f) => [f.model.id, f]));
  for (const part of chunked(fresh)) {
    const created = await tx.catalogClass.createManyAndReturn({
      data: part.map(({ size, model }) => ({
        modelId: model.id,
        sizeId: sizeIds.get(size)!,
        ...codeFields(catalogClassCode(model.code, size)),
        isReference: true,
        createdById: userId,
        updatedById: userId,
      })),
    });
    for (const c of created) {
      const { size, model } = byModel.get(c.modelId)!;
      added.set(c.modelId, c.id);
      rows.push(
        createdRow(classSubject(c, model.code), {
          code: c.code,
          size,
          marketStatus: c.marketStatus,
          isReference: true,
        }),
      );
    }
  }
  return { rows, added };
}

/**
 * Records and corrects the sets, one class after the other: two models can make the same set. Call
 * it when the classes have their final codes. Returns the history rows.
 */
export async function writeSets(
  tx: Tx,
  { userId, importId }: { userId: number; importId: number },
  models: readonly ImportedModel[],
  addedClasses: WrittenReferences['added'],
): Promise<CatalogChangeRow[]> {
  // A correction gives a new set the label of the wrong one; another label needs the set to exist.
  const last = ({ set }: { set: CatalogImportSetWrite }) =>
    Number(set.kind === 'correct' && set.wrongLabel !== set.label);
  const wanted = models
    .flatMap(({ id, write: { set } }) =>
      set ? [{ set, classId: set.classId ?? addedClasses.get(id)! }] : [],
    )
    .toSorted((a, b) => last(a) - last(b));
  if (wanted.length === 0) return [];
  const classes = new Map<number, ClassOfModelRow>();
  for (const part of chunked(wanted)) {
    const ids = part.map((w) => w.classId);
    for (const cls of await lockClasses(tx, ids)) classes.set(cls.id, cls);
  }
  const origin = fromImport(importId);
  const rows: CatalogChangeRow[] = [];
  for (const { set, classId } of wanted) {
    const cls = classes.get(classId);
    if (!cls) throw classNotFound();
    if (set.kind === 'record') {
      const next = { ...set.ids, label: set.label, validFrom: set.validFrom };
      rows.push(await setClassConfiguration(tx, userId, cls, next, origin));
    } else {
      const wrong = await loadSet(tx, set.wrongSetId);
      const right = { ...set.ids, label: set.label, reason: set.reason };
      const corrected = await correctClassConfigurations(tx, userId, [cls], wrong, right, origin);
      rows.push(...corrected.rows);
    }
  }
  return rows;
}
