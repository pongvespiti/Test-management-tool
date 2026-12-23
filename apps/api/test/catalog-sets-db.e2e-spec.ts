/**
 * What PostgreSQL itself guarantees about SW/EEPROM sets and the periods of a class (migration
 * `catalog_configurations`), whatever the services do. Also the demo sets of the seed.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from '@jest/globals';
import {
  catalogIdState,
  catalogPeriodWrites,
  compareSpecs,
  groupByIndoorSw,
  recordCatalogPeriod,
  type CatalogComparePath,
  type CatalogIds,
} from '@tmt/shared';
import { dateOnly, parseDateOnly } from '../src/common/users/user-refs.js';
import { isUniqueViolation } from '../src/common/errors/prisma-errors.js';
import {
  toCatalogModelDetailDTO,
  toCatalogModelDTO,
} from '../src/modules/catalog/catalog.mapper.js';
import { loadModel, MODEL_ROW_INCLUDE } from '../src/modules/catalog/catalog.queries.js';
import { seedCatalog } from '../src/scripts/seed-catalog.js';
import { createTestApp, createUser, truncateAll, type TestApp } from './helpers.js';

const IDS: CatalogIds = {
  swIndoor: 'SW-4120',
  swOutdoor: '',
  eepromIndoor: 'EE-2214',
  eepromOutdoor: '',
};

let t: TestApp;
let classId: number;
let otherClassId: number;
let setId: number;

const addSet = (ids: CatalogIds) =>
  t.prisma.db.catalogConfiguration.create({ data: { ...ids, label: 'develop' } });
const addPeriod = (validFrom: string | null, validTo: string | null, cls = classId) =>
  t.prisma.db.catalogClassConfiguration.create({
    data: {
      classId: cls,
      configurationId: setId,
      validFrom: parseDateOnly(validFrom),
      validTo: parseDateOnly(validTo),
    },
  });
/** The error of a write that has to fail. */
const errorOf = (write: Promise<unknown>): Promise<unknown> =>
  write.then(
    () => {
      throw new Error('the database accepted it');
    },
    (e: unknown) => e,
  );

beforeAll(async () => {
  t = await createTestApp();
});
afterAll(async () => {
  await t.close();
});

beforeEach(async () => {
  await truncateAll(t.prisma);
  const { db } = t.prisma;
  const model = await db.catalogModel.create({
    data: { code: 'ACU**X', codeKey: 'ACU**X', marketStatus: 'current', gen: 'Gen 4' },
  });
  const ids: number[] = [];
  for (const size of [25, 35]) {
    const code = `ACU${size}X`;
    const { id: sizeId } = await db.catalogSize.create({ data: { size } });
    const cls = await db.catalogClass.create({
      data: { modelId: model.id, sizeId, code, codeKey: code },
    });
    ids.push(cls.id);
  }
  [classId, otherClassId] = ids as [number, number];
  setId = (await addSet(IDS)).id;
});

/** How a check or exclusion constraint reaches the services (a unique one is P2002). */
const refusal = (state: '23P01' | '23514', constraint: string) => ({
  code: 'P2039',
  meta: {
    driverAdapterError: {
      cause: { code: state, message: expect.stringContaining(`"${constraint}"`) },
    },
  },
});
const OVERLAP = refusal('23P01', 'catalog_class_configurations_no_overlap');
const NO_DAYS = refusal('23514', 'catalog_class_configurations_days_check');

describe('periods of a class', () => {
  it('may touch: the day a period ends is the first day of the next one', async () => {
    await addPeriod(null, '2026-11-14');
    await addPeriod('2026-11-14', '2026-11-26');
    await addPeriod('2026-11-26', null);
    expect(await t.prisma.db.catalogClassConfiguration.count({ where: { classId } })).toBe(3);
  });

  it('never overlap, also when a start or an end is not known', async () => {
    await addPeriod('2026-11-14', '2026-11-26');
    expect(await errorOf(addPeriod('2026-11-25', '2026-12-01'))).toMatchObject(OVERLAP);
    expect(await errorOf(addPeriod(null, '2026-11-15'))).toMatchObject(OVERLAP);
    expect(await errorOf(addPeriod('2026-11-20', null))).toMatchObject(OVERLAP);
    expect(await errorOf(addPeriod(null, null))).toMatchObject(OVERLAP);
    await addPeriod(null, null, otherClassId);
  });

  it('have one current period at most', async () => {
    await addPeriod('2026-11-14', null);
    const error = await errorOf(addPeriod('2026-11-26', null));
    expect(isUniqueViolation(error, 'catalog_class_configurations_current_key')).toBe(true);
  });

  it('hold at least one day', async () => {
    expect(await errorOf(addPeriod('2026-11-14', '2026-11-14'))).toMatchObject(NO_DAYS);
    expect(await errorOf(addPeriod('2026-11-14', '2026-11-13'))).toMatchObject(NO_DAYS);
  });

  it('keep their class and their set from being deleted', async () => {
    await addPeriod(null, null);
    const { db } = t.prisma;
    expect(await errorOf(db.catalogClass.delete({ where: { id: classId } }))).toMatchObject({
      code: 'P2003',
    });
    expect(await errorOf(db.catalogConfiguration.delete({ where: { id: setId } }))).toMatchObject({
      code: 'P2003',
    });
  });

  it('take the writes of the shared rules one by one, and keep the calendar dates', async () => {
    const { db } = t.prisma;
    const { id } = await addPeriod('2026-11-14', null);
    const next = await addSet({ ...IDS, swIndoor: 'SW-4121' });
    const stored = [{ id, configurationId: setId, validFrom: '2026-11-14', validTo: null }];
    const plan = recordCatalogPeriod(
      stored,
      { configurationId: next.id, validFrom: '2026-11-26' },
      '2026-12-22',
    );
    if (!plan.ok) throw new Error(plan.problem);
    for (const write of catalogPeriodWrites(stored, plan.periods)) {
      if (write.kind === 'end') {
        await db.catalogClassConfiguration.update({
          where: { id: write.id },
          data: { validTo: parseDateOnly(write.validTo) },
        });
      } else if (write.kind === 'create') {
        await db.catalogClassConfiguration.create({
          data: {
            classId,
            configurationId: write.configurationId!,
            validFrom: parseDateOnly(write.validFrom),
            validTo: parseDateOnly(write.validTo),
          },
        });
      }
    }
    const rows = await db.catalogClassConfiguration.findMany({ orderBy: { validFrom: 'asc' } });
    expect(rows.map((r) => [dateOnly(r.validFrom), dateOnly(r.validTo)])).toEqual([
      ['2026-11-14', '2026-11-26'],
      ['2026-11-26', null],
    ]);
  });
});

