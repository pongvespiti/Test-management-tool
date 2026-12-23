import { randomUUID } from 'node:crypto';
import type { Prisma } from '@tmt/database';
import {
  CATALOG_CONTROL_PATHS,
  catalogFunctionKey,
  type CatalogHistoryCell,
  type CatalogHistoryValues,
} from '@tmt/shared';
import { DEMO_FUNCTION_GROUPS, DEMO_SPEC_MODELS, type DemoFunction } from './demo-catalog.js';

type Tx = Prisma.TransactionClient;

type SeededFunction = DemoFunction & { id: number };

/** The list of functions, each with its history row. */
async function seedFunctions(tx: Tx, userId: number): Promise<SeededFunction[]> {
  const audit = { createdById: userId, updatedById: userId };
  const seeded: SeededFunction[] = [];
  for (const [g, { groupName, functions }] of DEMO_FUNCTION_GROUPS.entries()) {
    for (const [i, demo] of functions.entries()) {
      const values = { name: demo.name, nameTh: demo.nameTh ?? null, groupName };
      const { id } = await tx.catalogFunction.create({
        data: {
          ...values,
          groupOrder: g + 1,
          sortOrder: i + 1,
          nameKey: catalogFunctionKey(groupName, demo.name),
          ...audit,
        },
      });
      await tx.catalogChange.create({
        data: {
          operationId: randomUUID(),
          entityType: 'function',
          entityId: id,
          action: 'created',
          after: values satisfies CatalogHistoryValues,
          userId,
        },
      });
      seeded.push({ ...demo, id });
    }
  }
  return seeded;
}

/** The spec of one model, saved as one change from "not known". */
async function seedSpecs(
  tx: Tx,
  model: { id: number; code: string },
  functions: readonly SeededFunction[],
  userId: number,
): Promise<void> {
  const cells: CatalogHistoryCell[] = functions.flatMap(({ id, name, spec, modelSpec }) =>
    CATALOG_CONTROL_PATHS.map((controlPath, i) => ({
      functionId: id,
      name,
      controlPath,
      value: (modelSpec?.[model.code] ?? spec)[i]!,
    })).filter((cell) => cell.value !== 'unknown'),
  );
  await tx.catalogSpec.createMany({
    data: cells.map(({ functionId, controlPath, value }) => ({
      modelId: model.id,
      functionId,
      controlPath,
      value,
      createdById: userId,
      updatedById: userId,
    })),
  });
  const before = cells.map((cell) => ({ ...cell, value: 'unknown' as const }));
  await tx.catalogChange.create({
    data: {
      operationId: randomUUID(),
      modelId: model.id,
      modelCode: model.code,
      entityType: 'spec',
      entityId: model.id,
      action: 'updated',
      before: { cells: before } as unknown as Prisma.InputJsonValue,
      after: { cells } as unknown as Prisma.InputJsonValue,
      userId,
    },
  });
}

/** Demo functions and the spec of some of the seeded models. */
export async function seedFunctionsAndSpecs(tx: Tx, userId: number): Promise<void> {
  const functions = await seedFunctions(tx, userId);
  const models = await tx.catalogModel.findMany({
    where: { code: { in: [...DEMO_SPEC_MODELS] } },
    orderBy: { code: 'asc' },
  });
  for (const model of models) await seedSpecs(tx, model, functions, userId);
}
