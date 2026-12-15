import { describe, expect, it } from '@jest/globals';
import type { CaseSetDTO } from '@tmt/shared';
import { caseSetMatches, groupCaseSetsBySuite } from './case-set-model';

const T = '2026-11-01T00:00:00.000Z';
const set = (id: number, suiteId: number, suiteName: string, name: string): CaseSetDTO => ({
  id,
  suiteId,
  suiteName,
  name,
  description: id === 1 ? 'Before every release' : null,
  caseCount: 3,
  createdBy: null,
  updatedBy: null,
  createdAt: T,
  updatedAt: T,
});

describe('case set list', () => {
  it('groups by suite, suites by name', () => {
    const groups = groupCaseSetsBySuite([
      set(1, 2, 'Unit', 'Smoke'),
      set(2, 1, 'Adapter', 'Regression'),
      set(3, 2, 'Unit', 'Timer'),
    ]);
    expect(groups.map((g) => [g.suiteName, g.sets.map((s) => s.id)])).toEqual([
      ['Adapter', [2]],
      ['Unit', [1, 3]],
    ]);
  });

  it('searches name, description and suite', () => {
    expect(caseSetMatches(set(1, 2, 'Unit', 'Smoke'), 'release')).toBe(true);
    expect(caseSetMatches(set(2, 1, 'Adapter', 'Regression'), 'adapter')).toBe(true);
    expect(caseSetMatches(set(2, 1, 'Adapter', 'Regression'), 'smoke')).toBe(false);
    expect(caseSetMatches(set(2, 1, 'Adapter', 'Regression'), '')).toBe(true);
  });
});