describe('sets', () => {
  it('exist once per four IDs, also with missing ones', async () => {
    const error = await errorOf(addSet(IDS));
    expect(isUniqueViolation(error, 'catalog_configurations_ids_key')).toBe(true);
    await addSet({ ...IDS, swOutdoor: 'SW-5120' });
  });

  it('have at least one ID', async () => {
    expect(
      await errorOf(addSet({ swIndoor: '', swOutdoor: '', eepromIndoor: '', eepromOutdoor: '' })),
    ).toMatchObject(refusal('23514', 'catalog_configurations_any_id_check'));
  });

  it('lose the pointer to the right set when that one is deleted', async () => {
    const { db } = t.prisma;
    const right = await addSet({ ...IDS, eepromIndoor: 'EE-2216' });
    await db.catalogConfiguration.update({
      where: { id: setId },
      data: { correctedToId: right.id },
    });
    await db.catalogConfiguration.delete({ where: { id: right.id } });
    const wrong = await db.catalogConfiguration.findUniqueOrThrow({ where: { id: setId } });
    expect(wrong.correctedToId).toBeNull();
  });
});

describe('demo sets of the seed', () => {
  it('show every kind of class, and a second run changes nothing', async () => {
    const { db } = t.prisma;
    await truncateAll(t.prisma);
    const { id: userId } = await createUser(t.prisma, 'demo.lead');
    await seedCatalog(t.prisma, userId);
    const counts = async () => [
      await db.catalogConfiguration.count(),
      await db.catalogClassConfiguration.count(),
      await db.catalogChange.count(),
      await db.catalogFunction.count(),
      await db.catalogSpec.count(),
    ];
    const first = await counts();
    await seedCatalog(t.prisma, userId);
    expect(await counts()).toEqual(first);
    // 8 functions; two models with 15 known values each (one path of one function is not known).
    expect(first.slice(-2)).toEqual([8, 30]);

    const { id } = await db.catalogModel.findUniqueOrThrow({ where: { codeKey: 'ACU**X' } });
    const model = toCatalogModelDetailDTO(await loadModel(db, id));
    expect(
      model.classes.map((c) => [c.size, catalogIdState(c.currentSet), c.currentSet?.label]),
    ).toEqual([
      [25, 'complete', 'final'],
      [35, 'complete', 'final'],
      [50, 'partial', 'develop'],
      [60, 'none', undefined],
    ]);
    const periods = model.classes[1]!.periods;
    expect(periods.map((p) => [p.set.swIndoor, p.validFrom, p.validTo])).toEqual([
      ['SW-4120', '2026-11-26', null],
      ['SW-4119', '2026-11-14', '2026-11-26'],
    ]);
    expect(periods[0]).toMatchObject({ source: 'manual', recordedBy: { username: 'demo.lead' } });
    expect(model.classes[1]!.currentSet).toEqual(periods[0]!.set);

    const list = await db.catalogModel.findMany({ include: MODEL_ROW_INCLUDE });
    const { groups, withoutNumber } = groupByIndoorSw(list.map(toCatalogModelDTO));
    const [shared] = groups;
    expect(shared).toMatchObject({ swIndoor: 'SW-4120' });
    expect(shared!.units.map((u) => u.cls.code)).toEqual(['ACK35D', 'ACU35X']);
    expect(withoutNumber.map((u) => u.cls.code)).toContain('ACU60X');

    // Their specs differ, but only via app; one function is not known there.
    const functions = await db.catalogFunction.findMany({ select: { id: true } });
    const specs = await Promise.all(
      shared!.models.map((m) => db.catalogSpec.findMany({ where: { modelId: m.id } })),
    );
    const countsOf = (path: CatalogComparePath) => compareSpecs(functions, specs, path).counts;
    expect(countsOf('app')).toEqual({ same: 5, different: 2, unknown: 1 });
    expect(countsOf('remote')).toEqual({ same: 8, different: 0, unknown: 0 });
    expect(countsOf('both')).toEqual({ same: 5, different: 2, unknown: 1 });
  });
});
