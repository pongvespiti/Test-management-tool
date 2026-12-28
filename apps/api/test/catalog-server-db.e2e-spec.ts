/**
 * What PostgreSQL itself guarantees about server features and their values (migration
 * `catalog_server_features`), whatever the services do. Also the demo values of the seed.
 */
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from '@jest/globals';
import {
  appVersionSortKey,
  serverContext,
  serverShortText,
  serverSummary,
  type CatalogHistoryValues,
} from '@tmt/shared';
import { isUniqueViolation } from '../src/common/errors/prisma-errors.js';
import { dateOnly, parseDateOnly } from '../src/common/users/user-refs.js';
import { DEMO_SERVER_FEATURES } from '../src/scripts/demo-catalog.js';
import { seedCatalog } from '../src/scripts/seed-catalog.js';
import { createTestApp, createUser, truncateAll, type TestApp } from './helpers.js';

let t: TestApp;

beforeAll(async () => {
  t = await createTestApp();
});
afterAll(() => t.close());
beforeEach(() => truncateAll(t.prisma));

/** The error of a write that has to fail. */
const errorOf = (write: Promise<unknown>): Promise<unknown> =>
  write.then(
    () => {
      throw new Error('the database accepted it');
    },
    (e: unknown) => e,
  );

describe('server features in the database', () => {
  const STILL_USED = { code: 'P2003' };
  let modelId: number;
  let classId: number;
  let featureId: number;
  let versionId: number;

  beforeEach(async () => {
    const { db } = t.prisma;
    const size = await db.catalogSize.create({ data: { size: 25 } });
    const model = await db.catalogModel.create({
      data: {
        code: 'ACU**X',
        codeKey: 'ACU**X',
        marketStatus: 'current',
        gen: 'Gen 4',
        classes: { create: { sizeId: size.id, code: 'ACU25X', codeKey: 'ACU25X' } },
      },
      include: { classes: true },
    });
    modelId = model.id;
    classId = model.classes[0]!.id;
    featureId = (await addFeature('air card')).id;
    versionId = (
      await db.appVersion.create({
        data: { name: '1.1', sortKey: '1', targetOn: parseDateOnly('2027-01-20')! },
      })
    ).id;
  });

  const addFeature = (nameKey: string) =>
    t.prisma.db.catalogServerFeature.create({ data: { name: 'Air card', nameKey, sortOrder: 1 } });
  const addValue = (enabled: boolean, fromVersionId: number | null = null, market = '') =>
    t.prisma.db.catalogServerEnablement.create({
      data: { classId, featureId, market, enabled, fromVersionId },
    });

  it('holds one feature per name key', async () => {
    const error = await errorOf(addFeature('air card'));
    expect(isUniqueViolation(error, 'catalog_server_features_name_key_key')).toBe(true);
  });

  it('refuses a version on a value that is off', async () => {
    expect(await errorOf(addValue(false, versionId))).toMatchObject({
      meta: {
        driverAdapterError: {
          cause: {
            code: '23514',
            message: expect.stringContaining('"catalog_server_enablements_version_check"'),
          },
        },
      },
    });
    await addValue(false);
    await addValue(true, null, 'TH');
    await addValue(true, versionId, 'TW');
  });

  it('holds one value per class, feature and market; all markets are one of them', async () => {
    await addValue(true);
    await addValue(false, null, 'TW');
    for (const market of ['', 'TW']) {
      const error = await errorOf(addValue(true, null, market));
      expect(
        isUniqueViolation(error, 'catalog_server_enablements_class_id_feature_id_market_key'),
      ).toBe(true);
    }
  });

  it('keeps a feature and a version that a value names', async () => {
    const { db } = t.prisma;
    await addValue(true, versionId);
    expect(
      await errorOf(db.catalogServerFeature.delete({ where: { id: featureId } })),
    ).toMatchObject(STILL_USED);
    expect(await errorOf(db.appVersion.delete({ where: { id: versionId } }))).toMatchObject(
      STILL_USED,
    );
  });

  it('values go with their class, and the history stays', async () => {
    const { db } = t.prisma;
    await addValue(true);
    await db.catalogChange.create({
      data: {
        operationId: randomUUID(),
        modelId,
        modelCode: 'ACU**X',
        classId,
        entityType: 'server_value',
        entityId: featureId,
        action: 'created',
      },
    });
    await db.catalogClass.delete({ where: { id: classId } });
    expect(await db.catalogServerEnablement.count()).toBe(0);
    expect(await db.catalogChange.findMany()).toEqual([
      expect.objectContaining({ modelId, classId: null, modelCode: 'ACU**X', entityId: featureId }),
    ]);
  });
});

