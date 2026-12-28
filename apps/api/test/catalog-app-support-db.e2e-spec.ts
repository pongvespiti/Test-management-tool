/**
 * What PostgreSQL itself guarantees about app versions and app support (migration
 * `catalog_app_support`), whatever the services do. Also the demo versions of the seed.
 */
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from '@jest/globals';
import type { CatalogAppStatus } from '@tmt/database';
import {
  appSupportHistoryWords,
  appVersionSortKey,
  type CatalogHistoryEntryDTO,
} from '@tmt/shared';
import { dateOnly, parseDateOnly } from '../src/common/users/user-refs.js';
import { isUniqueViolation } from '../src/common/errors/prisma-errors.js';
import { linkDemoRelease } from '../src/scripts/seed-catalog-app-support.js';
import { seedCatalog } from '../src/scripts/seed-catalog.js';
import { createProject, createTestApp, createUser, truncateAll, type TestApp } from './helpers.js';

let t: TestApp;
let modelId: number;
let versionId: number;
let otherVersionId: number;

const addVersion = (name: string) =>
  t.prisma.db.appVersion.create({
    data: { name, sortKey: appVersionSortKey(name), targetOn: parseDateOnly('2027-01-20')! },
  });
const addSupport = (
  status: CatalogAppStatus,
  sinceVersionId: number | null = null,
  plannedVersionId: number | null = null,
) =>
  t.prisma.db.catalogAppSupport.create({
    data: { modelId, status, sinceVersionId, plannedVersionId },
  });
/** The error of a write that has to fail. */
const errorOf = (write: Promise<unknown>): Promise<unknown> =>
  write.then(
    () => {
      throw new Error('the database accepted it');
    },
    (e: unknown) => e,
  );
const CHECK = {
  meta: {
    driverAdapterError: {
      cause: {
        code: '23514',
        message: expect.stringContaining('"catalog_app_supports_version_check"'),
      },
    },
  },
};
const STILL_USED = { code: 'P2003' };

beforeAll(async () => {
  t = await createTestApp();
});
afterAll(async () => {
  await t.close();
});

beforeEach(async () => {
  await truncateAll(t.prisma);
  const model = await t.prisma.db.catalogModel.create({
    data: { code: 'ACU**X', codeKey: 'ACU**X', marketStatus: 'current', gen: 'Gen 4' },
  });
  modelId = model.id;
  versionId = (await addVersion('1.1')).id;
  otherVersionId = (await addVersion('1.2')).id;
});

describe('app versions in the database', () => {
  it('holds one version per sort key', async () => {
    const error = await errorOf(addVersion('1.1.0'));
    expect(isUniqueViolation(error, 'app_versions_sort_key_key')).toBe(true);
  });

  it('keeps a version that a model or a release uses', async () => {
    const { db } = t.prisma;
    const remove = () => db.appVersion.delete({ where: { id: versionId } });

    await addSupport('supported', versionId);
    expect(await errorOf(remove())).toMatchObject(STILL_USED);
    await db.catalogAppSupport.update({
      where: { modelId },
      data: { status: 'planned', sinceVersionId: null, plannedVersionId: versionId },
    });
    expect(await errorOf(remove())).toMatchObject(STILL_USED);
    await db.catalogAppSupport.delete({ where: { modelId } });

    const project = await createProject(t.prisma, 'APP', []);
    await db.release.create({
      data: { projectId: project.id, name: 'v1.1', appVersionId: versionId },
    });
    expect(await errorOf(remove())).toMatchObject(STILL_USED);
    await db.release.deleteMany();
    await remove();
  });
});

describe('the app support of a model in the database', () => {
  it('names the version that its status needs, and no other', async () => {
    const versions = [null, versionId];
    const accepted: string[] = [];
    for (const status of ['supported', 'planned', 'not_planned'] as const) {
      for (const since of versions) {
        for (const planned of versions) {
          const write = addSupport(status, since, planned);
          if (
            await write.then(
              () => true,
              () => false,
            )
          ) {
            accepted.push(`${status} ${since !== null} ${planned !== null}`);
            await t.prisma.db.catalogAppSupport.delete({ where: { modelId } });
          }
        }
      }
    }
    expect(accepted).toEqual([
      'supported true false',
      'planned false true',
      'not_planned false false',
    ]);
    expect(await errorOf(addSupport('planned', otherVersionId))).toMatchObject(CHECK);
  });

  it('is one row per model', async () => {
    await addSupport('not_planned');
    const error = await errorOf(addSupport('planned', null, versionId));
    expect(isUniqueViolation(error, 'catalog_app_supports_model_id_key')).toBe(true);
  });

  it('goes with its model, and its history stays', async () => {
    const { db } = t.prisma;
    await addSupport('not_planned');
    await db.catalogChange.create({
      data: {
        operationId: randomUUID(),
        modelId,
        modelCode: 'ACU**X',
        entityType: 'app_support',
        entityId: modelId,
        action: 'created',
      },
    });
    await db.catalogModel.delete({ where: { id: modelId } });
    expect(await db.catalogAppSupport.count()).toBe(0);
    expect(await db.catalogChange.findMany()).toEqual([
      expect.objectContaining({ modelId: null, modelCode: 'ACU**X', entityId: modelId }),
    ]);
  });
});

