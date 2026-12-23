import { randomUUID } from 'node:crypto';
import type { Prisma } from '@tmt/database';
import { catalogCodeKey, catalogReviewValues, type CatalogHistoryPoint } from '@tmt/shared';
import { DEMO_REVIEWS, type DemoChangePoint } from './demo-catalog.js';

type Tx = Prisma.TransactionClient;

type FunctionIds = ReadonlyMap<string, number>;

/** The points of one set, stored; returns them as the history keeps them. */
async function seedPoints(
  tx: Tx,
  configurationId: number,
  points: readonly DemoChangePoint[],
  functionIds: FunctionIds,
  by: { userId: number; at: Date },
): Promise<CatalogHistoryPoint[]> {
  const stored: CatalogHistoryPoint[] = [];
  for (const [i, { text, decision, reason, functions }] of points.entries()) {
    const touched = functions.map(({ name, controlPaths }) => ({
      functionId: functionIds.get(name)!,
      name,
      controlPaths: [...controlPaths],
    }));
    await tx.catalogChangePoint.create({
      data: {
        configurationId,
        text,
        decision,
        reason,
        sortOrder: i + 1,
        decidedById: by.userId,
        decidedAt: by.at,
        createdById: by.userId,
        updatedById: by.userId,
        functions: {
          create: touched.flatMap(({ functionId, controlPaths }) =>
            controlPaths.map((controlPath) => ({ functionId, controlPath })),
          ),
        },
      },
    });
    stored.push({ text, decision, reason, functions: touched });
  }
  return stored;
}

/** Changes the current set of a class to Final, with one history row per class that has it. */
async function seedReview(
  tx: Tx,
  { classCode, points }: (typeof DEMO_REVIEWS)[number],
  functionIds: FunctionIds,
  userId: number,
): Promise<void> {
  const at = new Date();
  const { configuration: set } = await tx.catalogClassConfiguration.findFirstOrThrow({
    where: { class: { codeKey: catalogCodeKey(classCode) }, validTo: null },
    include: { configuration: true },
  });
  const stored = await seedPoints(tx, set.id, points, functionIds, { userId, at });
  const final = await tx.catalogConfiguration.update({
    where: { id: set.id },
    data: { label: 'final', finalisedAt: at, finalisedById: userId, updatedById: userId },
  });
  const classes = await tx.catalogClass.findMany({
    where: { periods: { some: { configurationId: set.id } } },
    include: { model: { select: { code: true } } },
    orderBy: { code: 'asc' },
  });
  const operationId = randomUUID();
  await tx.catalogChange.createMany({
    data: classes.map((cls) => ({
      operationId,
      modelId: cls.modelId,
      modelCode: cls.model.code,
      classId: cls.id,
      entityType: 'configuration' as const,
      entityId: set.id,
      action: 'finalised' as const,
      before: catalogReviewValues(set, null) as unknown as Prisma.InputJsonValue,
      after: catalogReviewValues(final, stored) as unknown as Prisma.InputJsonValue,
      userId,
      at,
    })),
  });
}

/** Demo sets that went from Develop to Final; call it when the sets and functions are there. */
export async function seedReviews(tx: Tx, userId: number): Promise<void> {
  const functions = await tx.catalogFunction.findMany({ select: { id: true, name: true } });
  const functionIds = new Map(functions.map(({ id, name }) => [name, id]));
  for (const review of DEMO_REVIEWS) await seedReview(tx, review, functionIds, userId);
}
