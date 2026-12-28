import { describe, expect, it } from '@jest/globals';
import {
  approveCatalogPeriod,
  catalogPeriodWrites,
  correctCatalogPeriods,
  earlierCatalogPeriod,
  recordCatalogPeriod,
  type CatalogPeriodCorrection,
  type CatalogPeriodPlan,
  type CatalogPeriodSpan,
  type CatalogStoredPeriod,
} from '../src';

const TODAY = '2026-12-23';
const [A, B, C] = [1, 2, 3];

type Short = [set: number | null, from: string | null, to: string | null];

const day = (d: number) => `2026-12-${String(d).padStart(2, '0')}`;
const stored = (...rows: Short[]): CatalogStoredPeriod[] =>
  rows.map(([configurationId, validFrom, validTo], i) => ({
    id: i + 11,
    configurationId: configurationId!,
    validFrom,
    validTo,
  }));
const short = (periods: readonly CatalogPeriodSpan[]): Short[] =>
  periods.map((p) => [p.configurationId, p.validFrom, p.validTo]);
/** The periods of a plan, or the problem. */
const outcome = (plan: CatalogPeriodPlan) => (plan.ok ? short(plan.periods) : plan);

const record = (rows: CatalogStoredPeriod[], set: number | null, from: string | null) =>
  outcome(recordCatalogPeriod(rows, { configurationId: set, validFrom: from }, TODAY));
const correct = (rows: CatalogStoredPeriod[], change: CatalogPeriodCorrection) =>
  outcome(correctCatalogPeriods(rows, change, TODAY));

const overlap = (earliestStart: string | null, latestStart: string) => ({
  ok: false,
  problem: 'overlap',
  earliestStart,
  latestStart,
});

describe('recordCatalogPeriod', () => {
  it('the first set may start at any time, or at an unknown one', () => {
    expect(record([], A, day(3))).toEqual([[A, day(3), null]]);
    expect(record([], null, null)).toEqual([[null, null, null]]);
  });

  it('a later set closes the current period on its first day', () => {
    expect(record(stored([A, day(1), null]), B, day(5))).toEqual([
      [A, day(1), day(5)],
      [B, day(5), null],
    ]);
  });

  it('every date is after a start that is not known', () => {
    expect(record(stored([A, null, null]), null, day(1))).toEqual([
      [A, null, day(1)],
      [null, day(1), null],
    ]);
  });

  it('the same start replaces the set', () => {
    expect(record(stored([A, day(1), day(5)], [B, day(5), null]), C, day(5))).toEqual([
      [A, day(1), day(5)],
      [C, day(5), null],
    ]);
    expect(record(stored([A, day(5), null]), B, day(5))).toEqual([[B, day(5), null]]);
  });

  it('going back to the previous set on the same day gives one period', () => {
    expect(record(stored([A, day(1), day(5)], [B, day(5), null]), A, day(5))).toEqual([
      [A, day(1), null],
    ]);
  });

  it('a set used earlier can come back later', () => {
    expect(record(stored([A, null, day(5)], [B, day(5), null]), A, day(6))).toEqual([
      [A, null, day(5)],
      [B, day(5), day(6)],
      [A, day(6), null],
    ]);
  });

  it('takes the latest date and refuses the day after, and a start before the current one', () => {
    const rows = stored([B, day(5), null], [A, day(1), day(5)]);
    expect(record(rows, C, TODAY)).toHaveLength(3);
    expect(record(rows, C, day(24))).toEqual(overlap(day(5), TODAY));
    expect(record(rows, C, day(4))).toEqual(overlap(day(5), TODAY));
    expect(record([], C, day(24))).toEqual(overlap(null, TODAY));
  });

  it('refuses the current set, whatever the date, and a later set without a date', () => {
    const rows = stored([A, day(1), null]);
    expect(record(rows, A, day(5))).toEqual({ ok: false, problem: 'same_set' });
    expect(record(rows, B, null)).toEqual({ ok: false, problem: 'start_required' });
  });

  it('does not change the list it gets', () => {
    const rows = stored([A, day(1), null]);
    record(rows, B, day(5));
    expect(rows).toEqual(stored([A, day(1), null]));
  });
});

