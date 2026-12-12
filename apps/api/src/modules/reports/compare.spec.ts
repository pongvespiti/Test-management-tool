import { describe, expect, it } from '@jest/globals';
import type { ResultStatus } from '@tmt/shared';
import {
  buildMatrix,
  classify,
  compareResults,
  type BuildResult,
  type SideResult,
} from './compare.js';

const res = (id: number, status: ResultStatus, suite = 'Unit'): SideResult => ({
  testCaseId: id,
  displayId: `UO-${String(id).padStart(3, '0')}`,
  title: `Case ${id}`,
  suite,
  status,
});

describe('classify', () => {
  it.each([
    ['ok', 'ng', 'regression'],
    ['ok_cond', 'blocked', 'regression'],
    ['ng', 'ok', 'fixed'],
    ['blocked', 'ok_cond', 'fixed'],
    ['ng', 'ng', 'still_failing'],
    ['ng', 'blocked', 'still_failing'],
    ['ok', 'untested', 'not_run'],
    ['ng', 'nt', 'not_run'],
    ['untested', 'ok', 'newly_run'],
    ['na', 'ng', 'newly_run'],
    ['ok', 'ok', 'unchanged'],
    ['ok', 'ok_cond', 'unchanged'],
    ['untested', 'nt', 'unchanged'],
  ] as [ResultStatus, ResultStatus, string][])('%s → %s is %s', (b, t, expected) => {
    expect(classify(b, t)).toBe(expected);
  });

  it('knows cases that are on one side only', () => {
    expect(classify(null, 'ok')).toBe('only_target');
    expect(classify('ok', null)).toBe('only_base');
  });
});

describe('compareResults', () => {
  const base = [res(1, 'ok'), res(2, 'ng'), res(3, 'ok'), res(4, 'ok'), res(6, 'ok', 'Adapter')];
  const target = [res(1, 'ng'), res(2, 'ok'), res(3, 'ok'), res(5, 'ng'), res(6, 'ng', 'Adapter')];
  const out = compareResults(base, target);

  it('counts every change', () => {
    expect(out.summary).toEqual({
      regression: 2,
      still_failing: 0,
      not_run: 0,
      newly_run: 0,
      fixed: 1,
      only_base: 1,
      only_target: 1,
      unchanged: 1,
    });
  });

  it('puts regressions first, then by suite and id, unchanged last', () => {
    expect(out.rows.map((r) => [r.displayId, r.change])).toEqual([
      ['UO-006', 'regression'],
      ['UO-001', 'regression'],
      ['UO-002', 'fixed'],
      ['UO-004', 'only_base'],
      ['UO-005', 'only_target'],
      ['UO-003', 'unchanged'],
    ]);
    expect(out.rows[1]).toMatchObject({ base: 'ok', target: 'ng', title: 'Case 1' });
  });
});

describe('buildMatrix', () => {
  const builds = [
    { id: 1, name: '1.0(1)', release: 'Step 1' },
    { id: 2, name: '1.0(2)', release: 'Step 1' },
    { id: 3, name: '1.0(3)', release: 'Step 1' },
  ];
  const at = (buildId: number, id: number, status: ResultStatus, suite = 'Unit'): BuildResult => ({
    ...res(id, status, suite),
    buildId,
  });

  it('puts the latest result of each case under its build and counts them', () => {
    const m = buildMatrix(builds, [
      at(1, 1, 'ok'),
      at(2, 1, 'ng'),
      at(3, 1, 'ok'),
      at(1, 2, 'ng'),
      at(3, 2, 'ng'),
    ]);
    expect(m.rows.map((r) => [r.testCaseId, r.results])).toEqual([
      [2, ['ng', null, 'ng']],
      [1, ['ok', 'ng', 'ok']],
    ]);
    expect(m.builds[0]!.counts).toMatchObject({ ok: 1, ng: 1 });
    expect(m.builds[0]!.passRate).toBe(0.5);
    expect(m.builds[1]!.passRate).toBe(0);
    expect(m.builds[2]!.passRate).toBe(0.5);
  });

  it('judges a case by its first and its last build', () => {
    const m = buildMatrix(builds, [
      at(1, 1, 'ok'),
      at(3, 1, 'ng'),
      at(1, 2, 'ng'),
      at(3, 2, 'ok'),
      at(1, 3, 'ng'),
      at(3, 3, 'ng'),
      at(1, 4, 'ok'),
      at(2, 4, 'ng'),
      at(3, 4, 'ok'),
      at(3, 5, 'ok'),
      at(1, 6, 'ok'),
    ]);
    const change = Object.fromEntries(m.rows.map((r) => [r.testCaseId, r.change]));
    expect(change).toEqual({
      1: 'regression',
      2: 'fixed',
      3: 'still_failing',
      4: 'unchanged',
      5: 'only_target',
      6: 'only_base',
    });
    expect(m.summary.regression).toBe(1);
    expect(m.rows[0]!.change).toBe('regression');
  });

  it('has no pass rate for a build without a verdict and ignores other builds', () => {
    const m = buildMatrix(builds, [at(1, 1, 'untested'), at(9, 2, 'ok')]);
    expect(m.builds[0]!.passRate).toBeNull();
    expect(m.rows).toHaveLength(1);
  });
});
