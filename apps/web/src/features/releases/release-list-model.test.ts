import { describe, expect, it } from '@jest/globals';
import { makeRelease } from '@/features/plans/test-fixtures';
import { buildsOpen, groupReleasesByStatus, releaseMatches } from './release-list-model';

const active = makeRelease({ id: 1, name: 'v1.0', description: 'First field test' });
const planned = makeRelease({ id: 2, name: 'v1.1', status: 'planned' });

describe('release list', () => {
  it('groups by status: Active, Planned, Completed (empty groups kept)', () => {
    expect(
      groupReleasesByStatus([planned, active]).map((g) => [g.status, g.releases.map((r) => r.id)]),
    ).toEqual([
      ['active', [1]],
      ['planned', [2]],
      ['completed', []],
    ]);
  });

  it('searches the name and the description', () => {
    expect(releaseMatches(active, 'field')).toBe(true);
    expect(releaseMatches(active, 'v1.0')).toBe(true);
    expect(releaseMatches(planned, 'field')).toBe(false);
    expect(releaseMatches(planned, '')).toBe(true);
  });

  it('opens the builds of active releases unless flipped', () => {
    expect(buildsOpen(active, new Set())).toBe(true);
    expect(buildsOpen(planned, new Set())).toBe(false);
    expect(buildsOpen(active, new Set([1]))).toBe(false);
    expect(buildsOpen(planned, new Set([2]))).toBe(true);
  });
});
