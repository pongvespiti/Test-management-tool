import { describe, expect, it } from '@jest/globals';
import { userRef } from '@/features/cases/test-utils';
import {
  burndownRows,
  byOpenDefects,
  chartConfig,
  coverageRows,
  coverageTotals,
  defectFlowRows,
  defectTotals,
  EXECUTED_SERIES,
  executedRows,
  formatDay,
  isIdle,
  meterPercent,
  parseDays,
  parseTab,
  dotIndexes,
  passRateRows,
  personName,
  releasePassRateRows,
  releasePeriod,
  reportLink,
  scopeNote,
  share,
  sortWorkload,
  sortWorkloadBy,
  toPercent,
  trendTotals,
  workloadRows,
  workloadTotals,
} from './report-format';
import {
  makeCoverage,
  makeDefectReport,
  makeReleaseRows,
  makeTrend,
  makeWorkload,
} from './test-fixtures';

describe('report formatting', () => {
  it('formats days, people, shares and percentages', () => {
    expect(formatDay('2026-10-21')).toBe('Oct 21');
    expect(formatDay('week 42')).toBe('week 42');
    expect(personName(userRef(1, 'Alice'))).toBe('Alice');
    expect(personName(null)).toBe('Unassigned');
    expect(personName(undefined, 'Nobody')).toBe('Nobody');
    expect(share(1, 4)).toBe(0.25);
    expect(share(1, 0)).toBeNull();
    expect(toPercent(0.8532)).toBe(85.3);
    expect(toPercent(null)).toBeNull();
    expect(chartConfig(EXECUTED_SERIES.slice(0, 1))).toEqual({
      ok: { label: 'OK', color: '#40C057' },
    });
  });

  it('leaves the burndown empty before the first run case exists', () => {
    const [p] = makeTrend().points;
    const none = { ...p!, executed: 0, remaining: 0, passRate: null };
    const points = [none, none, { ...none, remaining: 6 }, { ...none, executed: 6, passRate: 1 }];
    expect(burndownRows(points).map((r) => r.remaining)).toEqual([null, null, 6, 0]);
    expect(burndownRows([none]).map((r) => r.remaining)).toEqual([null]);
  });

  it('puts dots on the last value and on lonely values only', () => {
    expect([...dotIndexes([1, 2, 3])]).toEqual([2]);
    expect([...dotIndexes([4, null, 5, 6, null])]).toEqual([0, 3]);
    expect([...dotIndexes([null, null])]).toEqual([]);
  });

  it('shapes the trend', () => {
    const trend = makeTrend();
    expect(EXECUTED_SERIES.map((s) => s.key)).toEqual([
      'ok',
      'ok_cond',
      'ng',
      'blocked',
      'nt',
      'na',
    ]);
    expect(executedRows(trend.points)[1]).toEqual({
      date: 'Oct 20',
      ok: 4,
      ok_cond: 0,
      ng: 1,
      blocked: 0,
      nt: 0,
      na: 0,
    });
    expect(burndownRows(trend.points).map((r) => r.remaining)).toEqual([40, 35, 32]);
    expect(passRateRows(trend.points).map((r) => r.passRate)).toEqual([null, 80, 87.5]);
    expect(isIdle(trend.points)).toBe(false);
    expect(isIdle([{ ...trend.points[0]!, remaining: 0 }])).toBe(true);
    expect(trendTotals(trend)).toEqual({
      executed: 8,
      last: trend.points[2],
      period: 'Oct 19 – Oct 21',
    });
    expect(trendTotals({ ...trend, points: [] }).last).toBeUndefined();
  });

  it('shapes the coverage', () => {
    const rows = makeCoverage();
    expect(coverageRows(rows)).toEqual([
      { suite: 'Unit operation test', passed: 9, failed: 2, other: 1, notExecuted: 3, neverRun: 5 },
      { suite: 'Adapter', passed: 0, failed: 0, other: 0, notExecuted: 0, neverRun: 10 },
    ]);
    // Inconsistent numbers never give negative bar segments.
    expect(
      coverageRows([{ ...rows[0]!, executed: 1, passed: 2, failed: 1, inScope: 0 }])[0],
    ).toMatchObject({ other: 0, notExecuted: 0 });
    expect(coverageTotals(rows)).toEqual({ cases: 30, inScope: 15, executed: 12, neverRun: 15 });
  });

  it('sorts the workload by a chosen column and keeps Unassigned last', () => {
    const rows = makeWorkload();
    const names = (key: Parameters<typeof sortWorkloadBy>[1]['key'], direction: 'asc' | 'desc') =>
      sortWorkloadBy(rows, { key, direction }).map((r) => personName(r.user));
    expect(names('person', 'desc')).toEqual(['Bob Lead', 'Alice Tester', 'Unassigned']);
    expect(names('untested', 'asc')).toEqual(
      sortWorkloadBy(rows, { key: 'untested', direction: 'asc' }).map((r) => personName(r.user)),
    );
    const byRuns = sortWorkloadBy(rows, { key: 'runCases', direction: 'desc' });
    expect(byRuns.at(-1)!.user).toBeNull();
    expect(byRuns[0]!.runCases).toBeGreaterThanOrEqual(byRuns[1]!.runCases);
    const remaining = sortWorkloadBy(rows, { key: 'remaining', direction: 'asc' });
    expect(remaining[0]!.remainingEstimateMinutes).toBeLessThanOrEqual(
      remaining[1]!.remainingEstimateMinutes,
    );
  });

  it('sorts by the runs a person holds, then by those not finished', () => {
    const [free, bob, alice] = makeWorkload();
    const ann = { ...bob!, user: userRef(4, 'Ann'), unfinishedRuns: 3 };
    const names = (direction: 'asc' | 'desc') =>
      sortWorkloadBy([free!, bob!, alice!, ann], { key: 'runs', direction }).map((r) =>
        personName(r.user),
      );
    expect(names('desc')).toEqual(['Alice Tester', 'Ann', 'Bob Lead', 'Unassigned']);
    expect(names('asc')).toEqual(['Bob Lead', 'Ann', 'Alice Tester', 'Unassigned']);
  });

  it('orders and sums the workload', () => {
    const rows = makeWorkload();
    expect(sortWorkload(rows).map((r) => personName(r.user))).toEqual([
      'Alice Tester',
      'Bob Lead',
      'Unassigned',
    ]);
    const tie = [
      { ...rows[1]!, user: userRef(3, 'Zoe') },
      { ...rows[1]!, user: userRef(4, 'Adam') },
    ];
    expect(sortWorkload(tie).map((r) => r.user?.displayName)).toEqual(['Adam', 'Zoe']);
    // "Unassigned" goes last from either side of the comparison.
    for (const pair of [
      [rows[0]!, rows[2]!],
      [rows[2]!, rows[0]!],
    ])
      expect(sortWorkload(pair).map((r) => personName(r.user))).toEqual([
        'Alice Tester',
        'Unassigned',
      ]);
    expect(workloadRows(rows)[0]).toEqual({ person: 'Alice Tester', done: 10, ng: 2, untested: 8 });
    expect(workloadRows([{ ...rows[0]!, executed: 1, ng: 3 }])[0]!.done).toBe(0);
    expect(workloadTotals(rows)).toEqual({
      runCases: 35,
      executed: 20,
      ng: 2,
      untested: 15,
      executedLast7Days: 14,
      remainingEstimateMinutes: 120,
      unassigned: rows[0],
    });
    expect(workloadTotals(rows.slice(1)).unassigned).toBeUndefined();
    expect(meterPercent(3, 12)).toBe(25);
    expect(meterPercent(0, 0)).toBe(0);
  });

  it('sums the defect report', () => {
    const report = makeDefectReport();
    expect(defectTotals(report)).toEqual({ total: 7, open: 3, opened: 3, closed: 2 });
    expect(defectFlowRows(report.trend)[0]).toEqual({
      date: 'Oct 20',
      opened: 2,
      closed: 0,
      open: 4,
    });
    expect(byOpenDefects(report.byAssignee).map((a) => a.open)).toEqual([2, 1]);
  });

  it('describes releases', () => {
    expect(releasePeriod({ startDate: '2026-10-01', endDate: '2026-10-31' })).toBe(
      'Oct 1, 2026 – Oct 31, 2026',
    );
    expect(releasePeriod({ startDate: '2026-10-01', endDate: null })).toBe('From Oct 1, 2026');
    expect(releasePeriod({ startDate: null, endDate: '2026-10-31' })).toBe('Until Oct 31, 2026');
    expect(releasePeriod({ startDate: null, endDate: null })).toBe('No dates');
    expect(releasePassRateRows(makeReleaseRows())).toEqual([
      { release: 'FW 3.0', passRate: null },
      { release: 'FW 2.4.0', passRate: 88.9 },
    ]);
  });

  it('reads the reports page state from the URL', () => {
    expect(parseTab('coverage')).toBe('coverage');
    expect(parseTab('trend')).toBe('trend');
    expect(parseTab('nope')).toBe('release');
    expect(parseTab('workload')).toBe('release');
    expect(parseTab(null)).toBe('release');
    const periods = { days: [7, 60], defaultDays: 60 };
    expect(parseDays('7', periods)).toBe(7);
    expect(parseDays('30', periods)).toBe(60);
    expect(parseDays(null, periods)).toBe(60);
  });

  it('explains which scope a tab uses', () => {
    expect(scopeNote('releases', false)).toMatch(/scope filters do not apply/);
    expect(scopeNote('defects', true)).toMatch(/^Defects are filtered by release only/);
    expect(scopeNote('coverage', true)).toMatch(/^Coverage is filtered by release only/);
    expect(scopeNote('coverage', false)).toBeNull();
    expect(scopeNote('trend', true)).toBeNull();
  });

  it('links to a report tab', () => {
    expect(reportLink(3, 'coverage', 5)).toBe('/projects/3/reports?tab=coverage&release=5');
    expect(reportLink(3, 'trend', null)).toBe('/projects/3/reports?tab=trend');
  });
});
