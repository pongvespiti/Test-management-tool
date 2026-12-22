import { type CatalogSize, Prisma } from '@tmt/database';
import { catalogClassCode, catalogCodeKey } from '@tmt/shared';
import { isUniqueViolation } from '../../common/errors/prisma-errors.js';
import type { Tx } from '../../prisma/prisma.service.js';
import { badSize, codeTaken, sizeRetired } from './catalog.errors.js';
import { SIZE_ORDER } from './catalog.queries.js';

const CODE_CONSTRAINTS = [
  'catalog_models_code_key_key',
  'catalog_classes_code_key_key',
  'catalog_classes_model_id_size_id_key',
];

/** `code` and `codeKey` of a record, always written together. */
export function codeFields(code: string): { code: string; codeKey: string } {
  return { code, codeKey: catalogCodeKey(code) };
}

/** 409 when another model has the code. */
export async function assertModelCodeFree(tx: Tx, code: string, ownId?: number): Promise<void> {
  const other = await tx.catalogModel.findUnique({
    where: { codeKey: catalogCodeKey(code) },
    select: { id: true, code: true },
  });
  if (other && other.id !== ownId) throw codeTaken(other.code);
}

/**
 * 409 when a class with one of the codes `modelCode` gives exists. `ownId`: the model being
 * renamed, whose classes all get another code.
 */
export async function assertClassCodesFree(
  tx: Tx,
  modelCode: string,
  sizes: readonly number[],
  ownId?: number,
): Promise<void> {
  if (sizes.length === 0) return;
  const keys = sizes.map((size) => catalogCodeKey(catalogClassCode(modelCode, size)));
  const other = await tx.catalogClass.findFirst({
    where: {
      codeKey: { in: keys },
      ...(ownId !== undefined && { modelId: { not: ownId } }),
    },
    select: { code: true },
    orderBy: { id: 'asc' },
  });
  if (other) throw codeTaken(other.code);
}

/** The sizes for new classes, kept from being retired or deleted until the end of `tx`. */
export async function lockSizesForClasses(tx: Tx, ids: readonly number[]): Promise<CatalogSize[]> {
  if (ids.length === 0) return [];
  await tx.$queryRaw`
    SELECT id FROM catalog_sizes WHERE id IN (${Prisma.join([...ids])}) ORDER BY id FOR SHARE`;
  const sizes = await tx.catalogSize.findMany({
    where: { id: { in: [...ids] } },
    orderBy: SIZE_ORDER,
  });
  if (sizes.length < ids.length) throw badSize();
  const retired = sizes.find((s) => s.retiredAt !== null);
  if (retired) throw sizeRetired(retired.size);
  return sizes;
}

/**
 * Runs a change that gives out `code`. The checks above come first; this maps what the database
 * still refuses (a writer that does not take `lockCodes`) to the same 409.
 */
export async function withCodeConflicts<T>(code: string, change: () => Promise<T>): Promise<T> {
  try {
    return await change();
  } catch (e) {
    if (CODE_CONSTRAINTS.some((name) => isUniqueViolation(e, name))) throw codeTaken(code);
    throw e;
  }
}
