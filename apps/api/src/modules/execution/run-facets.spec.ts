import { describe, expect, it } from '@jest/globals';
import { countRunFacet, type FacetRun } from './run-facets.js';

const run = (over: Partial<FacetRun> = {}): FacetRun => ({
  planId: 1,
  testerId: 5,
  buildId: null,
  plan: { status: 'in_progress' },
  suite: { id: 3, name: 'Unit operation', topic: 'System test' },
  ...over,
});

describe('countRunFacet', () => {
  it('counts topics without case, a suite without topic standing for its name', () => {
    const runs = [
      run(),
      run({ suite: { id: 4, name: 'Other', topic: 'system TEST' } }),
      run({ suite: { id: 6, name: 'Timer', topic: null } }),
    ];
    expect(countRunFacet('topic', runs)).toEqual({ 'system test': 2, timer: 1 });
  });

  it('skips runs without a tester or a build', () => {
    const runs = [run(), run({ testerId: null, buildId: 8 })];
    expect(countRunFacet('tester', runs)).toEqual({ 5: 1 });
    expect(countRunFacet('build', runs)).toEqual({ 8: 1 });
    expect(countRunFacet('planStatus', runs)).toEqual({ in_progress: 2 });
  });
});
