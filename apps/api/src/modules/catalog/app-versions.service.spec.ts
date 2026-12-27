import { beforeEach, describe, expect, it } from '@jest/globals';
import { appVersionRow, catalogHistoryMock } from '../../../test/unit/catalog-fixtures.js';
import { authUser } from '../../../test/unit/fixtures.js';
import { createPrismaMock, type PrismaMock } from '../../../test/unit/prisma-mock.js';
import { AppVersionsService } from './app-versions.service.js';

describe('AppVersionsService', () => {
  const me = authUser();
  const model = (id: number, retired = false) => ({
    model: { id, code: `ACU**${id}`, retiredAt: retired ? new Date() : null },
  });
  const released = new Date('2026-01-10T00:00:00.000Z');
  let mock: PrismaMock;
  let service: AppVersionsService;
  let changes: ReturnType<typeof catalogHistoryMock>;

  const stored = (...rows: (ReturnType<typeof appVersionRow> | null)[]) => {
    for (const row of rows) mock.db.appVersion.findUnique.mockResolvedValueOnce(row);
  };
  const updatedAt = appVersionRow(1, '1.1').updatedAt.toISOString();

  beforeEach(() => {
    mock = createPrismaMock();
    changes = catalogHistoryMock();
    service = new AppVersionsService(mock.prisma, changes.history);
  });

  it('lists in version order and counts the models in use apart from all that use it', async () => {
    mock.db.appVersion.findMany.mockResolvedValue([
      appVersionRow(1, '1.1', {
        sinceSupports: [model(1), model(2, true)],
        _count: { releases: 3 },
      }),
      appVersionRow(2, '1.2', { plannedSupports: [model(3, true)] }),
    ]);
    await expect(service.list()).resolves.toMatchObject([
      { name: '1.1', supportedModels: 1, plannedModels: 0, releases: 3, used: true },
      { name: '1.2', supportedModels: 0, plannedModels: 0, releases: 0, used: true },
    ]);
    expect(mock.db.appVersion.findMany.mock.calls[0]![0]!.orderBy).toEqual({ sortKey: 'asc' });
  });

  it('answers 404 for a version that is not there', async () => {
    stored(null, null, null);
    const notFound = { status: 404, code: 'CATALOG_VERSION_NOT_FOUND' };
    await expect(service.update(me, 9, { updatedAt, note: 'x' })).rejects.toMatchObject(notFound);
    await expect(service.setRetired(me, 9, true)).rejects.toMatchObject(notFound);
    await expect(service.remove(me, 9)).rejects.toMatchObject(notFound);
  });

  it('names the version that has the key already', async () => {
    stored(appVersionRow(4, '1.1', { retiredAt: new Date() }));
    await expect(
      service.create(me, { name: '1.1.0', targetOn: '2027-01-20', releasedOn: null }),
    ).rejects.toMatchObject({
      code: 'CATALOG_VERSION_TAKEN',
      details: { id: 4, name: '1.1', retired: true },
    });
    expect(mock.db.appVersion.findUnique.mock.calls[0]![0].where).toEqual({
      sortKey: '0001.0001.0000.0000',
    });
    expect(mock.db.appVersion.create).not.toHaveBeenCalled();
  });

  it.each([
    ['CATALOG_CHANGED', {}, { updatedAt: '2026-01-01T00:00:00.000Z', note: 'x' }],
    ['CATALOG_VERSION_RETIRED', { retiredAt: new Date() }, { updatedAt, note: 'x' }],
    [
      'CATALOG_VERSION_SUPPORTED',
      { releasedOn: released, sinceSupports: [model(1, true)] },
      { updatedAt, releasedOn: null },
    ],
  ])('refuses a change with %s', async (code, row, input) => {
    stored(appVersionRow(1, '1.1', row));
    await expect(service.update(me, 1, input)).rejects.toMatchObject({ code });
    expect(mock.db.appVersion.update).not.toHaveBeenCalled();
    expect(changes.recordChange).not.toHaveBeenCalled();
  });

  it.each([
    ['not released', {}],
    ['released', { releasedOn: released }],
  ])('needs a reason for a new planned date of a version that is %s', async (_, row) => {
    stored(appVersionRow(1, '1.1', row));
    await expect(
      service.update(me, 1, { updatedAt, targetOn: '2027-04-14', note: 'x' }),
    ).rejects.toMatchObject({
      status: 422,
      code: 'CATALOG_REASON_REQUIRED',
      message: 'A new planned release date needs a reason',
    });
    expect(mock.db.appVersion.update).not.toHaveBeenCalled();
    expect(changes.recordChange).not.toHaveBeenCalled();
  });

  it('asks for the reason last, after every other refusal', async () => {
    const change = { updatedAt, targetOn: '2027-04-14' };
    const refusal = async (
      row: object,
      input: object,
      ...more: ReturnType<typeof appVersionRow>[]
    ) => {
      stored(appVersionRow(1, '1.1', row), ...more);
      return service.update(me, 1, { ...change, ...input }).catch((e: { code: string }) => e.code);
    };
    const old = '2026-01-01T00:00:00.000Z';
    expect(await refusal({}, { updatedAt: old })).toBe('CATALOG_CHANGED');
    expect(await refusal({ retiredAt: new Date() }, {})).toBe('CATALOG_VERSION_RETIRED');
    expect(await refusal({}, { name: '1.2' }, appVersionRow(2, '1.2'))).toBe(
      'CATALOG_VERSION_TAKEN',
    );
    expect(
      await refusal({ releasedOn: released, sinceSupports: [model(1)] }, { releasedOn: null }),
    ).toBe('CATALOG_VERSION_SUPPORTED');
  });

  it.each([
    ['name', { name: '1.3' }],
    ['release date', { releasedOn: '2026-01-10' }],
    ['note', { note: 'x' }],
    ['note beside the same planned date', { note: 'x', targetOn: '2027-03-31' }],
  ])('needs no reason for a new %s', async (_, input) => {
    const row = appVersionRow(1, '1.1');
    if ('name' in input) stored(row, null, row);
    else stored(row, row);
    await expect(service.update(me, 1, { updatedAt, ...input })).resolves.toBeDefined();
    expect(mock.db.appVersion.update).toHaveBeenCalledTimes(1);
  });

  it('writes only the values sent, with a history row for each that changes', async () => {
    const row = appVersionRow(1, '1.1');
    stored(row, row);
    await service.update(me, 1, {
      updatedAt,
      name: '1.1',
      targetOn: '2027-04-14',
      reason: 'Later',
    });
    expect(mock.db.appVersion.update.mock.calls[0]![0].data).toEqual({
      name: '1.1',
      sortKey: '0001.0001.0000.0000',
      targetOn: new Date('2027-04-14T00:00:00.000Z'),
      updatedById: 1,
    });
    const { summary, rows } = changes.recorded();
    expect(summary).toBe('Changed app version 1.1');
    expect(rows).toEqual([
      {
        entityType: 'app_version',
        entityId: 1,
        modelId: null,
        modelCode: null,
        classId: null,
        action: 'updated',
        before: { versionName: '1.1', targetOn: '2027-03-31' },
        after: { versionName: '1.1', targetOn: '2027-04-14' },
        reason: 'Later',
      },
    ]);
  });

  it('keeps a version that a model or a release uses', async () => {
    stored(appVersionRow(1, '1.1', { plannedSupports: [model(3, true)], _count: { releases: 1 } }));
    await expect(service.remove(me, 1)).rejects.toMatchObject({
      code: 'CATALOG_IN_USE',
      details: { count: 2, releases: 1, models: [{ id: 3, code: 'ACU**3', retired: true }] },
    });
    expect(mock.db.appVersion.delete).not.toHaveBeenCalled();
  });

  it('writes the history of a delete before the version goes', async () => {
    stored(appVersionRow(1, '1.1'));
    await service.remove(me, 1);
    expect(changes.recordChange.mock.invocationCallOrder[0]).toBeLessThan(
      mock.db.appVersion.delete.mock.invocationCallOrder[0]!,
    );
  });
});
