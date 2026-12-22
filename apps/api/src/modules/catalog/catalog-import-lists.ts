import {
  catalogFunctionKey,
  compareCatalogFunctions,
  type CatalogImportState,
  type CatalogImportWrites,
} from '@tmt/shared';
import type { Tx } from '../../prisma/prisma.service.js';
import {
  type CatalogChangeRow,
  createdRow,
  functionSubject,
  functionValues,
  sizeSubject,
} from './catalog-change-rows.js';

/** Adds the sizes; returns the history rows and the ids of all sizes. */
export async function writeSizes(tx: Tx, userId: number, sizes: readonly number[]) {
  const audit = { createdById: userId, updatedById: userId };
  await tx.catalogSize.createMany({ data: sizes.map((size) => ({ size, ...audit })) });
  const all = await tx.catalogSize.findMany({ select: { id: true, size: true } });
  const ids = new Map(all.map((s) => [s.size, s.id]));
  const rows = sizes.map((size) => createdRow(sizeSubject({ id: ids.get(size)! }), { size }));
  return { rows, ids };
}

export interface WrittenFunctions {
  rows: CatalogChangeRow[];
  /** Id of an added function by the header it was added for. */
  added: ReadonlyMap<string, number>;
  /** All functions by id, in the order of the lists. */
  names: ReadonlyMap<number, string>;
}

/** Adds the functions and remembers what each header stands for. */
export async function writeFunctions(
  tx: Tx,
  userId: number,
  stored: CatalogImportState['functions'],
  { functions, headers }: Pick<CatalogImportWrites, 'functions' | 'headers'>,
): Promise<WrittenFunctions> {
  const created = await tx.catalogFunction.createManyAndReturn({
    data: functions.map(({ groupName, groupOrder, name, sortOrder }) => ({
      groupName,
      groupOrder,
      name,
      sortOrder,
      nameKey: catalogFunctionKey(groupName, name),
      createdById: userId,
      updatedById: userId,
    })),
  });
  // A header is group and name without case, the same as the key of the function it makes.
  const added = new Map(created.map((f) => [f.nameKey, f.id]));
  await tx.catalogFunctionHeader.deleteMany({
    where: { headerKey: { in: headers.map((h) => h.headerKey) } },
  });
  await tx.catalogFunctionHeader.createMany({
    data: headers.map((h) => ({
      headerKey: h.headerKey,
      functionId: functionOf(h, added),
      ignoredEmpty: h.target === 'ignored' && h.empty,
    })),
  });
  return {
    rows: created.map((f) => createdRow(functionSubject(f), functionValues(f))),
    added,
    names: new Map(
      [...stored, ...created].toSorted(compareCatalogFunctions).map((f) => [f.id, f.name]),
    ),
  };
}

function functionOf(
  header: CatalogImportWrites['headers'][number],
  added: ReadonlyMap<string, number>,
): number | null {
  if (header.target === 'function') return header.functionId;
  return header.target === 'added' ? added.get(header.headerKey)! : null;
}
