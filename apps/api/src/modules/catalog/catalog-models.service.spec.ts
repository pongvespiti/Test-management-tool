import { beforeEach, describe, expect, it } from '@jest/globals';
import {
  catalogClassRow,
  catalogHistoryMock,
  catalogModelRow,
  catalogPeriodRow,
  catalogSizeRow,
  catalogReadersMock,
} from '../../../test/unit/catalog-fixtures.js';
import { authUser } from '../../../test/unit/fixtures.js';
import { createPrismaMock, type PrismaMock } from '../../../test/unit/prisma-mock.js';
import { CatalogModelsService } from './catalog-models.service.js';

describe('CatalogModelsService', () => {
  const me = authUser();
  let mock: PrismaMock;
  let service: CatalogModelsService;
  let changes: ReturnType<typeof catalogHistoryMock>;

  /** The model as stored before and, when it is read again, after the change. */
  const stored = (...rows: (ReturnType<typeof catalogModelRow> | null)[]) => {
    for (const row of rows) mock.db.catalogModel.findUnique.mockResolvedValueOnce(row);
  };

  beforeEach(() => {
    mock = createPrismaMock();
    changes = catalogHistoryMock();
    service = new CatalogModelsService(mock.prisma, changes.history, catalogReadersMock());
    mock.db.catalogClass.findFirst.mockResolvedValue(null);
  });

  it('lists every model by reference number', async () => {
    mock.db.catalogModel.findMany.mockResolvedValue([catalogModelRow({}, [25])]);
    await expect(service.list()).resolves.toMatchObject([
      { id: 1, refNo: 'FAM-07', code: 'ACU**X', classes: [{ size: 25, code: 'ACU25X' }] },
    ]);
    expect(mock.db.catalogModel.findMany.mock.calls[0]![0]).toMatchObject({
      orderBy: { refNo: 'asc' },
    });
  });

  it('answers 404 for a model that is not there', async () => {
    stored(null, null, null);
    const notFound = { status: 404, code: 'CATALOG_MODEL_NOT_FOUND' };
    await expect(service.get(me, 9)).rejects.toMatchObject(notFound);
    await expect(service.setRetired(me, 9, true)).rejects.toMatchObject(notFound);
    await expect(service.remove(me, 9)).rejects.toMatchObject(notFound);
    expect(changes.recordChange).not.toHaveBeenCalled();
  });

  it('adds a model with a class for each size', async () => {
    mock.db.catalogSize.findMany.mockResolvedValue([catalogSizeRow(25), catalogSizeRow(60)]);
    mock.db.catalogModel.create.mockResolvedValue({ id: 1 } as never);
    stored(null, catalogModelRow({}, [25, 60]));
    await service.create(me, {
      code: 'ACU**X',
      markets: ['TH'],
      marketStatus: 'current',
      gen: 'G1',
      sizeIds: [250, 600],
    });
    expect(mock.db.catalogModel.create.mock.calls[0]![0].data).toEqual({
      code: 'ACU**X',
      codeKey: 'ACU**X',
      markets: ['TH'],
      marketStatus: 'current',
      gen: 'G1',
      createdById: 1,
      updatedById: 1,
    });
    expect(mock.db.catalogClass.createMany.mock.calls[0]![0]!.data).toMatchObject([
      { modelId: 1, sizeId: 250, code: 'ACU25X', codeKey: 'ACU25X' },
      { modelId: 1, sizeId: 600, code: 'ACU60X', codeKey: 'ACU60X' },
    ]);
    const { userId, summary, rows } = changes.recorded();
    expect([userId, summary]).toEqual([1, 'Added model ACU**X']);
    expect(rows.map((r) => [r.entityType, r.action, r.after?.code])).toEqual([
      ['model', 'created', 'ACU**X'],
      ['class', 'created', 'ACU25X'],
      ['class', 'created', 'ACU60X'],
    ]);
  });

  describe('update', () => {
    const updatedAt = catalogModelRow().updatedAt.toISOString();

    it('refuses an old updatedAt with who changed it and when', async () => {
      stored(catalogModelRow());
      await expect(
        service.update(me, 1, { updatedAt: '2026-01-15T07:59:59.999Z', gen: 'G2' }),
      ).rejects.toMatchObject({
        status: 409,
        code: 'CATALOG_CHANGED',
        details: { changedBy: { username: 'bob' }, changedAt: updatedAt },
      });
      expect(mock.db.catalogModel.update).not.toHaveBeenCalled();
    });

    it('tells apart what is null and what is not sent', async () => {
      stored(catalogModelRow({ remark: 'Old' }), catalogModelRow());
      await service.update(me, 1, { updatedAt, remark: null });
      expect(mock.db.catalogModel.update.mock.calls[0]![0].data).toEqual({
        remark: null,
        updatedById: 1,
      });
      expect(changes.recorded().rows).toMatchObject([
        { action: 'updated', before: { remark: 'Old' }, after: { remark: null } },
      ]);
    });

    it('does nothing when no value differs', async () => {
      stored(catalogModelRow());
      await service.update(me, 1, { updatedAt, gen: 'G1', markets: ['TH'] });
      expect(mock.db.catalogModel.update).not.toHaveBeenCalled();
      expect(changes.recordChange).not.toHaveBeenCalled();
    });

    it('renames all classes after their keys stepped aside', async () => {
      const model = catalogModelRow({}, [25, 125]);
      model.classes[1]!.retiredAt = new Date();
      stored(model, null, catalogModelRow({ code: 'ACU1**X' }, [25, 125]));
      await service.update(me, 1, { updatedAt, code: 'ACU1**X' });
      const updates = mock.db.catalogClass.update.mock;
      expect(updates.calls.map(([{ where, data }]) => [where.id, data])).toEqual([
        [25, { code: 'ACU125X', codeKey: 'ACU125X', updatedById: 1 }],
        [125, { code: 'ACU1125X', codeKey: 'ACU1125X', updatedById: 1 }],
      ]);
      // The lock of the codes, then the step aside, both before the first new key.
      expect(mock.db.$executeRaw).toHaveBeenCalledTimes(2);
      expect(mock.db.$executeRaw.mock.invocationCallOrder[1]!).toBeLessThan(
        updates.invocationCallOrder[0]!,
      );
      const { summary, rows } = changes.recorded();
      expect(summary).toBe('Renamed model ACU**X to ACU1**X');
      expect(rows.map((r) => [r.entityType, r.modelCode, r.before, r.after])).toEqual([
        ['model', 'ACU1**X', { code: 'ACU**X' }, { code: 'ACU1**X' }],
        ['class', 'ACU1**X', { code: 'ACU25X' }, { code: 'ACU125X' }],
        ['class', 'ACU1**X', { code: 'ACU125X' }, { code: 'ACU1125X' }],
      ]);
    });

    it('refuses a code that another class has, before anything is written', async () => {
      stored(catalogModelRow({}, [25]), null);
      mock.db.catalogClass.findFirst.mockResolvedValue({ code: 'ACU125X' } as never);
      await expect(service.update(me, 1, { updatedAt, code: 'ACU1**X' })).rejects.toMatchObject({
        code: 'CATALOG_CODE_TAKEN',
        details: { code: 'ACU125X' },
      });
      expect(mock.db.catalogModel.update).not.toHaveBeenCalled();
      expect(changes.recordChange).not.toHaveBeenCalled();
    });
  });

  it('retires and restores, and does nothing when it is so already', async () => {
    const retired = catalogModelRow({ retiredAt: new Date() });
    stored(catalogModelRow(), retired);
    await expect(service.setRetired(me, 1, true)).resolves.toMatchObject({
      retiredAt: expect.any(String),
    });
    expect(changes.recorded()).toMatchObject({
      summary: 'Retired model ACU**X',
      rows: [{ action: 'retired', before: { retired: false }, after: { retired: true } }],
    });
    stored(retired);
    await service.setRetired(me, 1, true);
    expect(mock.db.catalogModel.update).toHaveBeenCalledTimes(1);
    stored(retired, catalogModelRow());
    await service.setRetired(me, 1, false);
    expect(mock.db.catalogModel.update.mock.calls[1]![0].data).toMatchObject({ retiredAt: null });
    expect(changes.recordChange.mock.calls[1]![2]).toBe('Restored model ACU**X');
  });

  it('refuses to delete a model with a class that had a set', async () => {
    const model = catalogModelRow({}, [25, 60]);
    model.classes[1]!.periods = [catalogPeriodRow(1, 1, null)];
    stored(model);
    await expect(service.remove(me, 1)).rejects.toMatchObject({
      code: 'CATALOG_IN_USE',
      details: { count: 1 },
    });
    expect(changes.recordChange).not.toHaveBeenCalled();
    expect(mock.db.catalogClass.deleteMany).not.toHaveBeenCalled();
  });

  it('writes the history before it deletes the classes and the model', async () => {
    const model = catalogModelRow({}, [25]);
    model.classes = [catalogClassRow(25, { marketStatus: 'new' })];
    stored(model);
    await service.remove(me, 1);
    expect(changes.recorded()).toMatchObject({
      summary: 'Deleted model ACU**X',
      rows: [
        { entityType: 'model', action: 'deleted', before: { code: 'ACU**X' }, after: null },
        {
          entityType: 'class',
          action: 'deleted',
          before: { code: 'ACU25X', size: 25, marketStatus: 'new' },
        },
      ],
    });
    const order = [
      changes.recordChange.mock,
      mock.db.catalogClass.deleteMany.mock,
      mock.db.catalogModel.delete.mock,
    ].map((m) => m.invocationCallOrder[0]!);
    expect(order).toEqual(order.toSorted((a, b) => a - b));
  });
});
