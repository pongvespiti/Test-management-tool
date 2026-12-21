import { describe, expect, it } from '@jest/globals';
import { makeRelease } from '@/features/plans/test-fixtures';
import {
  buildScope,
  chartRows,
  excludeValue,
  gateActual,
  gateSign,
  gateThreshold,
  pickRelease,
  progressParts,
  severitySeries,
  verdictCounts,
  wholePercent,
} from './release-summary-format';
import { makeReleaseSummary } from './test-fixtures';

describe('release summary format', () => {
  it('picks the requested release, else the active one, else the newest', () => {
    const releases = [
      makeRelease({ id: 6, status: 'planned' }),
      makeRelease({ id: 5, status: 'active' }),
    ];
    expect(pickRelease(6, releases)).toBe(6);
    expect(pickRelease(99, releases)).toBe(5);
    expect(pickRelease(null, [makeRelease({ id: 7, status: 'planned' })])).toBe(7);
    expect(pickRelease(null, [])).toBeNull();
  });

  it('writes "none" when every status is counted', () => {
    expect(excludeValue([])).toBe('none');
    expect(excludeValue(['rejected', 'closed'])).toBe('rejected,closed');
  });

  it('makes one chart row per build', () => {
    expect(chartRows(makeReleaseSummary())[0]).toEqual({
      name: 'B1',
      builtDate: '2026-11-03',
      found: 2,
      stillOpen: 2,
      critical: 1,
      major: 1,
      minor: 0,
      trivial: 0,
      top_major: 2,
    });
    expect(severitySeries().map((s) => s.key)).toEqual(['critical', 'major', 'minor', 'trivial']);
  });

  it('words the gate criteria', () => {
    expect(gateSign({ kind: 'max', threshold: 0 })).toBe('=');
    expect(gateSign({ kind: 'max', threshold: 2 })).toBe('≤');
    expect(gateSign({ kind: 'min', threshold: 95 })).toBe('≥');
    expect(gateActual({ key: 'passRatePct', actual: 97 })).toBe('97%');
    expect(gateActual({ key: 'openMajor', actual: 1 })).toBe('1');
    expect(gateActual({ key: 'passRatePct', actual: null })).toBe('—');
    expect(gateThreshold({ key: 'executedPct', threshold: 95 })).toBe('95%');
    expect(gateThreshold({ key: 'openCritical', threshold: 0 })).toBe('0');
  });

  it('rounds percentages down and lists the non-zero result shares', () => {
    expect(wholePercent(0.999)).toBe('99%');
    expect(wholePercent(null)).toBe('—');
    const labels = { ok: 'OK', ng: 'NG', blocked: 'Blocked' };
    expect(progressParts(makeReleaseSummary().progress, labels)).toEqual(['75% OK', '25% NG']);
    expect(progressParts({ ...makeReleaseSummary().progress, total: 0 }, labels)).toEqual([]);
  });

  it('counts the cases behind the pass rate like passRateOf', () => {
    const counts = { untested: 2, ok: 3, ng: 1, ok_cond: 1, blocked: 2, nt: 1, na: 4 };
    expect(verdictCounts(counts)).toEqual({ passed: 4, verdicts: 7 });
    expect(verdictCounts({ ...counts, ok: 0, ok_cond: 0, ng: 0, blocked: 0 })).toEqual({
      passed: 0,
      verdicts: 0,
    });
  });

  it('tells all builds from a chosen few', () => {
    const builds = makeReleaseSummary().builds;
    expect(buildScope({ builds, selectedBuildIds: [] })).toEqual({ all: true, count: 2 });
    expect(buildScope({ builds, selectedBuildIds: [2] })).toEqual({
      all: false,
      shown: 1,
      count: 2,
    });
  });
});
