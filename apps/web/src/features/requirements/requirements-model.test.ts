import { describe, expect, it } from '@jest/globals';
import {
  countBySource,
  filterRequirements,
  groupRequirements,
  requirementSortOf,
  sortRequirements,
} from './requirements-model';
import { makeRequirementItem } from './test-fixtures';

const label = (s: string) => ({ manual: 'Typed in', excel: 'Excel', jira: 'Jira' })[s] ?? s;
const a = makeRequirementItem({ id: 1, key: 'REQ-1', title: 'Powers on', caseCount: 0 });
const b = makeRequirementItem({
  id: 2,
  key: 'REQ-2',
  title: 'Child lock',
  source: 'excel',
  sourceRef: 'Spec.xlsx',
  caseCount: 3,
  needsReview: true,
  updatedAt: '2026-11-20T09:00:00.000Z',
});
const c = makeRequirementItem({
  id: 3,
  key: 'ACT-3',
  title: 'Eco mode',
  source: 'excel',
  sourceRef: 'Spec.xlsx',
  caseCount: 1,
});
const none = { text: '', sources: [], noCases: false, textChanged: false } as const;

describe('requirements model', () => {
  it('searches key and title and combines filters', () => {
    expect(filterRequirements([a, b, c], { ...none, text: 'act-3' })).toEqual([c]);
    expect(filterRequirements([a, b, c], { ...none, text: 'lock' })).toEqual([b]);
    expect(filterRequirements([a, b, c], { ...none, noCases: true })).toEqual([a]);
    expect(filterRequirements([a, b, c], { ...none, textChanged: true })).toEqual([b]);
    expect(filterRequirements([a, b, c], { ...none, sources: ['excel'], noCases: true })).toEqual(
      [],
    );
  });

  it('counts by source', () => {
    expect(countBySource([a, b, c])).toEqual({ manual: 1, excel: 2 });
  });

  it('sorts by title, cases and updated time, both ways', () => {
    expect(sortRequirements([a, b, c], { by: 'title', dir: 'asc' }).map((r) => r.id)).toEqual([
      2, 3, 1,
    ]);
    expect(sortRequirements([a, b, c], { by: 'cases', dir: 'desc' }).map((r) => r.id)).toEqual([
      2, 3, 1,
    ]);
    expect(sortRequirements([a, b, c], { by: 'updated', dir: 'desc' }).map((r) => r.id)).toEqual([
      2, 1, 3,
    ]);
    expect(sortRequirements([a, b, c], null).map((r) => r.id)).toEqual([1, 2, 3]);
  });

  it('reads the sort from the address', () => {
    expect(requirementSortOf('cases', 'desc')).toEqual({ by: 'cases', dir: 'desc' });
    expect(requirementSortOf('title', null)).toEqual({ by: 'title', dir: 'asc' });
    expect(requirementSortOf('x', 'desc')).toBeNull();
  });

  it('groups by document (source name when there is none), by source, or not at all', () => {
    const byDoc = groupRequirements([a, b, c], 'document', label);
    expect(byDoc.map((g) => [g.name, g.items.length])).toEqual([
      ['Typed in', 1],
      ['Spec.xlsx', 2],
    ]);
    expect(groupRequirements([a, b, c], 'source', label).map((g) => g.name)).toEqual([
      'Typed in',
      'Excel',
    ]);
    expect(groupRequirements([a, b, c], 'none', label)).toHaveLength(1);
  });
});
