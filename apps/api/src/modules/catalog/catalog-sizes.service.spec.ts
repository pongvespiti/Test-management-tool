import { beforeEach, describe, expect, it } from '@jest/globals';
import { Prisma } from '@tmt/database';
import { catalogHistoryMock, catalogSizeRow } from '../../../test/unit/catalog-fixtures.js';
import { authUser } from '../../../test/unit/fixtures.js';
import { createPrismaMock, type PrismaMock } from '../../../test/unit/prisma-mock.js';
import { CatalogSizesService } from './catalog-sizes.service.js';

describe('CatalogSizesService', () => {
  const me = authUser();
  let mock: PrismaMock;
  let service: CatalogSizesService;
  let changes: ReturnType<typeof catalogHistoryMock>;

  beforeEach(() => {
    mock = createPrismaMock();
    changes = catalogHistoryMock();
    service = new CatalogSizesService(mock.prisma, changes.history);
  });

  it('lists the sizes with the number of models that use each', async () => {
    mock.db.catalogSize.findMany.mockResolvedValue([
      catalogSizeRow(25, { _count: { classes: 3 } }),
      catalogSizeRow(60, { retiredAt: new Date('2026-02-01T00:00:00.000Z') }),
    ]);
    await expect(service.list()).resolves.toEqual([
      { id: 250, size: 25, retiredAt: null, modelCount: 3 },
      { id: 600, size: 60, retiredAt: '2026-02-01T00:00:00.000Z', modelCount: 0 },
    ]);
  });

  it('adds a size', async () => {
    mock.db.catalogSize.create.mockResolvedValue(catalogSizeRow(25));
    await expect(service.create(me, { size: 25 })).resolves.toMatchObject({ size: 25 });
    expect(changes.recorded()).toMatchObject({
      summary: 'Added size 25',
      rows: [{ entityType: 'size', entityId: 250, modelId: null, after: { size: 25 } }],
    });
  });

  it('answers a duplicate with the size and passes other errors on', async () => {
    const failure = (code: string) =>
      new Prisma.PrismaClientKnownRequestError('x', {
        code,
        clientVersion: 'test',
        meta: { target: 'catalog_sizes_size_key' },
      });
    mock.db.catalogSize.create.mockRejectedValueOnce(failure('P2002'));
    await expect(service.create(me, { size: 25 })).rejects.toMatchObject({
      status: 409,
      code: 'CATALOG_SIZE_TAKEN',
      details: { size: 25 },
    });
    mock.db.catalogSize.create.mockRejectedValueOnce(failure('P2024'));
    await expect(service.create(me, { size: 25 })).rejects.toMatchObject({ code: 'P2024' });
  });

  it('retires and restores, and does nothing when it is so already', async () => {
    mock.db.catalogSize.findUnique.mockResolvedValue(catalogSizeRow(25));
    await service.setRetired(me, 250, false);
    expect(mock.db.catalogSize.update).not.toHaveBeenCalled();
    await service.setRetired(me, 250, true);
    expect(changes.recorded()).toMatchObject({
      summary: 'Retired size 25',
      rows: [{ action: 'retired', before: { retired: false }, after: { retired: true } }],
    });
  });

  it('deletes only a size that no class uses', async () => {
    mock.db.catalogSize.findUnique.mockResolvedValueOnce(
      catalogSizeRow(25, { _count: { classes: 2 } }),
    );
    await expect(service.remove(me, 250)).rejects.toMatchObject({
      status: 409,
      code: 'CATALOG_IN_USE',
      details: { count: 2 },
    });
    expect(changes.recordChange).not.toHaveBeenCalled();
    mock.db.catalogSize.findUnique.mockResolvedValueOnce(catalogSizeRow(25));
    await service.remove(me, 250);
    expect(changes.recorded().rows).toMatchObject([
      { action: 'deleted', before: { size: 25 }, after: null },
    ]);
    expect(mock.db.catalogSize.delete).toHaveBeenCalledTimes(1);
  });

  it('answers 404 for a size that is not there', async () => {
    mock.db.catalogSize.findUnique.mockResolvedValue(null);
    await expect(service.remove(me, 9)).rejects.toMatchObject({ code: 'CATALOG_SIZE_NOT_FOUND' });
  });
});
