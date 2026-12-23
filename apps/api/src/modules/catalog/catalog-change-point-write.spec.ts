import { beforeEach, describe, expect, it } from '@jest/globals';
import { catalogChangePointRow, catalogFunctionRow } from '../../../test/unit/catalog-fixtures.js';
import { createPrismaMock, type PrismaMock } from '../../../test/unit/prisma-mock.js';
import type { Tx } from '../../prisma/prisma.service.js';
import { toCatalogChangePointDTO } from './catalog-change-point.mapper.js';
import { changesPoints, savePoints, type WantedPoint } from './catalog-change-point-write.js';

const eco = catalogFunctionRow(1);
const fan = catalogFunctionRow(2);
/** Points 8 and 9, both App of Eco. */
const stored = [
  catalogChangePointRow(8, [eco], { sortOrder: 1 }),
  catalogChangePointRow(9, [eco], { sortOrder: 2 }),
];
const wanted = (id: number, changed: Partial<WantedPoint> = {}): WantedPoint => ({
  id,
  text: `Change ${id}`,
  decision: 'test_again',
  reason: `Reason ${id}`,
  functions: [{ functionId: 1, controlPaths: ['app'] }],
  ...changed,
});

describe('changesPoints', () => {
  it.each([
    ['the same list', [wanted(8), wanted(9)], false],
    ['another order', [wanted(9), wanted(8)], true],
    ['one less', [wanted(8)], true],
    ['another text', [wanted(8, { text: 'New' }), wanted(9)], true],
    ['a point typed again', [wanted(8), { ...wanted(9), id: null }], true],
    [
      'one more path',
      [wanted(8, { functions: [{ functionId: 1, controlPaths: ['app', 'remote'] }] }), wanted(9)],
      true,
    ],
  ])('%s', (_what, list, changes) => {
    expect(changesPoints(stored, list)).toBe(changes);
  });
});

describe('savePoints', () => {
  const at = new Date('2026-12-20T03:00:00.000Z');
  let mock: PrismaMock;
  const save = (...list: WantedPoint[]) =>
    savePoints(mock.db as unknown as Tx, { userId: 1, at }, 2, stored, list);
  const updates = () => mock.db.catalogChangePoint.update.mock.calls.map(([a]) => a);
  const decided = { decidedById: 1, decidedAt: at };

  beforeEach(() => {
    mock = createPrismaMock();
    mock.db.catalogChangePoint.createManyAndReturn.mockResolvedValue([
      { id: 30, sortOrder: 2 },
    ] as never);
  });

  it('withdraws what is not named and adds what is new, decided now', async () => {
    await save(wanted(8), { ...wanted(9), id: null });
    expect(mock.db.catalogChangePoint.updateMany.mock.calls).toEqual([
      [{ where: { id: { in: [9] } }, data: { withdrawnAt: at, updatedById: 1 } }],
    ]);
    expect(updates()).toEqual([]);
    expect(mock.db.catalogChangePoint.createManyAndReturn.mock.calls[0]![0]!.data).toMatchObject([
      { configurationId: 2, text: 'Change 9', sortOrder: 2, ...decided },
    ]);
    expect(mock.db.catalogChangePointFunction.createMany.mock.calls[0]![0]!.data).toEqual([
      { changePointId: 30, functionId: 1, controlPath: 'app' },
    ]);
  });

  it('keeps who decided when only the text or the place changes', async () => {
    await save(wanted(9, { text: 'New' }), wanted(8));
    expect(updates()).toHaveLength(2);
    for (const { data } of updates()) expect(data).not.toHaveProperty('decidedById');
    expect(updates()[0]).toMatchObject({ where: { id: 9 }, data: { text: 'New', sortOrder: 1 } });
  });

  it.each<[string, Partial<WantedPoint>]>([
    ['the decision', { decision: 'no_new_test' }],
    ['the reason', { reason: 'Other' }],
    ['the functions', { functions: [{ functionId: fan.id, controlPaths: ['remote'] }] }],
  ])('is decided anew with %s', async (_what, changed) => {
    await save(wanted(8, changed), wanted(9));
    expect(updates()).toMatchObject([{ where: { id: 8 }, data: decided }]);
  });

  it('writes only the function rows that differ', async () => {
    await save(
      wanted(8, { functions: [{ functionId: fan.id, controlPaths: ['remote'] }] }),
      wanted(9),
    );
    expect(mock.db.catalogChangePointFunction.deleteMany.mock.calls).toEqual([
      [{ where: { changePointId: 8, OR: [{ functionId: 1, controlPath: 'app' }] } }],
    ]);
    expect(mock.db.catalogChangePointFunction.createMany.mock.calls[0]![0]!.data).toEqual([
      { changePointId: 8, functionId: 2, controlPath: 'remote' },
    ]);
  });
});

it('shows a function once with its paths, in the order of the lists', () => {
  const retired = catalogFunctionRow(3, { retiredAt: new Date() });
  const row = (fn: typeof fan, controlPath: 'app' | 'remote') => ({
    changePointId: 8,
    functionId: fn.id,
    controlPath,
    function: fn,
  });
  const functions = [row(retired, 'app'), row(eco, 'remote'), row(eco, 'app')];
  expect(toCatalogChangePointDTO(catalogChangePointRow(8, [], { functions }))).toMatchObject({
    functions: [
      { functionId: 1, name: 'F1', controlPaths: ['app', 'remote'], retired: false },
      { functionId: 3, controlPaths: ['app'], retired: true },
    ],
  });
});
