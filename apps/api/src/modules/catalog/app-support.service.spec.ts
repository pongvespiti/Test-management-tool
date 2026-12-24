import { beforeEach, describe, expect, it } from '@jest/globals';
import type { SetAppSupportInput } from '@tmt/shared';
import {
  appSupportRow,
  appVersionRow,
  catalogHistoryMock,
  catalogModelRow,
  supportModelRow,
} from '../../../test/unit/catalog-fixtures.js';
import { authUser } from '../../../test/unit/fixtures.js';
import { createPrismaMock, type PrismaMock } from '../../../test/unit/prisma-mock.js';
import { AppSupportService } from './app-support.service.js';

describe('AppSupportService', () => {
  const me = authUser();
  const v11 = appVersionRow(11, '1.1');
  const v12 = appVersionRow(12, '1.2');
  const stamp = appSupportRow(1, 'planned', v11).updatedAt.toISOString();
  /** Model 1 is planned for 1.1, model 2 is Not set. */
  const models = () => [supportModelRow(1, appSupportRow(1, 'planned', v11)), supportModelRow(2)];
  const seen = [
    { modelId: 2, updatedAt: null },
    { modelId: 1, updatedAt: stamp },
  ];
  let mock: PrismaMock;
  let service: AppSupportService;
  let changes: ReturnType<typeof catalogHistoryMock>;

  const stored = (rows = models()) => {
    mock.db.catalogModel.findMany
      .mockResolvedValueOnce(rows as never)
      .mockResolvedValueOnce([catalogModelRow()]);
  };
  const save = (input: Partial<SetAppSupportInput> = {}) =>
    service.save(me, { models: seen, status: 'planned', versionId: 12, reason: 'Late', ...input });
  const writes = () => [
    ...mock.db.catalogAppSupport.createMany.mock.calls,
    ...mock.db.catalogAppSupport.updateMany.mock.calls,
    ...mock.db.catalogAppSupport.deleteMany.mock.calls,
  ];

  beforeEach(() => {
    mock = createPrismaMock();
    changes = catalogHistoryMock();
    service = new AppSupportService(mock.prisma, changes.history);
    mock.db.appVersion.findUnique.mockResolvedValue(v12);
    mock.db.catalogChange.findMany.mockResolvedValue([]);
  });

  it('locks the app versions, then the models by id', async () => {
    stored();
    await save();
    expect(mock.db.$executeRaw.mock.invocationCallOrder[0]).toBeLessThan(
      mock.db.$queryRaw.mock.invocationCallOrder[0]!,
    );
    const [sql] = mock.db.$executeRaw.mock.calls[0]!;
    expect((sql as TemplateStringsArray).join('')).toContain('catalog_app_versions');
    expect(mock.db.catalogModel.findMany.mock.calls[0]![0]!.where).toEqual({ id: { in: [1, 2] } });
  });

  it('writes the records of all models and one history row for each', async () => {
    stored();
    await expect(save()).resolves.toMatchObject([{ id: 1 }]);
    const data = {
      status: 'planned',
      sinceVersionId: null,
      plannedVersionId: 12,
      updatedById: 1,
    };
    expect(mock.db.catalogAppSupport.updateMany.mock.calls[0]![0]).toEqual({
      where: { modelId: { in: [1] } },
      data,
    });
    expect(mock.db.catalogAppSupport.createMany.mock.calls[0]![0]!.data).toEqual([
      { modelId: 2, createdById: 1, ...data },
    ]);
    // The model itself is not written: its updatedAt stays.
    expect(mock.db.catalogModel.update).not.toHaveBeenCalled();
    const { summary, rows } = changes.recorded();
    expect(summary).toBe('Changed the app support of 2 models');
    const to = {
      status: 'planned',
      appVersion: { id: 12, name: '1.2', sortKey: '0001.0002.0000.0000' },
    };
    expect(rows.map((r) => [r.entityId, r.action, r.before, r.after, r.reason])).toEqual([
      [
        1,
        'updated',
        { status: 'planned', appVersion: { id: 11, name: '1.1', sortKey: '0001.0001.0000.0000' } },
        to,
        'Late',
      ],
      [2, 'created', null, to, 'Late'],
    ]);
  });

  it('removes the records for Not set, only of models that have one', async () => {
    stored();
    await save({ status: 'not_set', versionId: null });
    expect(mock.db.catalogAppSupport.deleteMany.mock.calls[0]![0]).toEqual({
      where: { modelId: { in: [1] } },
    });
    expect(changes.recorded().rows.map((r) => [r.entityId, r.action, r.after])).toEqual([
      [1, 'deleted', null],
    ]);
  });

  it('writes nothing when every model is at the target', async () => {
    stored([supportModelRow(1, appSupportRow(1, 'planned', v11))]);
    mock.db.appVersion.findUnique.mockResolvedValue(v11);
    await save({ models: [seen[1]!], versionId: 11 });
    expect(writes()).toEqual([]);
    expect(changes.recordChange).not.toHaveBeenCalled();
  });

  it.each([
    ['CATALOG_MODEL_NOT_FOUND', () => models().slice(0, 1), {}],
    ['CATALOG_CHANGED', models, { models: [seen[0]!, { modelId: 1, updatedAt: null }] }],
    [
      'CATALOG_MODEL_RETIRED',
      () => [models()[0]!, supportModelRow(2, null, { retiredAt: new Date() })],
      {},
    ],
    ['CATALOG_REASON_REQUIRED', models, { reason: undefined }],
  ])('refuses with %s and writes nothing', async (code, rows, input) => {
    stored(rows());
    await expect(save(input)).rejects.toMatchObject({ code });
    expect(writes()).toEqual([]);
    expect(changes.recordChange).not.toHaveBeenCalled();
  });

  it('refuses a version that does not exist before it looks at who is stale', async () => {
    stored();
    mock.db.appVersion.findUnique.mockResolvedValue(null);
    await expect(
      save({ models: [{ modelId: 1, updatedAt: null }, seen[0]!] }),
    ).rejects.toMatchObject({ status: 422, code: 'BAD_APP_VERSION' });
  });

  it('names who changed each stale model, from the newest history row', async () => {
    stored();
    const bob = { id: 2, username: 'bob', displayName: 'Bob' };
    const at = new Date('2026-02-01T10:00:00.000Z');
    mock.db.catalogChange.findMany.mockResolvedValue([{ entityId: 1, at, user: bob }] as never);
    await expect(
      save({ models: [seen[0]!, { modelId: 1, updatedAt: null }] }),
    ).rejects.toMatchObject({
      status: 409,
      details: {
        changedBy: bob,
        changedAt: at.toISOString(),
        appSupports: [{ modelId: 1, code: 'ACU**1', changedBy: bob, changedAt: at.toISOString() }],
      },
    });
  });
});
