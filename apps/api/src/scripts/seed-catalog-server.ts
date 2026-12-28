/**
 * Demo server features and their values, with their history. Every change goes through the rules of
 * @tmt/shared, so the demo cannot hold what the API would refuse.
 */
import { randomUUID } from 'node:crypto';
import type { AppVersion, Prisma } from '@tmt/database';
import {
  CATALOG_ALL_MARKETS,
  catalogCodeKey,
  nextServerFeatureOrder,
  serverFeatureHistoryValues,
  serverFeatureKey,
  serverValueAction,
  serverValueHistoryValues,
  type CatalogHistoryValues,
} from '@tmt/shared';
import {
  DEMO_SERVER_FEATURES,
  DEMO_SERVER_SAVES,
  type DemoServerSave,
  type DemoServerValue,
} from './demo-catalog.js';

type Tx = Prisma.TransactionClient;
type Feature = { id: number; name: string };

const json = (values: CatalogHistoryValues | null) =>
  values === null ? undefined : (values as Prisma.InputJsonValue);

/** The features by name; the migration made them, unless the database was emptied since. */
async function ensureFeatures(tx: Tx, userId: number): Promise<Map<string, Feature>> {
  const features = new Map<string, Feature>();
  for (const demo of DEMO_SERVER_FEATURES) {
    const nameKey = serverFeatureKey(demo.name);
    let feature: Feature | null = await tx.catalogServerFeature.findUnique({ where: { nameKey } });
    if (!feature) {
      const sortOrder = nextServerFeatureOrder(await tx.catalogServerFeature.findMany());
      feature = await tx.catalogServerFeature.create({
        data: { ...demo, nameKey, sortOrder, createdById: userId, updatedById: userId },
      });
      await tx.catalogChange.create({
        data: {
          operationId: randomUUID(),
          entityType: 'server_feature',
          entityId: feature.id,
          action: 'created',
          after: json(serverFeatureHistoryValues(demo)),
          userId,
        },
      });
    }
    features.set(demo.name, feature);
  }
  return features;
}

/** A demo value as the API takes it, with the version it names. */
function valueOf(value: DemoServerValue, versions: ReadonlyMap<string, AppVersion>) {
  if (value === 'off' || value === 'clear') return { change: { state: value }, version: null };
  const name = value === 'every version' ? null : value.replace('from ', '');
  const version = name === null ? null : versions.get(name);
  if (version === undefined) throw new Error(`Demo server value names no version: ${value}`);
  return { change: { state: 'on' as const, fromVersionId: version?.id ?? null }, version };
}

/** One save: one operation of the history, with a row per value that changes. */
async function seedSave(
  tx: Tx,
  { code, values, days, reason }: DemoServerSave,
  feature: Feature,
  versions: ReadonlyMap<string, AppVersion>,
  userId: number,
): Promise<void> {
  const model = await tx.catalogModel.findUniqueOrThrow({
    where: { codeKey: catalogCodeKey(code) },
    include: { classes: { include: { size: true }, orderBy: { size: { size: 'asc' } } } },
  });
  const operationId = randomUUID();
  const at = new Date(Date.now() + days * 86_400_000);
  for (const { sizes, market = CATALOG_ALL_MARKETS, value } of values) {
    if (market !== CATALOG_ALL_MARKETS && !model.markets.includes(market)) {
      throw new Error(`Demo server value of ${code}: the model has no market ${market}`);
    }
    const { change, version } = valueOf(value, versions);
    for (const cls of model.classes.filter((c) => !sizes || sizes.includes(c.size.size))) {
      const key = { classId: cls.id, featureId: feature.id, market };
      const stored = await tx.catalogServerEnablement.findUnique({
        where: { classId_featureId_market: key },
        include: { fromVersion: true },
      });
      const action = serverValueAction(
        stored && { enabled: stored.enabled, versionId: stored.fromVersionId },
        change,
      );
      if (!action) throw new Error(`Demo server value of ${cls.code} changes nothing`);
      const data = {
        enabled: change.state === 'on',
        fromVersionId: version?.id ?? null,
        updatedById: userId,
        updatedAt: at,
      };
      const about = { featureName: feature.name, size: cls.size.size, market };
      await tx.catalogChange.create({
        data: {
          operationId,
          modelId: model.id,
          modelCode: model.code,
          classId: cls.id,
          entityType: 'server_value',
          entityId: feature.id,
          action,
          before: json(
            serverValueHistoryValues(
              about,
              stored && { enabled: stored.enabled, version: stored.fromVersion },
            ),
          ),
          after: json(
            serverValueHistoryValues(
              about,
              change.state === 'clear' ? null : { enabled: data.enabled, version },
            ),
          ),
          reason,
          userId,
          at,
        },
      });
      if (change.state === 'clear') {
        await tx.catalogServerEnablement.delete({ where: { classId_featureId_market: key } });
      } else {
        await tx.catalogServerEnablement.upsert({
          where: { classId_featureId_market: key },
          create: { ...key, ...data, createdById: userId, createdAt: at },
          update: data,
        });
      }
    }
  }
}

/** Demo server features; call it when the demo models and app versions are there. */
export async function seedServerFeatures(tx: Tx, userId: number): Promise<void> {
  const features = await ensureFeatures(tx, userId);
  const versions = new Map((await tx.appVersion.findMany()).map((v) => [v.name, v]));
  for (const save of DEMO_SERVER_SAVES) {
    await seedSave(tx, save, features.get(save.feature)!, versions, userId);
  }
}