describe('demo app plan of the seed', () => {
  let userId: number;

  beforeEach(async () => {
    await truncateAll(t.prisma);
    userId = (await createUser(t.prisma, 'demo.lead')).id;
  });

  it('has released and coming versions and models of every status', async () => {
    const { db } = t.prisma;
    await seedCatalog(t.prisma, userId);

    const versions = await db.appVersion.findMany({ orderBy: { sortKey: 'asc' } });
    expect(versions.map((v) => [v.name, v.releasedOn !== null])).toEqual([
      ['0.9', true],
      ['1.0', true],
      ['1.1', false],
      ['1.2', false],
    ]);
    const models = await db.catalogModel.findMany({
      include: { appSupport: { include: { sinceVersion: true, plannedVersion: true } } },
      orderBy: { code: 'asc' },
    });
    expect(
      models.map(({ code, appSupport: s }) => [
        code,
        s?.status ?? null,
        (s?.sinceVersion ?? s?.plannedVersion)?.name ?? null,
      ]),
    ).toEqual([
      ['ACK**A', 'supported', '0.9'],
      ['ACK**D', 'supported', '1.0'],
      ['ACL**C', 'not_planned', null],
      ['ACN**F', null, null],
      ['ACP**G', null, null],
      ['ACQ**H', null, null],
      ['ACR**J', 'planned', '1.0'],
      ['ACU**X', 'planned', '1.1'],
    ]);
  });

  it('tells the story of every change, the plan made before the release', async () => {
    const { db } = t.prisma;
    await seedCatalog(t.prisma, userId);

    const rows = await db.catalogChange.findMany({
      where: { entityType: 'app_support' },
      orderBy: [{ at: 'asc' }, { id: 'asc' }],
    });
    const entries = rows.map((r) => ({
      ...r,
      at: r.at.toISOString(),
    })) as unknown as CatalogHistoryEntryDTO[];
    const words = appSupportHistoryWords(entries);
    expect(rows.filter((r) => r.modelCode === 'ACU**X').map((r) => words.get(r.id))).toEqual([
      'set_not_planned',
      'first_plan',
      'moved_later',
      'moved_earlier',
    ]);
    const released = await db.appVersion.findUniqueOrThrow({
      where: { sortKey: appVersionSortKey('1.0') },
    });
    const firstPlan = rows.find((r) => r.modelCode === 'ACK**D')!;
    expect(dateOnly(firstPlan.at)! < dateOnly(released.releasedOn)!).toBe(true);
  });

  it('links the demo release of a released version and leaves the next one', async () => {
    const { db } = t.prisma;
    await seedCatalog(t.prisma, userId);
    const project = await createProject(t.prisma, 'DEMO', []);
    for (const name of ['v1.0', 'v1.1']) {
      await db.release.create({ data: { projectId: project.id, name } });
    }
    await linkDemoRelease(t.prisma, project.id);
    const releases = await db.release.findMany({
      include: { appVersion: true },
      orderBy: { name: 'asc' },
    });
    expect(releases.map((r) => [r.name, r.appVersion?.name ?? null])).toEqual([
      ['v1.0', '1.0'],
      ['v1.1', null],
    ]);
  });

  it('leaves a catalog with data alone, also one that only has a version', async () => {
    const { db } = t.prisma;
    await addVersion('2.0');
    await seedCatalog(t.prisma, userId);
    expect(await db.appVersion.count()).toBe(1);
    expect(await db.catalogModel.count()).toBe(0);

    const project = await createProject(t.prisma, 'DEMO', []);
    await db.release.create({ data: { projectId: project.id, name: 'v1.0' } });
    await linkDemoRelease(t.prisma, project.id);
    expect((await db.release.findFirstOrThrow()).appVersionId).toBeNull();
  });
});