describe('approveCatalogPeriod', () => {
  /** A until the 10th, then B. */
  const two = stored([A, day(1), day(10)], [B, day(10), null]);
  const approve = (rows: CatalogStoredPeriod[], from: string | null, readOn = from, set = C) =>
    outcome(approveCatalogPeriod(rows, { configurationId: set, validFrom: from }, TODAY, readOn));
  const refused = overlap(day(10), TODAY);

  it('adds a set read between two periods, closed where the next one starts', () => {
    expect(approve(two, day(5), day(7))).toEqual([
      [A, day(1), day(5)],
      [C, day(5), day(10)],
      [B, day(10), null],
    ]);
  });

  it('adds it before the first period, which keeps its days', () => {
    expect(approve(stored([B, day(10), null]), day(5))).toEqual([
      [C, day(5), day(10)],
      [B, day(10), null],
    ]);
  });

  it('adds it inside a period whose start is not known', () => {
    const rows = stored([A, null, day(10)], [B, day(10), null]);
    expect(approve(rows, day(5))).toEqual([
      [A, null, day(5)],
      [C, day(5), day(10)],
      [B, day(10), null],
    ]);
  });

  it('never touches the current period', () => {
    const plan = approveCatalogPeriod(
      two,
      { configurationId: C, validFrom: day(5) },
      TODAY,
      day(5),
    );
    if (!plan.ok) throw new Error(plan.problem);
    expect(catalogPeriodWrites(two, plan.periods)).toEqual([
      { kind: 'end', id: 11, validTo: day(5) },
      { kind: 'create', configurationId: C, validFrom: day(5), validTo: day(10) },
    ]);
  });

  it('refuses a day on which another set starts, as the order is not known', () => {
    expect(approve(two, day(1))).toEqual(refused);
    expect(earlierCatalogPeriod(two, day(1), day(1))).toMatchObject({ problem: 'same_day' });
  });

  it('refuses when the unit was not read in that time, or on no known day', () => {
    expect(approve(two, day(5), day(10))).toEqual(refused);
    expect(approve(two, day(5), day(4))).toEqual(refused);
    expect(approve(two, day(5), null)).toEqual(refused);
    // Read in a period that starts after the next one.
    const three = stored([A, day(3), day(7)], [B, day(7), day(10)], [C, day(10), null]);
    expect(approve(three, day(2), day(8), 9)).toEqual(refused);
  });

  it('keeps the rules of a typed set from the start of the current one on', () => {
    expect(approve(two, day(10), day(9))).toEqual([
      [A, day(1), day(10)],
      [C, day(10), null],
    ]);
    expect(approve(two, day(12))).toEqual(record(two, C, day(12)));
  });

  it('makes a dated set current when the start of the current one is not known', () => {
    expect(approve(stored([A, null, null]), day(5))).toEqual([
      [A, null, day(5)],
      [C, day(5), null],
    ]);
  });

  it('joins a neighbour that has the same set and leaves the current set as it is', () => {
    expect(approve(two, day(5), day(5), A)).toEqual(short(two));
  });
});

