import { beforeEach, describe, expect, it } from '@jest/globals';
import { CATALOG_ERRORS } from '@tmt/shared';
import {
  catalogFunctionRow,
  catalogHistoryMock,
  catalogModelRow,
  catalogSpecRow,
} from '../../../test/unit/catalog-fixtures.js';
import { authUser } from '../../../test/unit/fixtures.js';
import { createPrismaMock, type PrismaMock } from '../../../test/unit/prisma-mock.js';
import { CatalogSpecsService } from './catalog-specs.service.js';

describe('CatalogSpecsService', () => {
  const me = authUser();
  let mock: PrismaMock;
  let service: CatalogSpecsService;
  let changes: ReturnType<typeof catalogHistoryMock>;

  const functions = (...rows: ReturnType<typeof catalogFunctionRow>[]) =>
    mock.db.catalogFunction.findMany.mockResolvedValue(rows);
  const specs = (...rows: ReturnType<typeof catalogSpecRow>[]) =>
    mock.db.catalogSpec.findMany.mockResolvedValue(rows);

  beforeEach(() => {
    mock = createPrismaMock();
    changes = catalogHistoryMock();
    service = new CatalogSpecsService(mock.prisma, changes.history);
    mock.db.catalogModel.findUnique.mockResolvedValue(catalogModelRow());
    functions(catalogFunctionRow(1), catalogFunctionRow(2));
    specs(catalogSpecRow(10, 1, 'app', 'read_write'));
  });

  it('saves new and changed cells and one history row, in the order of the lists', async () => {
    await service.save(me, 1, {
      changes: [
        { functionId: 2, controlPath: 'app', value: 'read_only', seen: 'unknown' },
        { functionId: 1, controlPath: 'remote', value: 'unknown', seen: 'unknown' },
        { functionId: 1, controlPath: 'app', value: 'unknown', seen: 'read_write' },
      ],
    });
    expect(mock.db.catalogSpec.createMany.mock.calls[0]![0]!.data).toEqual([
      {
        modelId: 1,
        functionId: 2,
        controlPath: 'app',
        value: 'read_only',
        source: 'manual',
        createdById: 1,
        updatedById: 1,
      },
    ]);
    // "Not known" keeps the row, and with it what a file said.
    expect(mock.db.catalogSpec.updateMany.mock.calls).toEqual([
      [
        {
          where: { id: { in: [10] } },
          data: { value: 'unknown', source: 'manual', updatedById: 1 },
        },
      ],
    ]);
    const cell = (functionId: number, value: string) => ({
      functionId,
      name: `F${functionId}`,
      controlPath: 'app',
      value,
    });
    expect(changes.recorded().rows).toEqual([
      {
        entityType: 'spec',
        entityId: 1,
        modelId: 1,
        modelCode: 'ACU**X',
        classId: null,
        action: 'updated',
        before: { cells: [cell(1, 'read_write'), cell(2, 'unknown')] },
        after: { cells: [cell(1, 'unknown'), cell(2, 'read_only')] },
      },
    ]);
  });

  it('writes nothing when nothing differs', async () => {
    await service.save(me, 1, {
      changes: [{ functionId: 1, controlPath: 'app', value: 'read_write', seen: 'read_write' }],
    });
    expect(mock.db.catalogSpec.createMany).not.toHaveBeenCalled();
    expect(mock.db.catalogSpec.updateMany).not.toHaveBeenCalled();
    expect(changes.recordChange).not.toHaveBeenCalled();
  });

  it('saves nothing when one cell is not as it was seen', async () => {
    await expect(
      service.save(me, 1, {
        changes: [
          { functionId: 2, controlPath: 'app', value: 'read_only', seen: 'unknown' },
          { functionId: 1, controlPath: 'app', value: 'read_only', seen: 'not_supported' },
        ],
      }),
    ).rejects.toMatchObject({
      code: CATALOG_ERRORS.changed,
      details: {
        changedBy: { username: 'bob' },
        cells: [{ functionId: 1, controlPath: 'app', value: 'read_write' }],
      },
    });
    expect(mock.db.catalogSpec.createMany).not.toHaveBeenCalled();
    expect(changes.recordChange).not.toHaveBeenCalled();
  });

  it.each([
    ['unknown', [], 'BAD_CATALOG_FUNCTION'],
    ['retired', [{ retiredAt: new Date() }], CATALOG_ERRORS.functionRetired],
  ])('refuses a function that is %s', async (_what, found, code) => {
    functions(...found.map((o) => catalogFunctionRow(1, o)));
    await expect(
      service.save(me, 1, {
        changes: [{ functionId: 1, controlPath: 'app', value: 'read_only', seen: 'read_write' }],
      }),
    ).rejects.toMatchObject({ code });
    expect(mock.db.catalogSpec.updateMany).not.toHaveBeenCalled();
  });

  it('answers 404 for a model that is not there', async () => {
    mock.db.catalogModel.findUnique.mockResolvedValue(null);
    await expect(service.get(1)).rejects.toMatchObject({ code: 'CATALOG_MODEL_NOT_FOUND' });
  });

  it('gives each model of the matrix its own values', async () => {
    mock.db.catalogModel.findMany.mockResolvedValue([
      catalogModelRow({}, [25]),
      catalogModelRow({ id: 2, code: 'ACK**D' }),
    ]);
    const { functions: listed, models } = await service.matrix();
    expect(listed.map((f) => f.id)).toEqual([1, 2]);
    expect(models).toMatchObject([
      {
        id: 1,
        classes: [{ code: 'ACU25X', currentSet: null }],
        specs: [{ functionId: 1, controlPath: 'app', value: 'read_write' }],
      },
      { id: 2, classes: [], specs: [] },
    ]);
    expect(Object.keys(models[0]!).toSorted()).toEqual([
      'classes',
      'code',
      'id',
      'marketStatus',
      'markets',
      'specs',
    ]);
  });

  describe('several models', () => {
    const second = { id: 2, code: 'ACK**D' };
    const change = (modelId: number, seen: 'unknown' | 'read_write', functionId = 1) =>
      ({ modelId, functionId, controlPath: 'app', value: 'read_only', seen }) as const;
    const models = (...rows: ReturnType<typeof catalogModelRow>[]) =>
      mock.db.catalogModel.findMany.mockResolvedValue(rows.map((r) => ({ ...r, updatedBy: null })));

    beforeEach(() => {
      models(catalogModelRow(), catalogModelRow(second));
    });

    it('writes all models as one operation, one history row each with the reason', async () => {
      await expect(
        service.saveMany(me, {
          changes: [change(2, 'unknown'), change(1, 'read_write'), change(1, 'unknown', 2)],
          reason: 'New unit software',
        }),
      ).resolves.toEqual({ models: 2, values: 3 });
      expect(mock.db.catalogSpec.createMany.mock.calls[0]![0]!.data).toMatchObject([
        { modelId: 1, functionId: 2 },
        { modelId: 2, functionId: 1 },
      ]);
      expect(mock.db.catalogSpec.updateMany.mock.calls[0]![0]!.where).toEqual({
        id: { in: [10] },
      });
      const { summary, rows } = changes.recorded();
      expect(summary).toBe('Changed the spec of 2 models');
      expect(rows).toMatchObject([
        { modelId: 1, reason: 'New unit software' },
        { modelId: 2, reason: 'New unit software' },
      ]);
    });

    it('leaves out a model where nothing differs, and an empty reason', async () => {
      await expect(
        service.saveMany(me, {
          changes: [{ ...change(1, 'read_write'), value: 'read_write' }, change(2, 'unknown')],
          reason: '',
        }),
      ).resolves.toEqual({ models: 1, values: 1 });
      const { summary, rows } = changes.recorded();
      expect(summary).toBe('Changed the spec of ACK**D');
      expect(rows).toHaveLength(1);
      expect(rows[0]).not.toHaveProperty('reason');
    });

    it('names every stale cell of every model, with who and when, and writes nothing', async () => {
      await expect(
        service.saveMany(me, {
          changes: [change(1, 'unknown'), change(2, 'read_write')],
          reason: '',
        }),
      ).rejects.toMatchObject({
        code: CATALOG_ERRORS.changed,
        details: {
          modelCells: [
            {
              modelId: 1,
              modelCode: 'ACU**X',
              value: 'read_write',
              changedBy: { username: 'bob' },
            },
            // Never saved: the last editor of the model.
            { modelId: 2, modelCode: 'ACK**D', value: 'unknown', changedBy: null },
          ],
        },
      });
      expect(mock.db.catalogSpec.createMany).not.toHaveBeenCalled();
      expect(mock.db.catalogSpec.updateMany).not.toHaveBeenCalled();
      expect(changes.recordChange).not.toHaveBeenCalled();
    });

    it.each([
      ['missing', [], 'CATALOG_MODEL_NOT_FOUND'],
      ['retired', [{ retiredAt: new Date() }], CATALOG_ERRORS.modelRetired],
    ])('refuses a model that is %s', async (_what, found, code) => {
      models(...found.map((o) => catalogModelRow(o)));
      await expect(
        service.saveMany(me, { changes: [change(1, 'read_write')], reason: '' }),
      ).rejects.toMatchObject({ code });
      expect(mock.db.catalogSpec.updateMany).not.toHaveBeenCalled();
    });
  });
});
