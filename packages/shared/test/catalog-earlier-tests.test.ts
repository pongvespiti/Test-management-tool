import { describe, expect, it } from '@jest/globals';
import {
  compareTests,
  earlierTestState,
  isEarlierTest,
  listCatalogModelRunsQuerySchema,
  type CaseCounts,
} from '../src/index';

describe('isEarlierTest', () => {
  it('needs a linked set and a case that is OK, OK with condition or NG', () => {
    for (const status of ['ok', 'ok_cond', 'ng'] as const)
      expect([status, isEarlierTest(4, { [status]: 1, untested: 9 })]).toEqual([status, true]);
    for (const status of ['untested', 'blocked', 'nt', 'na'] as const)
      expect([status, isEarlierTest(4, { [status]: 3 })]).toEqual([status, false]);
    expect(isEarlierTest(4, {})).toBe(false);
    // Waiting, rejected, withdrawn or only copied: no set.
    expect(isEarlierTest(null, { ok: 5 })).toBe(false);
  });
});

describe('earlierTestState', () => {
  const state = (counts: CaseCounts, planCompleted = false) => {
    const { state: name, cases } = earlierTestState(counts, { planCompleted });
    return [name, cases];
  };

  it('takes the first that fits', () => {
    expect(state({ ng: 2, untested: 3, ok: 1 })).toEqual(['ng', 2]);
    expect(state({ untested: 1, blocked: 2, nt: 4, ok: 1 })).toEqual(['in_progress', 0]);
    expect(state({ untested: 1, blocked: 2, nt: 4, ok: 1 }, true)).toEqual(['no_result', 3]);
    expect(state({ blocked: 1, ok: 1 })).toEqual(['in_progress', 0]);
    expect(state({ nt: 2, ok_cond: 1, ok: 1 }, true)).toEqual(['nt', 2]);
    expect(state({ ok_cond: 1, ok: 4, na: 2 })).toEqual(['ok_cond', 1]);
    expect(state({ ok: 4, na: 2 })).toEqual(['done', 0]);
    expect(state({ ng: 1 }, true)).toEqual(['ng', 1]);
  });
});

describe('compareTests', () => {
  const test = (runId: number, testedOn: string | null, recordedOn = '2026-12-01') => ({
    runId,
    testedOn,
    recordedOn,
  });

  it('puts the newest first; without a test date the day the unit was recorded counts', () => {
    const tests = [
      test(1, '2026-12-10'),
      test(2, null, '2026-12-12'),
      test(3, '2026-12-14', '2026-11-01'),
      test(4, '2026-12-12'),
      test(5, null, '2026-11-30'),
    ];
    expect(tests.toSorted(compareTests).map((t) => t.runId)).toEqual([3, 4, 2, 1, 5]);
    expect([...tests].reverse().sort(compareTests)[0]?.runId).toBe(3);
  });
});

describe('listCatalogModelRunsQuerySchema', () => {
  it('reads the filters of the address', () => {
    expect(
      listCatalogModelRunsQuerySchema.parse({ q: ' RUN-5 ', classId: '7', page: '2' }),
    ).toMatchObject({ q: 'RUN-5', classId: 7, page: 2 });
    expect(listCatalogModelRunsQuerySchema.safeParse({ classId: 'x' }).success).toBe(false);
  });
});
