import { beforeEach, describe, expect, it } from '@jest/globals';
import { catalogIdsOf, type CorrectCatalogSetInput, type RecordCatalogSetInput } from '@tmt/shared';
import {
  catalogChangePointRow,
  catalogClassRow,
  catalogFunctionRow,
  catalogHistoryMock,
  catalogPeriodRow,
  catalogSetRow,
  catalogReadersMock,
} from '../../../test/unit/catalog-fixtures.js';
import { authUser } from '../../../test/unit/fixtures.js';
import { createPrismaMock, type PrismaMock } from '../../../test/unit/prisma-mock.js';
import { CatalogSetsService } from './catalog-sets.service.js';
import type { ClassOfModelRow } from './catalog.queries.js';

describe('CatalogSetsService', () => {
  const me = authUser();
  /** Set 1 until 14 November, set 2 since then. */
  const periods = [
    catalogPeriodRow(12, 2, '2026-11-14'),
    catalogPeriodRow(11, 1, null, '2026-11-14'),
  ];
  let mock: PrismaMock;
  let service: CatalogSetsService;
  let changes: ReturnType<typeof catalogHistoryMock>;

  /** What the lock finds. */
  const locked = (...rows: ClassOfModelRow[]) =>
    mock.db.catalogClass.findMany.mockResolvedValueOnce(rows);
  const calls = (method: 'create' | 'update' | 'delete') =>
    mock.db.catalogClassConfiguration[method].mock.calls.map(([args]) => args);

  beforeEach(() => {
    mock = createPrismaMock();
    changes = catalogHistoryMock();
    service = new CatalogSetsService(mock.prisma, changes.history, catalogReadersMock());
    mock.db.catalogClass.findMany.mockResolvedValue([]);
    mock.db.catalogClass.findUnique.mockResolvedValue(catalogClassRow(25));
    mock.db.catalogChange.findFirst.mockResolvedValue(null);
    mock.db.catalogConfiguration.findUnique.mockResolvedValue(null);
    mock.db.catalogChangePoint.findMany.mockResolvedValue([]);
  });

  describe('record', () => {
    const body = (changed: Partial<RecordCatalogSetInput> = {}): RecordCatalogSetInput => ({
      ...catalogIdsOf(catalogSetRow(3)),
      label: 'develop',
      validFrom: '2026-11-26',
      currentPeriodId: 12,
      ...changed,
    });

    it('takes the lock of the sets first, ends the old period and then opens the new one', async () => {
      locked(catalogClassRow(25, { periods }));
      mock.db.catalogConfiguration.create.mockResolvedValue(catalogSetRow(3));
      await service.record(me, 25, body());
      expect(mock.db.catalogConfiguration.create.mock.calls[0]![0].data).toEqual({
        ...catalogIdsOf(catalogSetRow(3)),
        label: 'develop',
        createdById: 1,
        updatedById: 1,
      });
      const start = new Date('2026-11-26T00:00:00.000Z');
      expect(calls('update')).toEqual([
        { where: { id: 12 }, data: { validTo: start, updatedById: 1 } },
      ]);
      expect(calls('create')).toEqual([
        {
          data: {
            classId: 25,
            configurationId: 3,
            validFrom: start,
            validTo: null,
            source: 'manual',
            importId: null,
            proposalId: null,
            createdById: 1,
            updatedById: 1,
          },
        },
      ]);
      const order = [
        mock.db.$executeRaw.mock,
        mock.db.$queryRaw.mock,
        mock.db.catalogClass.findMany.mock,
        mock.db.catalogClassConfiguration.update.mock,
        mock.db.catalogClassConfiguration.create.mock,
        changes.recordChange.mock,
      ].map((m) => m.invocationCallOrder[0]!);
      expect(order).toEqual(order.toSorted((a, b) => a - b));
      expect(changes.recorded()).toEqual({
        userId: 1,
        summary: 'Recorded SW/EEPROM IDs of class ACU25X',
        rows: [
          {
            entityType: 'class',
            entityId: 25,
            modelId: 1,
            modelCode: 'ACU**X',
            classId: 25,
            action: 'recorded',
            before: expect.objectContaining({ swIndoor: 'SW-2', validFrom: '2026-11-14' }),
            after: expect.objectContaining({ swIndoor: 'SW-3', validFrom: '2026-11-26' }),
          },
        ],
      });
      // The time of the class is the token of PATCH.
      expect(mock.db.catalogClass.update).not.toHaveBeenCalled();
    });

    it('answers the same set before another label', async () => {
      locked(catalogClassRow(25, { periods }));
      mock.db.catalogConfiguration.findUnique.mockResolvedValue(catalogSetRow(2));
      await expect(service.record(me, 25, body({ label: 'final' }))).rejects.toMatchObject({
        code: 'CATALOG_SAME_SET',
      });
    });

    it('saves nothing when the set has another label', async () => {
      locked(catalogClassRow(25, { periods }));
      mock.db.catalogConfiguration.findUnique.mockResolvedValue(
        catalogSetRow(3, { label: 'final' }),
      );
      mock.db.catalogClass.findMany.mockResolvedValueOnce([{ code: 'ACU60X' }] as never);
      mock.db.catalogClass.count.mockResolvedValue(7);
      await expect(service.record(me, 25, body())).rejects.toMatchObject({
        status: 409,
        code: 'CATALOG_SET_LABEL',
        details: { label: 'final', classCodes: ['ACU60X'], classCount: 7 },
      });
      expect(calls('update')).toEqual([]);
      expect(changes.recordChange).not.toHaveBeenCalled();
    });

    describe('a set that was corrected away', () => {
      const finalisedAt = new Date('2026-12-17T03:00:00.000Z');
      const reviewed = { label: 'final', finalisedAt, finalisedById: 2, correctedToId: 9 } as const;
      const recordAgain = async (
        old: Parameters<typeof catalogSetRow>[1],
        label: 'develop' | 'final',
      ) => {
        locked(catalogClassRow(25));
        mock.db.catalogConfiguration.findUnique.mockResolvedValue(catalogSetRow(3, old));
        mock.db.catalogConfiguration.update.mockResolvedValue(catalogSetRow(3, { label }));
        await service.record(me, 25, body({ label, currentPeriodId: null }));
        return changes.recorded().rows;
      };

      it('counts as new: the label that comes, no review and no points', async () => {
        const fan = catalogFunctionRow(5);
        mock.db.catalogChangePoint.findMany.mockResolvedValue([catalogChangePointRow(8, [fan])]);
        const rows = await recordAgain(reviewed, 'develop');
        expect(mock.db.catalogConfiguration.update.mock.calls[0]![0]).toEqual({
          where: { id: 3 },
          data: {
            label: 'develop',
            finalisedAt: null,
            finalisedById: null,
            correctedToId: null,
            updatedById: 1,
          },
        });
        expect(mock.db.catalogChangePoint.updateMany.mock.calls[0]![0]).toMatchObject({
          where: { configurationId: 3, withdrawnAt: null },
          data: { withdrawnAt: expect.any(Date), updatedById: 1 },
        });
        expect(rows).toMatchObject([
          { entityType: 'class', action: 'recorded', before: null, after: { label: 'develop' } },
          {
            entityType: 'configuration',
            entityId: 3,
            action: 'recorded',
            classId: 25,
            modelId: 1,
            modelCode: 'ACU**X',
            before: { swIndoor: 'SW-3', label: 'final', points: [{ text: 'Change 8' }] },
            after: { swIndoor: 'SW-3', label: 'develop' },
          },
        ]);
        expect(rows[1]!.after).not.toHaveProperty('points');
      });

      it.each([
        ['another label', { label: 'final', correctedToId: 9 } as const, 'develop' as const],
        ['a review without points', reviewed, 'final' as const],
      ])('tells of %s that is dropped', async (_, old, label) => {
        expect(await recordAgain(old, label)).toHaveLength(2);
      });

      it('says nothing of a drop when there is nothing to lose', async () => {
        const rows = await recordAgain({ correctedToId: 9 }, 'develop');
        expect(rows).toMatchObject([{ entityType: 'class' }]);
        expect(rows).toHaveLength(1);
        expect(mock.db.catalogConfiguration.update).toHaveBeenCalledTimes(1);
      });
    });

    it.each([
      ['a class that went', [], 'CATALOG_CLASS_NOT_FOUND'],
      [
        'a retired class',
        [catalogClassRow(25, { retiredAt: new Date(), periods })],
        'CATALOG_CLASS_RETIRED',
      ],
      [
        'a class of a retired model',
        [catalogClassRow(25, { model: { code: 'ACU**X', retiredAt: new Date() }, periods })],
        'CATALOG_CLASS_RETIRED',
      ],
      ['another current period', [catalogClassRow(25)], 'CATALOG_CHANGED'],
    ])('refuses %s', async (_, rows, code) => {
      locked(...rows);
      await expect(service.record(me, 25, body())).rejects.toMatchObject({ code });
      expect(mock.db.catalogConfiguration.create).not.toHaveBeenCalled();
    });
  });

  describe('correct', () => {
    const right = catalogSetRow(3);
    const body = (changed: Partial<CorrectCatalogSetInput> = {}): CorrectCatalogSetInput => ({
      ...catalogIdsOf(right),
      classIds: [25],
      reason: 'Read again',
      ...changed,
    });
    /** Set 2 is the wrong one; these IDs belong to `found`. */
    const sets = (found: ReturnType<typeof catalogSetRow> | null) =>
      mock.db.catalogConfiguration.findUnique
        .mockResolvedValueOnce(catalogSetRow(2))
        .mockResolvedValueOnce(found)
        .mockResolvedValue(right);

    it('writes the period anew, and points at the right set once nothing uses the wrong one', async () => {
      for (const left of [1, 0]) {
        sets(right);
        locked(catalogClassRow(25, { periods }));
        mock.db.catalogClassConfiguration.count.mockResolvedValueOnce(left);
        await expect(service.correct(me, 2, body())).resolves.toMatchObject({ id: 3 });
        expect(mock.db.catalogConfiguration.update).toHaveBeenCalledTimes(left === 0 ? 1 : 0);
      }
      expect(mock.db.catalogConfiguration.update.mock.calls[0]![0]).toEqual({
        where: { id: 2 },
        data: { correctedToId: 3, updatedById: 1 },
      });
      expect(calls('delete')[0]).toEqual({ where: { id: 12 } });
      expect(calls('create')[0]).toMatchObject({ data: { configurationId: 3, validTo: null } });
      expect(changes.recordChange.mock.calls[0]!.slice(2)).toMatchObject([
        'Corrected SW/EEPROM IDs of class ACU25X',
        [
          {
            action: 'corrected',
            reason: 'Read again',
            before: { swIndoor: 'SW-2', validFrom: '2026-11-14' },
            after: { swIndoor: 'SW-3', validFrom: '2026-11-14' },
          },
        ],
      ]);
    });

    describe('of a reviewed set', () => {
      const finalisedAt = new Date('2026-12-17T03:00:00.000Z');
      const review = { label: 'final', finalisedAt, finalisedById: 2 } as const;
      const fan = catalogFunctionRow(5);
      const points = [catalogChangePointRow(8, [fan]), catalogChangePointRow(9, [fan])];
      const correctTo = async (found: ReturnType<typeof catalogSetRow> | null) => {
        mock.db.catalogConfiguration.findUnique
          .mockResolvedValueOnce(catalogSetRow(2, review))
          .mockResolvedValueOnce(found)
          .mockResolvedValue(right);
        locked(catalogClassRow(25, { periods }));
        mock.db.catalogClassConfiguration.count.mockResolvedValue(1);
        mock.db.catalogConfiguration.create.mockResolvedValue(right);
        mock.db.catalogConfiguration.update.mockResolvedValue(right);
        mock.db.catalogChangePoint.findMany.mockResolvedValue(points);
        mock.db.catalogChangePoint.createManyAndReturn.mockResolvedValue([
          { id: 21, sortOrder: 1 },
          { id: 22, sortOrder: 2 },
        ] as never);
        await service.correct(me, 2, body({ label: 'final' }));
      };
      const copies = () => mock.db.catalogChangePoint.createManyAndReturn.mock.calls;

      it('gives a new set the review and copies of the points, with who decided them', async () => {
        await correctTo(null);
        expect(mock.db.catalogConfiguration.create.mock.calls[0]![0].data).toMatchObject({
          swIndoor: 'SW-3',
          ...review,
          createdById: 1,
        });
        expect(copies()[0]![0]!.data).toMatchObject([
          { configurationId: 3, text: 'Change 8', sortOrder: 1, decidedById: 2, createdById: 1 },
          { configurationId: 3, text: 'Change 9', sortOrder: 2 },
        ]);
        expect(mock.db.catalogChangePointFunction.createMany.mock.calls[0]![0]!.data).toEqual([
          { changePointId: 21, functionId: 5, controlPath: 'app' },
          { changePointId: 22, functionId: 5, controlPath: 'app' },
        ]);
        expect(mock.db.catalogChangePoint.updateMany).not.toHaveBeenCalled();
      });

      it('gives them to a set that was corrected away, whose own points and label go', async () => {
        await correctTo(catalogSetRow(3, { label: 'develop', correctedToId: 2 }));
        expect(mock.db.catalogChangePoint.updateMany.mock.calls[0]![0]).toMatchObject({
          where: { configurationId: 3, withdrawnAt: null },
          data: { withdrawnAt: expect.any(Date) },
        });
        expect(mock.db.catalogConfiguration.update.mock.calls[0]![0]).toEqual({
          where: { id: 3 },
          data: { ...review, correctedToId: null, updatedById: 1 },
        });
        expect(copies()).toHaveLength(1);
      });

      it('leaves a set that is there as it is', async () => {
        await correctTo(catalogSetRow(3, { label: 'final' }));
        expect(mock.db.catalogConfiguration.update).not.toHaveBeenCalled();
        expect(mock.db.catalogChangePoint.updateMany).not.toHaveBeenCalled();
        expect(copies()).toEqual([]);
      });
    });

    it('never marks the set when only a start is wrong', async () => {
      mock.db.catalogConfiguration.findUnique.mockResolvedValue(catalogSetRow(2));
      locked(catalogClassRow(25, { periods }));
      await service.correct(me, 2, {
        ...body(catalogIdsOf(catalogSetRow(2))),
        period: { id: 12, validFrom: '2026-11-20' },
      });
      expect(mock.db.catalogConfiguration.update).not.toHaveBeenCalled();
      expect(changes.recorded().rows[0]!.after).toMatchObject({ validFrom: '2026-11-20' });
    });

    it('refuses a correction that changes nothing', async () => {
      mock.db.catalogConfiguration.findUnique.mockResolvedValue(catalogSetRow(2));
      locked(catalogClassRow(25, { periods }));
      await expect(
        service.correct(me, 2, body(catalogIdsOf(catalogSetRow(2)))),
      ).rejects.toMatchObject({ status: 422, code: 'CATALOG_NOTHING_TO_CORRECT' });
    });

    it('refuses a period of no chosen class, a class without the set and one that went', async () => {
      const changed = { status: 409, code: 'CATALOG_CHANGED' };
      sets(right);
      locked(catalogClassRow(25, { periods }));
      const period = { id: 99, validFrom: null };
      await expect(service.correct(me, 2, body({ period }))).rejects.toMatchObject(changed);
      sets(right);
      locked(catalogClassRow(25));
      await expect(service.correct(me, 2, body())).rejects.toMatchObject(changed);
      sets(right);
      locked(catalogClassRow(25, { periods }));
      await expect(service.correct(me, 2, body({ classIds: [25, 60] }))).rejects.toMatchObject(
        changed,
      );
      expect(changes.recordChange).not.toHaveBeenCalled();
    });

    it('accepts only the label the right set has', async () => {
      const final = catalogSetRow(3, { label: 'final' });
      for (const label of [undefined, 'develop'] as const) {
        sets(final);
        locked(catalogClassRow(25, { periods }));
        await expect(service.correct(me, 2, body({ label }))).rejects.toMatchObject({
          code: 'CATALOG_SET_LABEL',
          details: { label: 'final' },
        });
      }
      sets(final);
      locked(catalogClassRow(25, { periods }));
      await service.correct(me, 2, body({ label: 'final' }));
      expect(changes.recorded().rows[0]!.after).toMatchObject({ label: 'final' });
    });
  });

  it('tells apart who uses a set now and who used it', async () => {
    mock.db.catalogConfiguration.findUnique.mockResolvedValue(catalogSetRow(1));
    locked(
      catalogClassRow(25, { periods: [catalogPeriodRow(1, 1, null)] }),
      catalogClassRow(35, { periods: [catalogPeriodRow(2, 1, null, '2026-11-14')] }),
      catalogClassRow(60, {
        periods: [catalogPeriodRow(3, 1, null)],
        model: { code: 'ACU**X', retiredAt: new Date() },
      }),
    );
    await expect(service.get(me, 1)).resolves.toMatchObject({
      id: 1,
      currentClasses: [
        { code: 'ACU25X', modelCode: 'ACU**X', retired: false },
        { code: 'ACU60X', retired: true },
      ],
      pastClasses: [{ code: 'ACU35X' }],
    });
  });
});