describe('correctCatalogPeriods', () => {
  const rows = stored([A, day(1), day(5)], [B, day(5), day(9)], [C, day(9), null]);

  it('moves every period with the wrong set and no other', () => {
    const again = stored([A, null, day(5)], [B, day(5), day(9)], [A, day(9), null]);
    expect(correct(again, { wrongId: A, rightId: null })).toEqual([
      [null, null, day(5)],
      [B, day(5), day(9)],
      [null, day(9), null],
    ]);
  });

  it('joins with the period before, after, or both', () => {
    expect(correct(rows, { wrongId: B, rightId: A })).toEqual([
      [A, day(1), day(9)],
      [C, day(9), null],
    ]);
    expect(correct(rows, { wrongId: B, rightId: C })).toEqual([
      [A, day(1), day(5)],
      [C, day(5), null],
    ]);
    const back = stored([A, null, day(5)], [B, day(5), day(9)], [A, day(9), null]);
    expect(correct(back, { wrongId: B, rightId: A })).toEqual([[A, null, null]]);
  });

  it('does not join over a gap', () => {
    const gap = stored([A, day(1), day(3)], [B, day(5), null]);
    expect(correct(gap, { wrongId: B, rightId: A })).toEqual([
      [A, day(1), day(3)],
      [A, day(5), null],
    ]);
  });

  it.each([2, 8])('a new start (%i) moves the end of the period before', (d) => {
    const start = { periodId: 12, validFrom: day(d) };
    expect(correct(rows, { wrongId: B, rightId: B, start })).toEqual([
      [A, day(1), day(d)],
      [B, day(d), day(9)],
      [C, day(9), null],
    ]);
  });

  it('changes the set and the start together', () => {
    const start = { periodId: 12, validFrom: day(3) };
    expect(correct(rows, { wrongId: B, rightId: A, start })).toEqual([
      [A, day(1), day(9)],
      [C, day(9), null],
    ]);
  });

  it('a start stays after the start before it and before its own end', () => {
    for (const d of [1, 9])
      expect(
        correct(rows, {
          wrongId: B,
          rightId: B,
          start: { periodId: 12, validFrom: day(d) },
        }),
      ).toEqual(overlap(day(2), day(8)));
    expect(
      correct(rows, { wrongId: C, rightId: C, start: { periodId: 13, validFrom: day(24) } }),
    ).toEqual(overlap(day(6), TODAY));
  });

  it('only the first period may have an unknown start', () => {
    const unknown = (wrongId: number, periodId: number) =>
      correct(rows, { wrongId, rightId: wrongId, start: { periodId, validFrom: null } });
    expect(unknown(A, 11)).toEqual([
      [A, null, day(5)],
      [B, day(5), day(9)],
      [C, day(9), null],
    ]);
    expect(unknown(B, 12)).toEqual(overlap(day(2), day(8)));
  });

  it('an unknown start gets a date, and any date is after an unknown start', () => {
    const open = stored([A, null, day(5)], [B, day(5), null]);
    expect(
      correct(open, { wrongId: A, rightId: A, start: { periodId: 11, validFrom: day(4) } }),
    ).toEqual([
      [A, day(4), day(5)],
      [B, day(5), null],
    ]);
    expect(
      correct(open, { wrongId: B, rightId: B, start: { periodId: 12, validFrom: '1999-01-01' } }),
    ).toEqual([
      [A, null, '1999-01-01'],
      [B, '1999-01-01', null],
    ]);
  });

  it('says when the class or the named period does not have the wrong set', () => {
    const notUsed = { ok: false, problem: 'not_used' };
    expect(correct(rows, { wrongId: 99, rightId: A })).toEqual(notUsed);
    for (const periodId of [11, 99])
      expect(
        correct(rows, { wrongId: B, rightId: B, start: { periodId, validFrom: day(5) } }),
      ).toEqual(notUsed);
  });

  it('gives no writes when nothing changes', () => {
    const plan = correctCatalogPeriods(
      rows,
      { wrongId: B, rightId: B, start: { periodId: 12, validFrom: day(5) } },
      TODAY,
    );
    expect(plan.ok && catalogPeriodWrites(rows, plan.periods)).toEqual([]);
  });
});

