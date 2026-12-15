import { describe, expect, it } from '@jest/globals';
import { countByRelease, groupPlansByRelease, plansOfRelease } from './plan-list-model';
import { makePlan, makeRelease } from './test-fixtures';

const r1 = makeRelease({ id: 1, name: 'R1' });
const r2 = makeRelease({ id: 2, name: 'R2', startDate: null, endDate: null });
const a = makePlan({ id: 1, release: { id: 1, name: 'R1' } });
const b = makePlan({ id: 2, release: { id: 2, name: 'R2' } });
const c = makePlan({ id: 3, release: null });
const d = makePlan({ id: 4, release: { id: 9, name: 'Old' } });

describe('groupPlansByRelease', () => {
  it('follows the release list, then unknown releases, then plans without a release', () => {
    const groups = groupPlansByRelease([c, d, b, a], [r2, r1]);
    expect(groups.map((g) => [g.key, g.plans.map((p) => p.id)])).toEqual([
      ['release-2', [2]],
      ['release-1', [1]],
      ['release-9', [4]],
      ['none', [3]],
    ]);
    expect(groups[1]!.release).toMatchObject({ startDate: '2026-10-01', endDate: '2026-10-31' });
    expect(groups[2]!.release).toEqual({ id: 9, name: 'Old', startDate: null, endDate: null });
    expect(groups[3]!.release).toBeNull();
  });

  it('leaves out releases without plans', () => {
    expect(groupPlansByRelease([a], [r2, r1]).map((g) => g.key)).toEqual(['release-1']);
  });
});

describe('release filter', () => {
  it('keeps one release and counts the plans of each', () => {
    expect(plansOfRelease([a, b, c], 2)).toEqual([b]);
    expect(plansOfRelease([a, b], null)).toEqual([a, b]);
    expect(countByRelease([a, b, c, a])).toEqual({ '1': 2, '2': 1, none: 1 });
  });
});
