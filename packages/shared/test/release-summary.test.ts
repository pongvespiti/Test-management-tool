import { describe, expect, it } from '@jest/globals';
import {
  COUNT_ALL_STATUSES,
  DEFAULT_RELEASE_GATE,
  evaluateReleaseGate,
  releaseGateSchema,
  reportReleaseSummaryQuerySchema,
  resolveReleaseGate,
  updateProjectSchema,
} from '../src';

describe('releaseGateSchema / resolveReleaseGate', () => {
  it('accepts whole numbers within the limits', () => {
    const gate = { maxOpenCritical: 1, maxOpenMajor: 5, minExecutedPct: 90, minPassRatePct: 80 };
    expect(releaseGateSchema.parse(gate)).toEqual(gate);
    expect(updateProjectSchema.parse({ releaseGate: gate }).releaseGate).toEqual(gate);
  });

  it('refuses percentages above 100, negatives and fractions', () => {
    const base = DEFAULT_RELEASE_GATE;
    expect(releaseGateSchema.safeParse({ ...base, minExecutedPct: 101 }).success).toBe(false);
    expect(releaseGateSchema.safeParse({ ...base, maxOpenMajor: -1 }).success).toBe(false);
    expect(releaseGateSchema.safeParse({ ...base, minPassRatePct: 9.5 }).success).toBe(false);
  });

  it('falls back to the defaults when nothing or something old is stored', () => {
    expect(resolveReleaseGate(null)).toEqual(DEFAULT_RELEASE_GATE);
    expect(resolveReleaseGate({ maxOpenCritical: 'x' })).toEqual(DEFAULT_RELEASE_GATE);
    expect(DEFAULT_RELEASE_GATE).toEqual({
      maxOpenCritical: 0,
      maxOpenMajor: 2,
      minExecutedPct: 95,
      minPassRatePct: 95,
    });
  });
});

describe('reportReleaseSummaryQuerySchema', () => {
  it('needs a release and reads builds and not-counted statuses', () => {
    expect(
      reportReleaseSummaryQuerySchema.parse({ releaseId: '4', builds: '3,5', exclude: 'rejected' }),
    ).toEqual({ releaseId: 4, builds: [3, 5], exclude: ['rejected'] });
    expect(reportReleaseSummaryQuerySchema.safeParse({}).success).toBe(false);
  });

  it('reads "none" or an empty exclude as "count everything" and refuses unknown statuses', () => {
    expect(
      reportReleaseSummaryQuerySchema.parse({ releaseId: '1', exclude: COUNT_ALL_STATUSES })
        .exclude,
    ).toEqual([]);
    expect(reportReleaseSummaryQuerySchema.parse({ releaseId: '1', exclude: '' }).exclude).toEqual(
      [],
    );
    expect(
      reportReleaseSummaryQuerySchema.safeParse({ releaseId: '1', exclude: 'gone' }).success,
    ).toBe(false);
  });
});

describe('evaluateReleaseGate', () => {
  const facts = { openCritical: 0, openMajor: 2, executed: 0.95, passRate: 0.97 };

  it('is ready when every criterion is met, limits included', () => {
    const r = evaluateReleaseGate(DEFAULT_RELEASE_GATE, facts);
    expect(r.ready).toBe(true);
    expect(r.met).toBe(4);
    expect(r.criteria.map((c) => [c.key, c.actual, c.passed])).toEqual([
      ['openCritical', 0, true],
      ['openMajor', 2, true],
      ['executedPct', 95, true],
      ['passRatePct', 97, true],
    ]);
  });

  it('rounds percentages down so 94.9% fails a 95% gate', () => {
    const r = evaluateReleaseGate(DEFAULT_RELEASE_GATE, { ...facts, executed: 0.949 });
    expect(r.criteria[2]).toMatchObject({ actual: 94, passed: false });
    expect(r.ready).toBe(false);
    expect(r.met).toBe(3);
  });

  it('fails too many open defects and a missing pass rate', () => {
    const r = evaluateReleaseGate(DEFAULT_RELEASE_GATE, {
      openCritical: 1,
      openMajor: 3,
      executed: 1,
      passRate: null,
    });
    expect(r.criteria.map((c) => c.passed)).toEqual([false, false, true, false]);
    expect(r.criteria[3]?.actual).toBeNull();
  });
});