describe('catalogPeriodWrites', () => {
  it('closes the current period before the new one is made', () => {
    const rows = stored([A, day(1), null]);
    expect(
      catalogPeriodWrites(rows, [
        { configurationId: null, validFrom: day(5), validTo: null },
        { configurationId: A, validFrom: day(1), validTo: day(5) },
      ]),
    ).toEqual([
      { kind: 'end', id: 11, validTo: day(5) },
      { kind: 'create', configurationId: null, validFrom: day(5), validTo: null },
    ]);
  });

  it('a replaced set and a moved start get a new row, so the old period id is gone', () => {
    const rows = stored([A, day(5), null]);
    for (const wanted of [
      { configurationId: B, validFrom: day(5), validTo: null },
      { configurationId: A, validFrom: day(4), validTo: null },
    ])
      expect(catalogPeriodWrites(rows, [wanted])).toEqual([
        { kind: 'remove', id: 11 },
        { kind: 'create', ...wanted },
      ]);
  });

  it('removes a joined period before the other one grows', () => {
    const rows = stored([A, day(1), day(5)], [B, day(5), null]);
    expect(
      catalogPeriodWrites(rows, [{ configurationId: A, validFrom: day(1), validTo: null }]),
    ).toEqual([
      { kind: 'remove', id: 12 },
      { kind: 'end', id: 11, validTo: null },
    ]);
  });
});

/** Does what PostgreSQL checks after every single write. */
function assertAllowed(rows: readonly CatalogStoredPeriod[]) {
  const from = (p: CatalogPeriodSpan) => p.validFrom ?? '';
  const to = (p: CatalogPeriodSpan) => p.validTo ?? '9999';
  for (const p of rows) if (!(from(p) < to(p))) throw new Error('empty period');
  for (const [i, a] of rows.entries())
    for (const b of rows.slice(i + 1))
      if (from(a) < to(b) && from(b) < to(a)) throw new Error('periods overlap');
}

describe('many changes in a row', () => {
  /** Small repeatable random numbers. */
  function randomOf(seed: number) {
    let state = seed;
    return (n: number) => {
      state = (state * 1_103_515_245 + 12_345) % 2_147_483_648;
      return Math.floor((state / 2_147_483_648) * n);
    };
  }

  it('never overlap, leave no gap and no equal neighbours', () => {
    let nextId = 1;
    let done = 0;
    for (let seed = 1; seed <= 300; seed++) {
      const random = randomOf(seed);
      const date = () => (random(8) === 0 ? null : day(1 + random(25)));
      let rows: CatalogStoredPeriod[] = [];
      for (let step = 0; step < 12; step++) {
        const set = 1 + random(4);
        const named = rows[random(rows.length)];
        const plan =
          named && random(2) === 0
            ? correctCatalogPeriods(
                rows,
                {
                  wrongId: named.configurationId,
                  rightId: set,
                  ...(random(2) === 0 && { start: { periodId: named.id, validFrom: date() } }),
                },
                TODAY,
              )
            : recordCatalogPeriod(rows, { configurationId: set, validFrom: date() }, TODAY);
        if (!plan.ok) continue;
        done++;
        for (const write of catalogPeriodWrites(rows, plan.periods)) {
          if (write.kind === 'remove') rows = rows.filter((p) => p.id !== write.id);
          else if (write.kind === 'end')
            rows = rows.map((p) => (p.id === write.id ? { ...p, validTo: write.validTo } : p));
          else {
            const { configurationId, validFrom, validTo } = write;
            rows = [
              ...rows,
              { id: nextId++, configurationId: configurationId!, validFrom, validTo },
            ];
          }
          assertAllowed(rows);
        }
        rows = rows.toSorted((a, b) => (a.validFrom ?? '').localeCompare(b.validFrom ?? ''));
        expect(short(rows)).toEqual(short(plan.periods));
        expect(rows.at(-1)!.validTo).toBeNull();
        for (const [i, p] of rows.slice(1).entries()) {
          expect(p.validFrom).toBe(rows[i]!.validTo);
          expect(p.configurationId).not.toBe(rows[i]!.configurationId);
        }
      }
    }
    expect(done).toBeGreaterThan(1000);
  });
});
