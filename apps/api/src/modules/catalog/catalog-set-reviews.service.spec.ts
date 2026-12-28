import { beforeEach, describe, expect, it } from '@jest/globals';
import type { FinaliseCatalogSetInput, UpdateCatalogChangePointsInput } from '@tmt/shared';
import {
  catalogChangePointRow,
  catalogClassRow,
  catalogFunctionRow,
  catalogHistoryMock,
  catalogReadersMock,
  catalogSetRow,
} from '../../../test/unit/catalog-fixtures.js';
import { authUser } from '../../../test/unit/fixtures.js';
import { createPrismaMock, type PrismaMock } from '../../../test/unit/prisma-mock.js';
import { CatalogSetReviewsService } from './catalog-set-reviews.service.js';

describe('CatalogSetReviewsService', () => {
  const me = authUser();
  const eco = catalogFunctionRow(1);
  const gone = catalogFunctionRow(3, { retiredAt: new Date() });
  const finalisedAt = new Date('2026-12-17T03:00:00.000Z');
  const reviewed = { label: 'final', finalisedAt, finalisedById: 2 } as const;
  const { updatedAt: T0 } = catalogSetRow(2);
  const updatedAt = T0.toISOString();
  const bob = { id: 2, username: 'bob', displayName: 'Bob' };

  let mock: PrismaMock;
  let service: CatalogSetReviewsService;
  let changes: ReturnType<typeof catalogHistoryMock>;

  /** Set 2, used now by class 25 and once by class 35. */
  const stored = (overrides: Parameters<typeof catalogSetRow>[1] = {}) =>
    mock.db.catalogConfiguration.findUnique.mockResolvedValue({
      ...catalogSetRow(2, overrides),
      updatedBy: bob,
      finalisedBy: null,
    } as never);
  const point = (functionId: number, id: number | null = null) => ({
    id,
    text: 'Change 8',
    decision: 'test_again' as const,
    reason: 'Reason 8',
    functions: [{ functionId, controlPaths: ['app' as const] }],
  });
  const finalise = (changed: Partial<FinaliseCatalogSetInput> = {}) =>
    service.finalise(me, 2, {
      points: [],
      nothingChanged: true,
      classIds: [25],
      updatedAt,
      ...changed,
    });
  const edit = (points: UpdateCatalogChangePointsInput['points']) =>
    service.updatePoints(me, 2, { points, nothingChanged: false, reason: 'Again', updatedAt });

  beforeEach(() => {
    mock = createPrismaMock();
    changes = catalogHistoryMock();
    service = new CatalogSetReviewsService(mock.prisma, changes.history, catalogReadersMock());
    stored();
    mock.db.catalogClass.findMany.mockResolvedValue([
      { ...catalogClassRow(25), periods: [{ validTo: null }] },
      { ...catalogClassRow(35), periods: [{ validTo: T0 }] },
    ] as never);
    mock.db.catalogChangePoint.findMany.mockResolvedValue([]);
    mock.db.catalogChangePoint.createManyAndReturn.mockResolvedValue([
      { id: 8, sortOrder: 1 },
    ] as never);
    mock.db.catalogFunction.findMany.mockResolvedValue([eco, gone]);
    mock.db.catalogChange.findFirst.mockResolvedValue(null);
  });

  it('locks sets, then functions, then the classes, and only then reads the set', async () => {
    await finalise();
    const locks = mock.db.$executeRaw.mock.calls.map(([sql]) => String(sql));
    expect(locks).toEqual([
      expect.stringContaining('catalog_sets'),
      expect.stringContaining('catalog_functions'),
    ]);
    const order = [
      mock.db.$executeRaw.mock.invocationCallOrder[1]!,
      mock.db.$queryRaw.mock.invocationCallOrder[0]!,
      mock.db.catalogConfiguration.findUnique.mock.invocationCallOrder[0]!,
    ];
    expect(order).toEqual(order.toSorted((a, b) => a - b));
  });

  it('writes one history row for each class that has or had the set', async () => {
    await finalise();
    expect(mock.db.catalogConfiguration.update.mock.calls[0]![0]).toEqual({
      where: { id: 2 },
      data: {
        label: 'final',
        finalisedAt: expect.any(Date),
        finalisedById: 1,
        updatedById: 1,
      },
    });
    const { summary, rows } = changes.recorded();
    expect(summary).toBe('Changed the SW/EEPROM IDs of 2 classes to Final');
    expect(rows.map((r) => [r.entityType, r.entityId, r.classId, r.modelCode])).toEqual([
      ['configuration', 2, 25, 'ACU**X'],
      ['configuration', 2, 35, 'ACU**X'],
    ]);
    expect(rows[0]!.before).not.toHaveProperty('points');
    expect(rows[0]!.after).toMatchObject({ swIndoor: 'SW-2', label: 'final', points: [] });
  });

  it('writes one row without a class for a set no class ever used', async () => {
    mock.db.catalogClass.findMany.mockResolvedValue([]);
    await finalise({ classIds: [] });
    expect(changes.recorded().rows).toMatchObject([{ entityId: 2, classId: null, modelId: null }]);
    expect(mock.db.$queryRaw).not.toHaveBeenCalled();
  });

  it.each([
    [
      'an old set, before its label',
      { label: 'final' } as const,
      { updatedAt: '2026-01-01T00:00:00.000Z' },
      'CATALOG_CHANGED',
    ],
    ['a Final set', { label: 'final' } as const, {}, 'CATALOG_NOT_DEVELOP'],
    ['a class that was not named', {}, { classIds: [35] }, 'CATALOG_CHANGED'],
    ['a function that went', {}, { points: [point(99)] }, 'CATALOG_CHANGED'],
    ['a retired function', {}, { points: [point(3)] }, 'CATALOG_FUNCTION_RETIRED'],
  ])('refuses %s', async (_what, set, body, code) => {
    stored(set);
    await expect(finalise(body)).rejects.toMatchObject({ code });
    expect(mock.db.catalogChangePoint.createManyAndReturn).not.toHaveBeenCalled();
    expect(changes.recordChange).not.toHaveBeenCalled();
  });

  it('says who changed the set, and when, from the set itself', async () => {
    await expect(finalise({ updatedAt: '2026-01-01T00:00:00.000Z' })).rejects.toMatchObject({
      status: 409,
      details: { changedBy: bob, changedAt: updatedAt },
    });
  });

  describe('edit', () => {
    beforeEach(() => {
      stored(reviewed);
      const old = catalogChangePointRow(8, [gone], { sortOrder: 1 });
      mock.db.catalogChangePoint.findMany.mockResolvedValue([old]);
    });

    it('keeps who changed the set to Final and when', async () => {
      await edit([point(1, 8)]);
      expect(mock.db.catalogConfiguration.update.mock.calls[0]![0].data).toEqual({
        ...reviewed,
        updatedById: 1,
      });
      expect(changes.recorded().rows[0]).toMatchObject({
        action: 'points_changed',
        reason: 'Again',
      });
    });

    it('takes a retired function that a point has already, not a new one', async () => {
      await edit([{ ...point(3, 8), text: 'New' }]);
      expect(changes.recordChange).toHaveBeenCalledTimes(1);
      const retired = { code: 'CATALOG_FUNCTION_RETIRED' };
      await expect(edit([point(3, 8), point(3)])).rejects.toMatchObject(retired);
      const more = {
        ...point(3, 8),
        functions: [{ functionId: 3, controlPaths: ['remote' as const] }],
      };
      await expect(edit([more])).rejects.toMatchObject(retired);
    });

    it('writes nothing for the list that is there, and refuses a point of another set', async () => {
      await edit([point(3, 8)]);
      await expect(edit([point(1, 77)])).rejects.toMatchObject({ code: 'CATALOG_CHANGED' });
      expect(mock.db.catalogConfiguration.update).not.toHaveBeenCalled();
      expect(changes.recordChange).not.toHaveBeenCalled();
    });

    it('is only for a set that was reviewed', async () => {
      stored({ label: 'final' });
      await expect(edit([point(1)])).rejects.toMatchObject({ code: 'CATALOG_NOT_REVIEWED' });
    });
  });

  it('goes back to Develop, also without a review, but not from Develop', async () => {
    const reopen = () => service.reopen(me, 2, { reason: 'Not yet', updatedAt });
    await expect(reopen()).rejects.toMatchObject({ code: 'CATALOG_NOT_FINAL' });
    stored({ label: 'final' });
    await reopen();
    expect(mock.db.catalogConfiguration.update.mock.calls[0]![0].data).toEqual({
      label: 'develop',
      finalisedAt: null,
      finalisedById: null,
      updatedById: 1,
    });
    const [row] = changes.recorded().rows;
    expect(row).toMatchObject({
      action: 'reopened',
      reason: 'Not yet',
      after: { label: 'develop' },
    });
    expect([row!.before, row!.after].some((v) => v && 'points' in v)).toBe(false);
  });
});
