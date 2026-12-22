import { beforeEach, describe, expect, it } from '@jest/globals';
import { CATALOG_ERRORS } from '@tmt/shared';
import { catalogFunctionRow, catalogHistoryMock } from '../../../test/unit/catalog-fixtures.js';
import { authUser } from '../../../test/unit/fixtures.js';
import { createPrismaMock, type PrismaMock } from '../../../test/unit/prisma-mock.js';
import type { FunctionRow } from './catalog-function.queries.js';
import { CatalogFunctionsService } from './catalog-functions.service.js';

describe('CatalogFunctionsService', () => {
  const me = authUser();
  const updatedAt = catalogFunctionRow(1).updatedAt.toISOString();
  let mock: PrismaMock;
  let service: CatalogFunctionsService;
  let changes: ReturnType<typeof catalogHistoryMock>;

  const stored = (...rows: FunctionRow[]) => {
    mock.db.catalogFunction.findMany.mockResolvedValue(rows);
    mock.db.catalogFunction.findUnique.mockResolvedValue(rows[0] ?? null);
  };

  beforeEach(() => {
    mock = createPrismaMock();
    changes = catalogHistoryMock();
    service = new CatalogFunctionsService(mock.prisma, changes.history);
  });

  it('lists in the order of groups and places, with the models that have a known value', async () => {
    stored(
      catalogFunctionRow(3, { groupName: 'Air', groupOrder: 2, sortOrder: 1 }),
      catalogFunctionRow(2, { specs: [{ modelId: 1 }, { modelId: 4 }] as never }),
      catalogFunctionRow(1, { _count: { headers: 1 } }),
    );
    await expect(service.list()).resolves.toMatchObject([
      { id: 1, modelCount: 0, deletable: false },
      { id: 2, modelCount: 2, deletable: false },
      { id: 3, modelCount: 0, deletable: true },
    ]);
  });

  describe('create', () => {
    const input = { groupName: 'comfort', name: 'Eco', nameTh: null };

    it('adds it to the end of the group, which keeps its spelling', async () => {
      stored(catalogFunctionRow(1), catalogFunctionRow(2));
      mock.db.catalogFunction.create.mockResolvedValue({ id: 9 } as never);
      mock.db.catalogFunction.findUnique.mockResolvedValue(catalogFunctionRow(9));
      await service.create(me, input);
      expect(mock.db.catalogFunction.create.mock.calls[0]![0].data).toEqual({
        groupName: 'Comfort',
        groupOrder: 1,
        sortOrder: 3,
        name: 'Eco',
        nameTh: null,
        nameKey: 'comfort\teco',
        createdById: 1,
        updatedById: 1,
      });
      expect(changes.recorded().rows).toMatchObject([
        { entityType: 'function', entityId: 9, action: 'created', after: { name: 'Eco' } },
      ]);
    });

    it('refuses a name the group has, in other letter case and when retired', async () => {
      stored(catalogFunctionRow(1, { name: 'ECO', retiredAt: new Date() }));
      await expect(service.create(me, input)).rejects.toMatchObject({
        code: CATALOG_ERRORS.functionNameTaken,
        details: { functionId: 1, groupName: 'Comfort', name: 'ECO', retired: true },
      });
      expect(mock.db.catalogFunction.create).not.toHaveBeenCalled();
    });
  });

  describe('update', () => {
    const three = () => [catalogFunctionRow(1), catalogFunctionRow(2), catalogFunctionRow(3)];

    it('renames, keeping the key in step; a new letter case is not taken by itself', async () => {
      stored(...three());
      await service.update(me, 1, { updatedAt, name: 'f1', nameTh: 'thai' });
      expect(mock.db.catalogFunction.update.mock.calls[0]![0].data).toEqual({
        name: 'f1',
        nameTh: 'thai',
        nameKey: 'comfort\tf1',
        updatedById: 1,
      });
      expect(changes.recorded().rows).toMatchObject([
        { before: { name: 'F1' }, after: { name: 'f1' } },
        { before: { nameTh: null }, after: { nameTh: 'thai' } },
      ]);
    });

    it('refuses the name of another function of the group', async () => {
      stored(...three());
      await expect(service.update(me, 1, { updatedAt, name: 'f2' })).rejects.toMatchObject({
        code: CATALOG_ERRORS.functionNameTaken,
      });
    });

    it('moves past the next one and keeps one row, with the places in the group', async () => {
      stored(...three());
      await service.update(me, 3, { updatedAt, move: 'up' });
      expect(
        mock.db.catalogFunction.update.mock.calls.map(([a]) => [a.where.id, a.data.sortOrder]),
      ).toEqual([
        [3, 2],
        [2, 3],
      ]);
      expect(changes.recorded().rows).toMatchObject([
        { entityId: 3, action: 'updated', before: { sortOrder: 3 }, after: { sortOrder: 2 } },
      ]);
    });

    it('records the place also when the number of the moved one stays', async () => {
      stored(
        catalogFunctionRow(1, { sortOrder: 1 }),
        catalogFunctionRow(2, { sortOrder: 3 }),
        catalogFunctionRow(3, { sortOrder: 4 }),
      );
      // 3 is at the end and has nowhere to go; 2 steps down to place 3, its number already.
      await service.update(me, 2, { updatedAt, move: 'down' });
      expect(changes.recorded().rows).toMatchObject([
        { entityId: 2, before: { sortOrder: 2 }, after: { sortOrder: 3 } },
      ]);
    });

    it('writes nothing for a step over the end of the group', async () => {
      stored(...three());
      await service.update(me, 1, { updatedAt, move: 'up' });
      expect(mock.db.catalogFunction.update).not.toHaveBeenCalled();
      expect(changes.recordChange).not.toHaveBeenCalled();
    });

    it('refuses an old updatedAt', async () => {
      stored(...three());
      await expect(
        service.update(me, 1, { updatedAt: '2025-01-01T00:00:00.000Z', name: 'New' }),
      ).rejects.toMatchObject({ code: CATALOG_ERRORS.changed });
    });
  });

  describe('retire and delete', () => {
    it('retires once', async () => {
      stored(catalogFunctionRow(1, { retiredAt: new Date() }));
      await service.setRetired(me, 1, true);
      expect(mock.db.catalogFunction.update).not.toHaveBeenCalled();
      expect(changes.recordChange).not.toHaveBeenCalled();
    });

    it.each([
      ['a spec value', { specs: [{ modelId: 1 }] as never }],
      ['a workbook header', { _count: { headers: 1 } }],
    ])('does not delete a function with %s', async (_what, used) => {
      stored(catalogFunctionRow(1, used));
      await expect(service.remove(me, 1)).rejects.toMatchObject({ code: CATALOG_ERRORS.inUse });
      expect(mock.db.catalogFunction.delete).not.toHaveBeenCalled();
    });

    it('deletes an unused one with its "not known" values', async () => {
      stored(catalogFunctionRow(1));
      await service.remove(me, 1);
      expect(mock.db.catalogSpec.deleteMany).toHaveBeenCalledWith({ where: { functionId: 1 } });
      expect(mock.db.catalogFunction.delete).toHaveBeenCalledWith({ where: { id: 1 } });
      expect(changes.recorded().rows[0]!.action).toBe('deleted');
    });
  });
});
