import { randomUUID } from 'node:crypto';
import type { Prisma } from '@tmt/database';
import {
  catalogClassCode,
  catalogCodeKey,
  catalogIdsOf,
  catalogSetValues,
  type CatalogHistoryValues,
} from '@tmt/shared';
import { parseDateOnly } from '../common/users/user-refs.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import { DEMO_MODELS, DEMO_SIZES, type DemoModel, type DemoSet } from './demo-catalog.js';
import { seedAppSupport } from './seed-catalog-app-support.js';
import { seedFunctionsAndSpecs } from './seed-catalog-functions.js';
import { seedReviews } from './seed-catalog-reviews.js';
import { seedServerFeatures } from './seed-catalog-server.js';

type Tx = Prisma.TransactionClient;

/** The demo models were listed this long ago, before the first change of their app plan. */
const LISTED_DAYS_AGO = 120;

/** The history row of a new record. */
function created(
  row: Omit<Prisma.CatalogChangeUncheckedCreateInput, 'action' | 'after'>,
  after: CatalogHistoryValues,
): Prisma.CatalogChangeUncheckedCreateInput {
  return { ...row, action: 'created', after: after as Prisma.InputJsonValue };
}

/** The list of sizes; returns their ids by size. */
async function seedSizes(tx: Tx, userId: number): Promise<Map<number, number>> {
  const ids = new Map<number, number>();
  for (const size of DEMO_SIZES) {
    const { id } = await tx.catalogSize.create({
      data: { size, createdById: userId, updatedById: userId },
    });
    ids.set(size, id);
    await tx.catalogChange.create({
      data: created(
        { operationId: randomUUID(), entityType: 'size', entityId: id, userId },
        { size },
      ),
    });
  }
  return ids;
}

/** The sets of one class, each saved as an operation of its own. */
async function seedSets(
  tx: Tx,
  cls: { id: number; modelId: number; modelCode: string },
  sets: readonly DemoSet[],
  userId: number,
): Promise<void> {
  const audit = { createdById: userId, updatedById: userId };
  for (const [i, { validFrom, ...set }] of sets.entries()) {
    // Classes of two models may share a set.
    const { id: configurationId } = await tx.catalogConfiguration.upsert({
      where: { swIndoor_swOutdoor_eepromIndoor_eepromOutdoor: catalogIdsOf(set) },
      create: { ...set, ...audit },
      update: {},
    });
    await tx.catalogClassConfiguration.create({
      data: {
        classId: cls.id,
        configurationId,
        validFrom: parseDateOnly(validFrom),
        validTo: parseDateOnly(sets[i + 1]?.validFrom ?? null),
        ...audit,
      },
    });
    const previous = sets[i - 1];
    await tx.catalogChange.create({
      data: {
        operationId: randomUUID(),
        modelId: cls.modelId,
        modelCode: cls.modelCode,
        classId: cls.id,
        entityType: 'class',
        entityId: cls.id,
        action: 'recorded',
        ...(previous && {
          before: catalogSetValues(previous, previous.validFrom) as Prisma.InputJsonValue,
        }),
        after: catalogSetValues(set, validFrom) as Prisma.InputJsonValue,
        userId,
      },
    });
  }
}

/** One model with its classes, saved as one operation of the history, and then their sets. */
async function seedModel(
  tx: Tx,
  demo: DemoModel,
  sizeIds: ReadonlyMap<number, number>,
  userId: number,
): Promise<void> {
  const { sizes, classStatus, classSets, referenceSize, ...fields } = demo;
  const values = { ...fields, remark: fields.remark ?? null };
  const listedAt = new Date(Date.now() - LISTED_DAYS_AGO * 86_400_000);
  const audit = { createdById: userId, updatedById: userId, createdAt: listedAt };
  const model = await tx.catalogModel.create({
    data: { ...values, codeKey: catalogCodeKey(values.code), ...audit },
  });
  const row = {
    operationId: randomUUID(),
    modelId: model.id,
    modelCode: model.code,
    userId,
    at: listedAt,
  };
  await tx.catalogChange.create({
    data: created({ ...row, entityType: 'model', entityId: model.id }, values),
  });
  const withSets: { id: number; sets: readonly DemoSet[] }[] = [];
  for (const size of sizes) {
    const code = catalogClassCode(model.code, size);
    const marketStatus = classStatus?.[size] ?? null;
    const isReference = size === referenceSize;
    const cls = await tx.catalogClass.create({
      data: {
        modelId: model.id,
        sizeId: sizeIds.get(size)!,
        code,
        codeKey: catalogCodeKey(code),
        marketStatus,
        isReference,
        ...audit,
      },
    });
    await tx.catalogChange.create({
      data: created(
        { ...row, classId: cls.id, entityType: 'class', entityId: cls.id },
        { code, size, marketStatus, ...(isReference && { isReference }) },
      ),
    });
    withSets.push({ id: cls.id, sets: classSets?.[size] ?? [] });
  }
  for (const { id, sets } of withSets)
    await seedSets(tx, { id, modelId: model.id, modelCode: model.code }, sets, userId);
}

/**
 * Demo models, functions, app versions and server features of the product catalog, with their
 * history. The catalog belongs to no project, so one that holds any model, size, function or app
 * version already is left alone; the server features come with the migration and do not count.
 */
export async function seedCatalog(
  prisma: PrismaService,
  userId: number,
  /** Who set the values of the server features. */
  serverTeamId = userId,
): Promise<void> {
  await prisma.db.$transaction(async (tx) => {
    const counts = [
      await tx.catalogSize.count(),
      await tx.catalogModel.count(),
      await tx.catalogFunction.count(),
      await tx.appVersion.count(),
    ];
    if (counts.some((count) => count > 0)) return;
    const sizeIds = await seedSizes(tx, userId);
    for (const demo of DEMO_MODELS) await seedModel(tx, demo, sizeIds, userId);
    await seedFunctionsAndSpecs(tx, userId);
    await seedReviews(tx, userId);
    await seedAppSupport(tx, userId);
    await seedServerFeatures(tx, serverTeamId);
  });
}
