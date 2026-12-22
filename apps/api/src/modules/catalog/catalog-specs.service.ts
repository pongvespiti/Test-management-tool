import { Injectable } from '@nestjs/common';
import {
  CATALOG_CONTROL_PATHS,
  catalogSpecKey,
  compareCatalogFunctions,
  planCatalogSpecChanges,
  type CatalogFunctionMatrixDTO,
  type CatalogModelSpecsDTO,
  type CatalogSpecCellDTO,
  type CatalogSpecWrite,
  type UpdateCatalogSpecsInput,
} from '@tmt/shared';
import type { AuthUser } from '../../common/types/auth.js';
import { PrismaService, type Db, type Tx } from '../../prisma/prisma.service.js';
import { specRow } from './catalog-change-rows.js';
import {
  toCatalogFunctionRefDTO,
  toCatalogMatrixModelDTO,
  toCatalogSpecCellDTO,
} from './catalog-function.mapper.js';
import { loadFunctionsInUse, loadSpecs } from './catalog-function.queries.js';
import { CatalogHistoryService } from './catalog-history.service.js';
import { badFunction, functionRetired, modelNotFound, recordChanged } from './catalog.errors.js';
import {
  lockFunctions,
  lockModel,
  MODEL_ROW_INCLUDE,
  type ModelDetailRow,
} from './catalog.queries.js';

type StoredSpecs = Awaited<ReturnType<typeof loadSpecs>>;

/** The declared spec: what each function of a model is in each control path. */
@Injectable()
export class CatalogSpecsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly history: CatalogHistoryService,
  ) {}

  async get(modelId: number): Promise<CatalogModelSpecsDTO> {
    const model = await this.prisma.db.catalogModel.findUnique({
      where: { id: modelId },
      select: { id: true },
    });
    if (!model) throw modelNotFound();
    return modelSpecs(this.prisma.db, modelId);
  }

  /** Saves all changes or none: one cell that is not as it was seen refuses the save. */
  async save(
    me: AuthUser,
    modelId: number,
    { changes }: UpdateCatalogSpecsInput,
  ): Promise<CatalogModelSpecsDTO> {
    return this.prisma.db.$transaction(async (tx) => {
      await lockFunctions(tx);
      const model = await lockModel(tx, modelId);
      const names = await functionsInUseById(
        tx,
        changes.map((c) => c.functionId),
      );
      const stored = await loadSpecs(tx, { modelId });
      const { stale, writes } = planCatalogSpecChanges(stored, changes);
      if (stale.length > 0) throw staleSpec(model, stored, stale);
      if (writes.length > 0) {
        await writeCells(tx, me.id, modelId, stored, writes);
        await this.history.recordChange(tx, me.id, `Changed the spec of ${model.code}`, [
          historyOf(model, names, writes),
        ]);
      }
      return modelSpecs(tx, modelId);
    });
  }

  /** Every model in use with the known spec values of the functions in use. */
  async matrix(): Promise<CatalogFunctionMatrixDTO> {
    const db = this.prisma.db;
    const functions = await loadFunctionsInUse(db);
    const models = await db.catalogModel.findMany({
      where: { retiredAt: null },
      include: MODEL_ROW_INCLUDE,
      orderBy: { code: 'asc' },
    });
    const specs = await db.catalogSpec.findMany({
      where: { ...KNOWN_IN_USE, model: { retiredAt: null } },
    });
    const byModel = groupedBy(specs, (s) => s.modelId);
    return {
      functions: functions.map(toCatalogFunctionRefDTO),
      models: models.map((m) =>
        toCatalogMatrixModelDTO(m, (byModel.get(m.id) ?? []).map(toCatalogSpecCellDTO)),
      ),
    };
  }
}

function groupedBy<T, K>(rows: readonly T[], key: (row: T) => K): Map<K, T[]> {
  const groups = new Map<K, T[]>();
  for (const row of rows) {
    const group = groups.get(key(row));
    if (group) group.push(row);
    else groups.set(key(row), [row]);
  }
  return groups;
}

/** No cell says the same as `unknown`, so such rows are left out, with retired functions. */
const KNOWN_IN_USE = { value: { not: 'unknown' }, function: { retiredAt: null } } as const;

async function modelSpecs(db: Db, modelId: number): Promise<CatalogModelSpecsDTO> {
  const functions = await loadFunctionsInUse(db);
  const specs = await db.catalogSpec.findMany({ where: { modelId, ...KNOWN_IN_USE } });
  return {
    modelId,
    functions: functions.map(toCatalogFunctionRefDTO),
    specs: specs.map(toCatalogSpecCellDTO),
  };
}

/** The functions of a save by id, in the order of the lists; each must exist and be in use. */
async function functionsInUseById(tx: Tx, ids: readonly number[]): Promise<Map<number, string>> {
  const wanted = new Set(ids);
  const functions = await tx.catalogFunction.findMany({ where: { id: { in: [...wanted] } } });
  if (functions.length < wanted.size) throw badFunction();
  const retired = functions.find((f) => f.retiredAt !== null);
  if (retired) throw functionRetired(retired.name);
  return new Map(functions.toSorted(compareCatalogFunctions).map((f) => [f.id, f.name]));
}

/** Who saved one of the stale cells last; a cell that was never saved names the model's editor. */
function staleSpec(model: ModelDetailRow, stored: StoredSpecs, stale: CatalogSpecCellDTO[]) {
  const keys = new Set(stale.map((c) => catalogSpecKey(c.functionId, c.controlPath)));
  const [newest] = stored
    .filter((s) => keys.has(catalogSpecKey(s.functionId, s.controlPath)))
    .toSorted((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
  const { updatedBy, updatedAt } = newest ?? model;
  return recordChanged(updatedBy, updatedAt, stale);
}

/** A value typed here; what the last file said stays with the cell. */
async function writeCells(
  tx: Tx,
  userId: number,
  modelId: number,
  stored: StoredSpecs,
  writes: readonly CatalogSpecWrite[],
): Promise<void> {
  const ids = new Map(stored.map((s) => [catalogSpecKey(s.functionId, s.controlPath), s.id]));
  const idOf = (w: CatalogSpecWrite) => ids.get(catalogSpecKey(w.functionId, w.controlPath));
  const added = writes.filter((w) => idOf(w) === undefined);
  if (added.length > 0) {
    await tx.catalogSpec.createMany({
      data: added.map(({ functionId, controlPath, value }) => ({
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
    writes.filter((w) => idOf(w) !== undefined),
    (w) => w.value,
  );
  for (const [value, cells] of changed) {
    await tx.catalogSpec.updateMany({
      where: { id: { in: cells.map((w) => idOf(w)!) } },
      data: { value, source: 'manual', updatedById: userId },
    });
  }
}

/** One history row with every changed cell, in the order of the functions, app before remote. */
function historyOf(
  model: ModelDetailRow,
  names: ReadonlyMap<number, string>,
  writes: readonly CatalogSpecWrite[],
) {
  const order = [...names.keys()];
  const place = (w: CatalogSpecWrite) =>
    order.indexOf(w.functionId) * CATALOG_CONTROL_PATHS.length +
    CATALOG_CONTROL_PATHS.indexOf(w.controlPath);
  const sorted = writes.toSorted((a, b) => place(a) - place(b));
  const cells = (valueOf: (w: CatalogSpecWrite) => CatalogSpecWrite['value']) =>
    sorted.map((w) => ({
      functionId: w.functionId,
      name: names.get(w.functionId)!,
      controlPath: w.controlPath,
      value: valueOf(w),
    }));
  return specRow(
    model,
    cells((w) => w.before),
    cells((w) => w.value),
  );
}
