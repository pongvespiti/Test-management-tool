import { Injectable } from '@nestjs/common';
import {
  catalogSpecKey,
  compareCatalogFunctions,
  planCatalogSpecChanges,
  type CatalogFunctionMatrixDTO,
  type CatalogModelSpecsDTO,
  type CatalogSpecCellDTO,
  type CatalogStaleModelCellDTO,
  type UpdateCatalogBulkSpecsInput,
  type CatalogBulkSpecResultDTO,
  type UpdateCatalogSpecsInput,
} from '@tmt/shared';
import type { AuthUser } from '../../common/types/auth.js';
import { LONG_TX } from '../library/library.errors.js';
import { PrismaService, type Db, type Tx } from '../../prisma/prisma.service.js';
import {
  toCatalogFunctionRefDTO,
  toCatalogMatrixModelDTO,
  toCatalogSpecCellDTO,
} from './catalog-function.mapper.js';
import { loadFunctionsInUse, loadSpecs } from './catalog-function.queries.js';
import { CatalogHistoryService } from './catalog-history.service.js';
import { specChangeRow } from './catalog-spec-history.js';
import { groupedBy, writeSpecCells, type StoredSpecs } from './catalog-spec-write.js';
import {
  badFunction,
  functionRetired,
  modelCellsChanged,
  modelNotFound,
  modelRetired,
  recordChanged,
} from './catalog.errors.js';
import {
  lockFunctions,
  lockModel,
  lockModels,
  MODEL_ROW_INCLUDE,
  type ModelDetailRow,
} from './catalog.queries.js';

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
        await writeSpecCells(tx, me.id, [{ modelId, stored, writes }]);
        await this.history.recordChange(tx, me.id, `Changed the spec of ${model.code}`, [
          specChangeRow(model, names, writes),
        ]);
      }
      return modelSpecs(tx, modelId);
    });
  }

  /** The spec of several models in one save: all cells of all models, or none. */
  async saveMany(
    me: AuthUser,
    { changes, reason }: UpdateCatalogBulkSpecsInput,
  ): Promise<CatalogBulkSpecResultDTO> {
    return this.prisma.db.$transaction(async (tx) => {
      await lockFunctions(tx);
      const wanted = groupedBy(changes, (c) => c.modelId);
      const modelIds = [...wanted.keys()].toSorted((a, b) => a - b);
      await lockModels(tx, modelIds);
      const models = await modelsInUse(tx, modelIds);
      const functionIds = [...new Set(changes.map((c) => c.functionId))];
      const names = await functionsInUseById(tx, functionIds);
      const stored = groupedBy(
        await loadSpecs(tx, { modelId: { in: modelIds }, functionId: { in: functionIds } }),
        (s) => s.modelId,
      );
      const plans = models.map((model) => {
        const cells = stored.get(model.id) ?? [];
        const plan = planCatalogSpecChanges(cells, wanted.get(model.id)!);
        return { model, modelId: model.id, stored: cells, ...plan };
      });
      const stale = plans.flatMap((p) => staleModelCells(p.model, p.stored, p.stale));
      if (stale.length > 0) throw modelCellsChanged(stale);
      const changed = plans.filter((p) => p.writes.length > 0);
      const [first, ...rest] = changed.map((p) => specChangeRow(p.model, names, p.writes, reason));
      if (first) {
        await writeSpecCells(tx, me.id, changed);
        const what = changed.length === 1 ? changed[0]!.model.code : `${changed.length} models`;
        await this.history.recordChange(tx, me.id, `Changed the spec of ${what}`, [first, ...rest]);
      }
      return {
        models: changed.length,
        values: changed.reduce((sum, p) => sum + p.writes.length, 0),
      };
    }, LONG_TX);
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

const LAST_EDITOR = {
  updatedAt: true,
  updatedBy: { select: { id: true, username: true, displayName: true } },
} as const;

/** The locked models by ascending id; each must exist and be in use. */
async function modelsInUse(tx: Tx, ids: readonly number[]) {
  const models = await tx.catalogModel.findMany({
    where: { id: { in: [...ids] } },
    select: { id: true, code: true, retiredAt: true, ...LAST_EDITOR },
    orderBy: { id: 'asc' },
  });
  if (models.length < ids.length) throw modelNotFound();
  const retired = models.find((m) => m.retiredAt !== null);
  if (retired) throw modelRetired(retired.code);
  return models;
}

/** Each stale cell with its model and who saved it last; a cell never saved: the model's editor. */
function staleModelCells(
  model: Awaited<ReturnType<typeof modelsInUse>>[number],
  stored: StoredSpecs,
  stale: readonly CatalogSpecCellDTO[],
): CatalogStaleModelCellDTO[] {
  const rows = new Map(stored.map((s) => [catalogSpecKey(s.functionId, s.controlPath), s]));
  return stale.map((cell) => {
    const { updatedBy, updatedAt } =
      rows.get(catalogSpecKey(cell.functionId, cell.controlPath)) ?? model;
    return {
      ...cell,
      modelId: model.id,
      modelCode: model.code,
      changedBy: updatedBy,
      changedAt: updatedAt.toISOString(),
    };
  });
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
