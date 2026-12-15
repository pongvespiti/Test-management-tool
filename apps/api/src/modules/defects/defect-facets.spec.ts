import { describe, expect, it } from '@jest/globals';
import { countDefectFacet, DEFECT_FACET_LEFT_OUT, type FacetDefect } from './defect-facets.js';

const d = (over: Partial<FacetDefect> = {}): FacetDefect => ({
  status: 'open',
  severity: 'major',
  priority: 'high',
  releaseId: 2,
  assigneeId: null,
  fixingTeamId: null,
  foundInBuildId: 7,
  fixedInBuildId: null,
  ...over,
});

describe('countDefectFacet', () => {
  it('counts found-in and fixed-in builds, each once per defect', () => {
    const rows = [d(), d({ fixedInBuildId: 8 }), d({ foundInBuildId: 8, fixedInBuildId: 8 })];
    expect(countDefectFacet('build', rows)).toEqual({ 7: 2, 8: 2 });
  });

  it('counts defects without assignee under none', () => {
    expect(countDefectFacet('assignee', [d(), d({ assigneeId: 4 })])).toEqual({ none: 1, 4: 1 });
    expect(countDefectFacet('priority', [d(), d({ priority: 'low' })])).toEqual({
      high: 1,
      low: 1,
    });
  });
});

describe('team facet', () => {
  it('counts the defects sent to no team under none', () => {
    const rows = [d(), d({ fixingTeamId: 3 }), d({ fixingTeamId: 3 }), d({ fixingTeamId: 5 })];
    expect(countDefectFacet('team', rows)).toEqual({ none: 1, 3: 2, 5: 1 });
  });
});

describe('stuck and the status pills', () => {
  it('lets the status pills and the holders strip ignore the Stuck view', () => {
    expect(DEFECT_FACET_LEFT_OUT.status).toEqual(['status', 'stuck']);
    expect(DEFECT_FACET_LEFT_OUT.assignee).toEqual(['assigneeId', 'stuck']);
  });
});
