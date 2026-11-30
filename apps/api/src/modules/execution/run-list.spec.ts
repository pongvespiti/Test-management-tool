import { describe, expect, it } from '@jest/globals';
import type { ListProjectRunsQuery } from '@tmt/shared';
import { projectRunsWhere } from './run-list.js';

const query = (over: Partial<ListProjectRunsQuery> = {}): ListProjectRunsQuery => ({
  page: 1,
  pageSize: 50,
  ...over,
});

describe('projectRunsWhere', () => {
  it('scopes to the project through the plan and ignores empty filters', () => {
    expect(projectRunsWhere(10, query())).toEqual({ plan: { projectId: 10 } });
    expect(projectRunsWhere(10, query({ planStatus: [], q: '' }))).toEqual({
      plan: { projectId: 10 },
    });
  });

  it('filters by one plan', () => {
    expect(projectRunsWhere(10, query({ planId: 4 }))).toEqual({
      plan: { projectId: 10 },
      planId: 4,
    });
  });

  it('filters by plan status, tester and build', () => {
    expect(
      projectRunsWhere(
        10,
        query({ planStatus: ['draft', 'in_progress'], testerId: 3, buildId: 8 }),
      ),
    ).toEqual({
      plan: { projectId: 10, status: { in: ['draft', 'in_progress'] } },
      testerId: 3,
      buildId: 8,
    });
  });

  it('matches a run whose tested date or due date is in the range, ends included', () => {
    const where = projectRunsWhere(10, query({ from: '2026-12-01', to: '2026-12-18' }));
    const range = {
      gte: new Date('2026-12-01T00:00:00.000Z'),
      lte: new Date('2026-12-18T00:00:00.000Z'),
    };
    expect(where.AND).toEqual([{ OR: [{ testedDate: range }, { dueDate: range }] }]);
  });

  it('accepts a range with only one end', () => {
    const where = projectRunsWhere(10, query({ from: '2026-12-01' }));
    const range = { gte: new Date('2026-12-01T00:00:00.000Z'), lte: undefined };
    expect(where.AND).toEqual([{ OR: [{ testedDate: range }, { dueDate: range }] }]);
  });

  it('searches the run, its suite and its plan, with LIKE characters kept literal', () => {
    const where = projectRunsWhere(10, query({ q: '50%_x' }));
    const contains = { contains: '50\\%\\_x', mode: 'insensitive' };
    expect(where.AND).toEqual([
      {
        OR: [
          { code: contains },
          { scenario: contains },
          { reportDocNo: contains },
          { suite: { name: contains } },
          { plan: { docNo: contains } },
          { plan: { title: contains } },
        ],
      },
    ]);
  });
});
