import type { Prisma } from '@tmt/database';
import { compareCatalogFunctions } from '@tmt/shared';
import type { Db, Tx } from '../../prisma/prisma.service.js';

const FUNCTION_INCLUDE = {
  // One row per model with a known value, whichever path has it.
  specs: {
    where: { value: { not: 'unknown' } },
    select: { modelId: true },
    distinct: ['modelId'],
  },
  // One row per change point, whichever path it names.
  changePoints: { select: { changePointId: true }, distinct: ['changePointId'] },
  _count: { select: { headers: true } },
  updatedBy: { select: { id: true, username: true, displayName: true } },
} satisfies Prisma.CatalogFunctionInclude;

export type FunctionRow = Prisma.CatalogFunctionGetPayload<{ include: typeof FUNCTION_INCLUDE }>;

/** All functions, retired ones included, in the order of every list. */
export async function loadFunctions(db: Db): Promise<FunctionRow[]> {
  const rows = await db.catalogFunction.findMany({ include: FUNCTION_INCLUDE });
  return rows.toSorted(compareCatalogFunctions);
}

export function findFunction(db: Db, id: number): Promise<FunctionRow | null> {
  return db.catalogFunction.findUnique({ where: { id }, include: FUNCTION_INCLUDE });
}

/** The functions that the spec pages show: in use, in order. */
export async function loadFunctionsInUse(db: Db) {
  const rows = await db.catalogFunction.findMany({ where: { retiredAt: null } });
  return rows.toSorted(compareCatalogFunctions);
}

/** The stored spec values of a model or a function, with who saved each last. */
export function loadSpecs(tx: Tx, where: Prisma.CatalogSpecWhereInput) {
  return tx.catalogSpec.findMany({
    where,
    include: { updatedBy: { select: { id: true, username: true, displayName: true } } },
  });
}

/** Locks the models that have a spec value of one of these functions; call before reading them. */
export async function lockModelsWithSpecs(tx: Tx, functionIds: [number, number]): Promise<void> {
  const [a, b] = functionIds;
  await tx.$queryRaw`
    SELECT id FROM catalog_models
    WHERE id IN (SELECT model_id FROM catalog_specs WHERE function_id IN (${a}, ${b}))
    ORDER BY id FOR UPDATE`;
}

export async function loadModelCodes(db: Db, ids: number[]): Promise<Map<number, string>> {
  const models = await db.catalogModel.findMany({
    where: { id: { in: ids } },
    select: { id: true, code: true },
  });
  return new Map(models.map((m) => [m.id, m.code]));
}
