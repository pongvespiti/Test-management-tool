import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { Prisma } from '@tmt/database';
import {
  catalogClassRow,
  catalogModelRow,
  catalogReadersMock,
} from '../../../test/unit/catalog-fixtures.js';
import { createPrismaMock, type PrismaMock } from '../../../test/unit/prisma-mock.js';
import type { AuthUser } from '../../common/types/auth.js';
import type { ActivityService } from '../activity/activity.service.js';
import { classSubject, deletedRow, modelSubject, updatedRows } from './catalog-change-rows.js';
import type { HistoryRow } from './catalog-history.queries.js';
import { CatalogHistoryService } from './catalog-history.service.js';

const me = { id: 4 } as AuthUser;

function historyRow(overrides: Partial<HistoryRow> = {}): HistoryRow {
  return {
    id: 1,
    operationId: '7d0c3f5e-4a6b-4c8e-9b1a-2f3e4d5c6b7a',
    modelId: 1,
    classId: null,
    modelCode: 'ACU**X',
    entityType: 'model',
    entityId: 1,
    action: 'updated',
    before: { gen: 'G1' },
    after: { gen: 'G2' },
    reason: null,
    source: 'manual',
    importId: null,
    import: null,
    proposalId: null,
    proposal: null,
    userId: 1,
    at: new Date('2026-01-15T08:00:00.000Z'),
    user: null,
    class: null,
    ...overrides,
  };
}

describe('CatalogHistoryService', () => {
  let mock: PrismaMock;
  let log: jest.Mock<ActivityService['log']>;
  let service: CatalogHistoryService;

  beforeEach(() => {
    mock = createPrismaMock();
    log = jest.fn<ActivityService['log']>().mockResolvedValue(undefined);
    service = new CatalogHistoryService(
      mock.prisma,
      { log } as unknown as ActivityService,
      catalogReadersMock(),
    );
  });

  it('writes the rows of one operation and one line in the activity log', async () => {
    const [changed] = updatedRows(modelSubject(catalogModelRow()), { gen: 'G1' }, { gen: 'G2' });
    const gone = deletedRow(classSubject(catalogClassRow(25), 'ACU**X'), { size: 25 });
    await service.recordChange(mock.db, 4, 'Changed model ACU**X', [changed!, gone]);
    const rows = mock.db.catalogChange.createMany.mock.calls[0]![0]!
      .data as Prisma.CatalogChangeCreateManyInput[];
    expect(rows).toMatchObject([
      { entityType: 'model', userId: 4, before: { gen: 'G1' }, after: { gen: 'G2' } },
      { entityType: 'class', userId: 4, before: { size: 25 }, modelCode: 'ACU**X' },
    ]);
    expect(rows[1]!.after).toBe(Prisma.DbNull);
    expect(rows[0]!.operationId).toBe(rows[1]!.operationId);
    expect(rows[0]!.at).toBe(rows[1]!.at);
    expect(log.mock.calls).toEqual([
      [
        mock.db,
        {
          projectId: null,
          userId: 4,
          entityType: 'catalog_model',
          entityId: 1,
          action: 'updated',
          summary: 'Changed model ACU**X',
          data: { operationId: rows[0]!.operationId },
        },
      ],
    ]);
  });

  it('writes the rows of an import with it, and its line also without a row', async () => {
    const file = { id: 7, fileName: 'models.xlsx' };
    const row = deletedRow(classSubject(catalogClassRow(25), 'ACU**X'), { size: 25 });
    await service.recordImport(mock.db, 4, file, [row]);
    await service.recordImport(mock.db, 4, file, []);
    expect(mock.db.catalogChange.createMany).toHaveBeenCalledTimes(1);
    expect(mock.db.catalogChange.createMany.mock.calls[0]![0]!.data).toMatchObject([
      { source: 'workbook', importId: 7, userId: 4 },
    ]);
    expect(log).toHaveBeenCalledTimes(2);
    expect(log.mock.calls[1]![1]).toMatchObject({
      entityType: 'catalog_import',
      entityId: 7,
      action: 'imported',
      summary: 'Imported AC models from models.xlsx',
    });
  });

  it('filters by what is given only, newest first', async () => {
    mock.db.catalogChange.findMany.mockResolvedValue([]);
    await service.list(me, {});
    await service.list(me, { modelId: 1 });
    await service.list(me, { entityType: 'class', entityId: 3 });
    const calls = mock.db.catalogChange.findMany.mock.calls.map((c) => c[0]!);
    expect(calls.map((c) => c.where)).toEqual([
      {},
      { modelId: 1 },
      { entityType: 'class', entityId: 3 },
    ]);
    expect(calls[0]!.orderBy).toEqual([{ at: 'desc' }, { id: 'desc' }]);
  });

  it('reads a size from the class, or from the row that made or deleted it', async () => {
    mock.db.catalogChange.findMany
      .mockResolvedValueOnce([
        historyRow({ id: 5 }),
        historyRow({
          id: 4,
          entityType: 'class',
          entityId: 25,
          class: { size: { size: 25 } },
        } as Partial<HistoryRow>),
        historyRow({ id: 3, entityType: 'class', entityId: 60 }),
        historyRow({ id: 2, entityType: 'size', entityId: 60 }),
        historyRow({ id: 1, entityType: 'class', entityId: 71 }),
      ])
      .mockResolvedValueOnce([
        historyRow({ entityType: 'class', entityId: 60, before: null, after: { size: 60 } }),
        historyRow({ entityType: 'size', entityId: 60, before: { size: 18 }, after: null }),
      ]);
    const entries = await service.list(me, {});
    expect(entries.map((e) => [e.id, e.size])).toEqual([
      [5, null],
      [4, 25],
      [3, 60],
      [2, 18],
      [1, null],
    ]);
    expect(mock.db.catalogChange.findMany.mock.calls[1]![0]!.where).toEqual({
      action: { in: ['created', 'deleted'] },
      OR: [
        { entityType: 'class', entityId: 60 },
        { entityType: 'size', entityId: 60 },
        { entityType: 'class', entityId: 71 },
      ],
    });
  });
});