describe('demo server features of the seed', () => {
  let userId: number;
  let serverId: number;

  beforeEach(async () => {
    userId = (await createUser(t.prisma, 'demo.lead')).id;
    serverId = (await createUser(t.prisma, 'demo.server', { isServerTeam: true })).id;
  });

  /** Each model with the short text of its features, in their order. */
  async function states() {
    const { db } = t.prisma;
    const versions = (await db.appVersion.findMany()).map((v) => ({
      id: v.id,
      name: v.name,
      targetOn: dateOnly(v.targetOn)!,
      releasedOn: dateOnly(v.releasedOn),
      retired: false,
    }));
    const features = await db.catalogServerFeature.findMany({ orderBy: { sortOrder: 'asc' } });
    const models = await db.catalogModel.findMany({
      include: { classes: { include: { size: true, serverValues: true } } },
      orderBy: { code: 'asc' },
    });
    return models.map((m) => {
      const model = {
        markets: m.markets,
        classes: m.classes.map((c) => ({
          id: c.id,
          code: c.code,
          size: c.size.size,
          retiredAt: null,
        })),
      };
      const values = m.classes
        .flatMap((c) => c.serverValues)
        .map((v) => ({
          ...v,
          version: versions.find((version) => version.id === v.fromVersionId) ?? null,
        }));
      const texts = features.map((f) => {
        const summary = serverSummary(model, f.id, values, serverContext(versions));
        const text = serverShortText(summary);
        const names =
          text.kind === 'versions'
            ? text.versions.map((v) => v.name).join(', ')
            : text.kind === 'range'
              ? `${text.first.name} to ${text.last.name}`
              : text.kind === 'markets'
                ? text.markets.join(', ')
                : text.kind === 'on_some'
                  ? `on, ${text.version.name}`
                  : text.kind === 'classes'
                    ? `${text.on}/${text.total}`
                    : text.kind;
        const { state } = summary;
        const mixed = state.kind === 'not_recorded' && state.off ? ', some off' : '';
        return `${names}${mixed}${summary.tone === 'planned' ? ' (planned)' : ''}`;
      });
      return [m.code, ...texts];
    });
  }

  it('shows every state', async () => {
    await seedCatalog(t.prisma, userId, serverId);
    expect(await states()).toEqual([
      ['ACK**A', '0.9 to 1.1 (planned)', '1.1, 1.2 (planned)', 'not_recorded', 'on, 1.1 (planned)'],
      ['ACK**D', '1.0, 1.1 (planned)', 'TH (planned)', 'not_recorded, some off', 'on'],
      ['ACL**C', 'not_recorded', 'not_recorded', 'not_recorded', 'not_recorded'],
      ['ACN**F', '1.1 (planned)', 'not_recorded', 'not_recorded', 'not_recorded'],
      ['ACP**G', 'no_classes', 'no_classes', 'no_classes', 'no_classes'],
      ['ACQ**H', 'some_markets', 'not_recorded', 'not_recorded, some off', 'not_recorded'],
      ['ACR**J', 'off', 'not_recorded', 'not_recorded', 'not_recorded'],
      ['ACU**X', '1.0', '2/4 (planned)', 'off', 'not_recorded'],
    ]);
  });

  it('every value is what its newest history row says, by the server team', async () => {
    const { db } = t.prisma;
    await seedCatalog(t.prisma, userId, serverId);
    const rows = await db.catalogChange.findMany({
      where: { entityType: 'server_value' },
      orderBy: [{ at: 'desc' }, { id: 'desc' }],
    });
    expect(new Set(rows.map((r) => r.userId))).toEqual(new Set([serverId]));
    expect(new Set(rows.map((r) => r.action))).toEqual(new Set(['created', 'updated', 'deleted']));
    const newest = new Map<string, (typeof rows)[number]>();
    for (const row of rows) {
      const { market } = (row.after ?? row.before) as CatalogHistoryValues;
      const key = `${row.classId}:${row.entityId}:${market}`;
      if (!newest.has(key)) newest.set(key, row);
    }
    const values = await db.catalogServerEnablement.findMany({ include: { fromVersion: true } });
    expect(values).toHaveLength([...newest.values()].filter((r) => r.after !== null).length);
    for (const v of values) {
      const row = newest.get(`${v.classId}:${v.featureId}:${v.market}`)!;
      expect(row.at).toEqual(v.updatedAt);
      expect(row.after).toMatchObject({
        enabled: v.enabled,
        fromVersion: v.fromVersion && {
          id: v.fromVersion.id,
          name: v.fromVersion.name,
          sortKey: appVersionSortKey(v.fromVersion.name),
        },
      });
    }
  });

  it('finds the features of the migration by their key and adds what is missing', async () => {
    const { db } = t.prisma;
    const own = await db.catalogServerFeature.create({
      data: { name: 'AIR card', nameKey: 'air card', sortOrder: 7 },
    });
    await seedCatalog(t.prisma, userId, serverId);
    const features = await db.catalogServerFeature.findMany({ orderBy: { sortOrder: 'asc' } });
    expect(features.map((f) => [f.name, f.sortOrder])).toEqual([
      ['AIR card', 7],
      ['Energy monitoring', 8],
      ['GPS Interlock', 9],
      ['Service linkage', 10],
    ]);
    expect(features[0]!.id).toBe(own.id);
    expect(features).toHaveLength(DEMO_SERVER_FEATURES.length);
    expect(await db.catalogModel.count()).toBeGreaterThan(0);
  });
});
