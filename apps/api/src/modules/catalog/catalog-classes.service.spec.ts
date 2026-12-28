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
import { CatalogClassesService } from './catalog-classes.service.js';

describe('CatalogClassesService', () => {
  const me = authUser();
  const updatedAt = catalogClassRow(25).updatedAt.toISOString();
  let mock: PrismaMock;
  let service: CatalogClassesService;
  let changes: ReturnType<typeof catalogHistoryMock>;

  /** Every read of the class finds this. */
  const stored = (row: ReturnType<typeof catalogClassRow> | null) =>
    mock.db.catalogClass.findUnique.mockResolvedValue(row);

  beforeEach(() => {
    mock = createPrismaMock();
    changes = catalogHistoryMock();
    service = new CatalogClassesService(mock.prisma, changes.history, catalogReadersMock());
  });

  describe('create', () => {
    beforeEach(() => {
      mock.db.catalogModel.findUnique.mockResolvedValue(catalogModelRow());
      mock.db.catalogSize.findMany.mockResolvedValue([catalogSizeRow(25)]);
      mock.db.catalogClass.findFirst.mockResolvedValue(null);
      mock.db.catalogClass.create.mockResolvedValue({ id: 25 } as never);
    });

    it('takes the code from the model and the size', async () => {
      stored(catalogClassRow(25, { marketStatus: 'new' }));
      await expect(
        service.create(me, 1, { sizeId: 250, marketStatus: 'new' }),
      ).resolves.toMatchObject({ code: 'ACU25X', size: 25, marketStatus: 'new', modelId: 1 });
      expect(mock.db.catalogClass.create.mock.calls[0]![0].data).toEqual({
        modelId: 1,
        sizeId: 250,
        code: 'ACU25X',
        codeKey: 'ACU25X',
        marketStatus: 'new',
        createdById: 1,
        updatedById: 1,
      });
      expect(changes.recorded()).toEqual({
        userId: 1,
        summary: 'Added class ACU25X',
        rows: [
          {
            entityType: 'class',
            entityId: 25,
            modelId: 1,
            modelCode: 'ACU**X',
            classId: 25,
            action: 'created',
            before: null,
            after: { code: 'ACU25X', size: 25, marketStatus: 'new' },
          },
        ],
      });
    });

    it('refuses a code that exists', async () => {
      mock.db.catalogClass.findFirst.mockResolvedValue({ code: 'ACU25X' } as never);
      await expect(
        service.create(me, 1, { sizeId: 250, marketStatus: null }),
      ).rejects.toMatchObject({ code: 'CATALOG_CODE_TAKEN' });
      expect(mock.db.catalogClass.create).not.toHaveBeenCalled();
    });

    it('answers 404 for a model that is not there', async () => {
      mock.db.catalogModel.findUnique.mockResolvedValue(null);
      await expect(
        service.create(me, 9, { sizeId: 250, marketStatus: null }),
      ).rejects.toMatchObject({ code: 'CATALOG_MODEL_NOT_FOUND' });
    });
  });

  describe('update', () => {
    it('sets the status back to that of the model', async () => {
      stored(catalogClassRow(25, { marketStatus: 'new' }));
      await service.update(me, 25, { updatedAt, marketStatus: null });
      expect(mock.db.catalogClass.update.mock.calls[0]![0].data).toEqual({
        marketStatus: null,
        updatedById: 1,
      });
      expect(changes.recorded().rows).toMatchObject([
        { action: 'updated', before: { marketStatus: 'new' }, after: { marketStatus: null } },
      ]);
    });

    it.each([undefined, null])('does nothing for %s on a class without its own', async (value) => {
      stored(catalogClassRow(25));
      await service.update(me, 25, { updatedAt, marketStatus: value });
      expect(mock.db.catalogClass.update).not.toHaveBeenCalled();
      expect(changes.recordChange).not.toHaveBeenCalled();
    });

    it('makes it the reference class after the old one was cleared', async () => {
      stored(catalogClassRow(35));
      const cleared = [{ id: 25, modelId: 1, model: { code: 'ACU**X' } }];
      mock.db.catalogClass.updateManyAndReturn.mockResolvedValue(cleared as never);
      await service.update(me, 35, { updatedAt, isReference: true });
      expect(mock.db.catalogModel.updateMany.mock.calls[0]![0].data).toEqual({
        workbookSwId: null,
        workbookEepromId: null,
        updatedById: 1,
      });
      expect(changes.recorded().rows).toMatchObject([
        { classId: 35, before: { isReference: false }, after: { isReference: true } },
        { classId: 25, before: { isReference: true }, after: { isReference: false } },
      ]);
      const order = [
        mock.db.catalogClass.updateManyAndReturn.mock,
        mock.db.catalogClass.update.mock,
      ].map((m) => m.invocationCallOrder[0]!);
      expect(order[0]).toBeLessThan(order[1]!);
    });

    it.each([
      ['class', { retiredAt: new Date() }],
      ['model', { model: { code: 'ACU**X', retiredAt: new Date() } }],
    ])('refuses a retired %s as reference class', async (_, row) => {
      stored(catalogClassRow(25, row));
      await expect(service.update(me, 25, { updatedAt, isReference: true })).rejects.toMatchObject({
        status: 422,
        code: 'CATALOG_CLASS_RETIRED',
      });
      expect(mock.db.catalogModel.updateMany).not.toHaveBeenCalled();
      expect(changes.recordChange).not.toHaveBeenCalled();
    });

    it('refuses an old updatedAt', async () => {
      stored(catalogClassRow(25));
      await expect(
        service.update(me, 25, { updatedAt: '2026-01-01T00:00:00.000Z', marketStatus: 'new' }),
      ).rejects.toMatchObject({
        code: 'CATALOG_CHANGED',
        details: { changedBy: { username: 'bob' }, changedAt: updatedAt },
      });
    });

    it('answers 404 when the class went while it waited for the lock', async () => {
      mock.db.catalogClass.findUnique
        .mockResolvedValueOnce(catalogClassRow(25))
        .mockResolvedValueOnce(null);
      await expect(
        service.update(me, 25, { updatedAt, marketStatus: 'new' }),
      ).rejects.toMatchObject({ status: 404, code: 'CATALOG_CLASS_NOT_FOUND' });
    });
  });

  it('retires and restores, and does nothing when it is so already', async () => {
    stored(catalogClassRow(25));
    await service.setRetired(me, 25, false);
    expect(changes.recordChange).not.toHaveBeenCalled();
    await service.setRetired(me, 25, true);
    expect(changes.recorded()).toMatchObject({
      summary: 'Retired class ACU25X',
      rows: [{ action: 'retired', modelCode: 'ACU**X', after: { retired: true } }],
    });
    stored(catalogClassRow(25, { retiredAt: new Date() }));
    await service.setRetired(me, 25, false);
    expect(mock.db.catalogClass.update.mock.calls[1]![0].data).toMatchObject({ retiredAt: null });
  });

  it('refuses to delete a class that had a set, before the history is written', async () => {
    const periods = [catalogPeriodRow(1, 1, null)];
    stored(catalogClassRow(25, { periods }));
    await expect(service.remove(me, 25)).rejects.toMatchObject({
      code: 'CATALOG_IN_USE',
      details: { count: 1 },
    });
    expect(changes.recordChange).not.toHaveBeenCalled();
    expect(mock.db.catalogClass.delete).not.toHaveBeenCalled();
  });

  it('writes the history before it deletes', async () => {
    stored(catalogClassRow(25));
    await service.remove(me, 25);
    expect(changes.recorded()).toMatchObject({
      summary: 'Deleted class ACU25X',
      rows: [{ action: 'deleted', before: { code: 'ACU25X', size: 25 }, after: null }],
    });
    expect(changes.recordChange.mock.invocationCallOrder[0]!).toBeLessThan(
      mock.db.catalogClass.delete.mock.invocationCallOrder[0]!,
    );
  });
});
