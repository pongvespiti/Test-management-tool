import { beforeEach, describe, expect, it } from '@jest/globals';
import { CATALOG_ERRORS } from '@tmt/shared';
import {
  catalogFunctionRow,
  catalogHistoryMock,
  catalogSpecRow,
} from '../../../test/unit/catalog-fixtures.js';
import { authUser } from '../../../test/unit/fixtures.js';
import { createPrismaMock, type PrismaMock } from '../../../test/unit/prisma-mock.js';
import { CatalogFunctionMergeService } from './catalog-function-merge.service.js';
import type { FunctionRow } from './catalog-function.queries.js';

/** Function 1 is the target, 2 the duplicate. */
describe('CatalogFunctionMergeService', () => {
  const me = authUser();
  let mock: PrismaMock;
  let service: CatalogFunctionMergeService;
  let changes: ReturnType<typeof catalogHistoryMock>;

  const functions = (...rows: FunctionRow[]) =>
    mock.db.catalogFunction.findUnique.mockImplementation((({ where }: { where: { id: number } }) =>
      Promise.resolve(rows.find((r) => r.id === where.id) ?? null)) as never);
  const specs = (...rows: ReturnType<typeof catalogSpecRow>[]) =>
    mock.db.catalogSpec.findMany.mockResolvedValue(rows);

  beforeEach(() => {
    mock = createPrismaMock();
    changes = catalogHistoryMock();
    service = new CatalogFunctionMergeService(mock.prisma, changes.history);
    functions(catalogFunctionRow(1), catalogFunctionRow(2));
    mock.db.catalogChangePointFunction.findMany.mockResolvedValue([]);
    mock.db.catalogModel.findMany.mockResolvedValue([
      { id: 1, code: 'ACU**X' },
      { id: 2, code: 'ACK**D' },
      { id: 3, code: 'ACL**C' },
    ] as never);
    // Models 1 and 2 differ, model 3 has the value only in the duplicate.
    specs(
      catalogSpecRow(1, 1, 'app', 'read_write'),
      catalogSpecRow(2, 2, 'app', 'read_only'),
      catalogSpecRow(3, 1, 'app', 'read_write', { modelId: 2 }),
      catalogSpecRow(4, 2, 'app', 'not_supported', { modelId: 2 }),
      catalogSpecRow(5, 2, 'remote', 'read_only', { modelId: 3 }),
    );
  });

  it('previews the conflicts by model code and writes nothing', async () => {
    await expect(service.preview(1, 2)).resolves.toMatchObject({
      movedCount: 1,
      conflicts: [
        { modelCode: 'ACK**D', targetValue: 'read_write', duplicateValue: 'not_supported' },
        { modelCode: 'ACU**X', targetValue: 'read_write', duplicateValue: 'read_only' },
      ],
    });
    expect(mock.db.catalogSpec.createMany).not.toHaveBeenCalled();
    expect(changes.recordChange).not.toHaveBeenCalled();
  });

  it('refuses without a choice for every conflict', async () => {
    await expect(
      service.merge(me, 1, {
        fromId: 2,
        choices: [{ modelId: 1, controlPath: 'app', value: 'read_only' }],
      }),
    ).rejects.toMatchObject({
      code: CATALOG_ERRORS.mergeChoices,
      details: { conflicts: [{ modelId: 2, modelCode: 'ACK**D' }] },
    });
    expect(mock.db.catalogFunction.delete).not.toHaveBeenCalled();
    expect(changes.recordChange).not.toHaveBeenCalled();
  });

  it('writes the chosen and moved values, the headers, and removes the duplicate', async () => {
    await service.merge(me, 1, {
      fromId: 2,
      choices: [
        { modelId: 1, controlPath: 'app', value: 'read_only' },
        { modelId: 2, controlPath: 'app', value: 'read_write' },
      ],
    });
    expect(mock.db.catalogSpec.createMany.mock.calls[0]![0]!.data).toMatchObject([
      { modelId: 3, controlPath: 'remote', functionId: 1, value: 'read_only' },
    ]);
    expect(mock.db.catalogSpec.updateMany.mock.calls).toEqual([
      [
        {
          where: { id: { in: [1] } },
          data: { value: 'read_only', workbookValue: null, source: 'manual', updatedById: 1 },
        },
      ],
    ]);
    expect(mock.db.catalogSpec.deleteMany).toHaveBeenCalledWith({ where: { functionId: 2 } });
    expect(mock.db.catalogFunctionHeader.upsert.mock.calls[0]![0]).toEqual({
      where: { headerKey: 'comfort\tf2' },
      create: { headerKey: 'comfort\tf2', functionId: 1 },
      update: { functionId: 1 },
    });
    expect(mock.db.catalogFunction.delete).toHaveBeenCalledWith({ where: { id: 2 } });
    expect(changes.recorded().rows).toMatchObject([
      {
        entityId: 1,
        action: 'merged',
        before: { name: 'F2', groupName: 'Comfort' },
        after: { name: 'F1', groupName: 'Comfort' },
      },
      // By model code. The value of the duplicate is kept, also when it was not chosen.
      {
        entityType: 'spec',
        modelCode: 'ACK**D',
        before: { cells: [{ name: 'F2', controlPath: 'app', value: 'not_supported' }] },
        after: { cells: [{ name: 'F2', controlPath: 'app', value: 'unknown' }] },
      },
      {
        entityType: 'spec',
        modelCode: 'ACL**C',
        before: {
          cells: [
            { name: 'F1', controlPath: 'remote', value: 'unknown' },
            { name: 'F2', controlPath: 'remote', value: 'read_only' },
          ],
        },
        after: {
          cells: [
            { name: 'F1', controlPath: 'remote', value: 'read_only' },
            { name: 'F2', controlPath: 'remote', value: 'unknown' },
          ],
        },
      },
      {
        entityType: 'spec',
        modelCode: 'ACU**X',
        before: { cells: [{ value: 'read_write' }, { value: 'read_only' }] },
        after: { cells: [{ value: 'read_only' }, { value: 'unknown' }] },
      },
    ]);
  });

  it.each([
    ['the target', [1, 2], 'read_write', null],
    ['only the duplicate', [2, 7], 'read_only', [1, 7]],
  ] as const)(
    'when the last file had %s, its workbook value stays and the import is kept right',
    async (_side, functionIds, workbookValue, updated) => {
      mock.db.catalogImport.findFirst.mockResolvedValue({
        id: 9,
        functionIds: [...functionIds],
      } as never);
      specs(
        catalogSpecRow(1, 1, 'app', 'read_write', { workbookValue: 'read_write' }),
        catalogSpecRow(2, 2, 'app', 'read_only', { workbookValue: 'read_only' }),
      );
      // The value that is chosen is the one of the other side.
      const value = workbookValue === 'read_only' ? 'read_write' : 'read_only';
      const choices = [{ modelId: 1, controlPath: 'app' as const, value } as const];
      await service.merge(me, 1, { fromId: 2, choices });
      expect(mock.db.catalogSpec.updateMany.mock.calls[0]![0]!.data).toMatchObject({
        value,
        workbookValue,
      });
      expect(mock.db.catalogImport.update.mock.calls.map(([a]) => a)).toEqual(
        updated ? [{ where: { id: 9 }, data: { functionIds: updated } }] : [],
      );
    },
  );

  it('moves the change points before it removes the duplicate, and marks their sets', async () => {
    specs();
    mock.db.catalogChangePointFunction.findMany.mockResolvedValue([
      { changePointId: 8, functionId: 2, controlPath: 'app' },
    ]);
    await service.merge(me, 1, { fromId: 2, choices: [] });
    expect(mock.db.catalogConfiguration.updateMany.mock.calls[0]![0].data).toEqual({
      updatedById: 1,
    });
    expect(mock.db.catalogChangePointFunction.createMany).toHaveBeenCalledWith({
      data: [{ changePointId: 8, functionId: 1, controlPath: 'app' }],
      skipDuplicates: true,
    });
    const order = [
      mock.db.catalogChangePointFunction.createMany.mock,
      mock.db.catalogChangePointFunction.deleteMany.mock,
      mock.db.catalogFunction.delete.mock,
    ].map((m) => m.invocationCallOrder[0]!);
    expect(order).toEqual(order.toSorted((a, b) => a - b));
  });

  it.each([
    ['itself', 1, 1, CATALOG_ERRORS.mergeSelf],
    ['an unknown duplicate', 1, 9, 'BAD_CATALOG_FUNCTION'],
    ['an unknown target', 9, 2, 'CATALOG_FUNCTION_NOT_FOUND'],
  ])('refuses %s', async (_what, targetId, fromId, code) => {
    await expect(service.preview(targetId, fromId)).rejects.toMatchObject({ code });
  });

  it('refuses a retired target; a retired duplicate is fine', async () => {
    functions(catalogFunctionRow(1, { retiredAt: new Date() }), catalogFunctionRow(2));
    await expect(service.preview(1, 2)).rejects.toMatchObject({
      code: CATALOG_ERRORS.functionRetired,
    });
    await expect(service.preview(2, 1)).resolves.toMatchObject({ target: { id: 2 } });
  });
});
