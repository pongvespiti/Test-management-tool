import { describe, expect, it } from '@jest/globals';
import { emptyCounts } from '@tmt/shared';
import { makeTopicRun, makeTopicSuite } from '@/features/topics/test-fixtures';
import { filterTopicGroups, countTopicGroups, parseTeamQuick } from './team-model';

const tom = { id: 5, username: 'tom', displayName: 'Tom' };

function groups() {
  const late = makeTopicRun({
    id: 1,
    code: 'R1',
    tester: tom,
    overdue: true,
    dueDate: '2026-10-01',
  });
  const free = makeTopicRun({
    id: 2,
    code: 'R2',
    tester: null,
    overdue: false,
    dueDate: '2026-11-01',
  });
  const fine = makeTopicRun({ id: 3, code: 'R3', tester: tom, overdue: false, dueDate: null });
  return [
    {
      topic: 'A',
      suites: [makeTopicSuite({ runs: [late, free] }), makeTopicSuite({ runs: [fine] })],
      counts: emptyCounts(),
      total: 0,
      runCounts: emptyCounts(),
      runTotal: 0,
      state: 'in_progress' as const,
    },
  ];
}

describe('team model', () => {
  it('reads only the known quick filters', () => {
    expect(parseTeamQuick('overdue')).toBe('overdue');
    expect(parseTeamQuick('unassigned')).toBe('unassigned');
    expect(parseTeamQuick('x')).toBeNull();
    expect(parseTeamQuick(null)).toBeNull();
  });

  it('keeps everything without a quick filter', () => {
    expect(filterTopicGroups(groups(), null)).toHaveLength(1);
    expect(countTopicGroups(groups())).toEqual({ topics: 1, runs: 3 });
  });

  it('keeps the runs without a tester and drops empty sub-topics', () => {
    const out = filterTopicGroups(groups(), 'unassigned');
    expect(out).toHaveLength(1);
    expect(out[0]!.suites).toHaveLength(1);
    expect(out[0]!.suites[0]!.runs.map((r) => r.code)).toEqual(['R2']);
    expect(out[0]!.suites[0]!.dueDate).toBe('2026-11-01');
    expect(countTopicGroups(out)).toEqual({ topics: 1, runs: 1 });
  });

  it('keeps overdue runs, marks the sub-topic overdue and sums the counts again', () => {
    const out = filterTopicGroups(groups(), 'overdue');
    const suite = out[0]!.suites[0]!;
    expect(suite.overdue).toBe(true);
    expect(suite.total).toBe(suite.runs[0]!.total);
    expect(out[0]!.total).toBe(suite.total);
  });

  it('finds runs by words of the topic, sub topic, run code or tester', () => {
    expect(countTopicGroups(filterTopicGroups(groups(), null, 'r2'))).toEqual({
      topics: 1,
      runs: 1,
    });
    expect(countTopicGroups(filterTopicGroups(groups(), null, ' TOM '))).toEqual({
      topics: 1,
      runs: 2,
    });
    expect(countTopicGroups(filterTopicGroups(groups(), null, 'tom r1'))).toEqual({
      topics: 1,
      runs: 1,
    });
    expect(filterTopicGroups(groups(), null, 'nothing like this')).toEqual([]);
    // The text and the quick filter work together.
    expect(filterTopicGroups(groups(), 'unassigned', 'tom')).toEqual([]);
  });

  it('drops a topic when no run is left', () => {
    const none = groups().map((g) => ({
      ...g,
      suites: g.suites.map((s) => ({ ...s, runs: s.runs.map((r) => ({ ...r, overdue: false })) })),
    }));
    expect(filterTopicGroups(none, 'overdue')).toEqual([]);
  });
});
