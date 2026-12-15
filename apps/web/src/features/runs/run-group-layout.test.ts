import { describe, expect, it } from '@jest/globals';
import { emptyCounts, type RunGroupsDTO } from '@tmt/shared';
import { layoutRuns, runPath } from './run-group-layout';
import { makeRun } from './test-fixtures';

const run = (id: number, suiteId: number, name: string, topic: string | null) => {
  const base = makeRun({ id, code: `R${id}` });
  return { ...base, suite: { ...base.suite, id: suiteId, name, topic } };
};
const group = (suiteId: number, name: string, count: number) => ({
  suiteId,
  name,
  count,
  counts: emptyCounts(),
});
const GROUPS: RunGroupsDTO = {
  total: 5,
  topics: [
    {
      topic: 'Alpha',
      count: 3,
      counts: emptyCounts(),
      suites: [group(1, 'One', 2), group(2, 'Two', 1)],
    },
    { topic: 'Beta', count: 2, counts: emptyCounts(), suites: [group(3, 'Three', 2)] },
  ],
};
const kinds = (entries: ReturnType<typeof layoutRuns>) =>
  entries.map((e) => (e.kind === 'run' ? e.run.code : `${e.kind}:${e.name}${e.cont ? '*' : ''}`));

describe('layoutRuns', () => {
  const runs = [
    run(1, 1, 'One', 'Alpha'),
    run(2, 1, 'One', 'Alpha'),
    run(3, 2, 'Two', 'Alpha'),
    run(4, 3, 'Three', 'Beta'),
    run(5, 3, 'Three', 'Beta'),
  ];

  it('puts a topic and a sub topic header before the first run of each group', () => {
    expect(kinds(layoutRuns(runs, GROUPS, 0))).toEqual([
      'topic:Alpha',
      'suite:One',
      'R1',
      'R2',
      'suite:Two',
      'R3',
      'topic:Beta',
      'suite:Three',
      'R4',
      'R5',
    ]);
  });

  it('takes the counts of a header from the whole list, not from the page', () => {
    const [topic, suite] = layoutRuns(runs.slice(0, 1), GROUPS, 0);
    expect(topic).toMatchObject({ count: 3 });
    expect(suite).toMatchObject({ count: 2 });
  });

  it('marks the groups that began on an earlier page', () => {
    // Page 2 (size 2) = R3, R4: Two and Alpha began earlier; Beta begins here.
    expect(kinds(layoutRuns(runs.slice(2, 4), GROUPS, 2))).toEqual([
      'topic:Alpha*',
      'suite:Two',
      'R3',
      'topic:Beta',
      'suite:Three',
      'R4',
    ]);
    // Page 3 = R5: Beta and Three began on the previous page.
    expect(kinds(layoutRuns(runs.slice(4), GROUPS, 4))).toEqual([
      'topic:Beta*',
      'suite:Three*',
      'R5',
    ]);
  });

  it('falls back to what is on the page while the group totals load', () => {
    const [topic, suite] = layoutRuns(runs.slice(0, 2), undefined, 0);
    expect(topic).toMatchObject({ count: 2, counts: null, cont: false });
    expect(suite).toMatchObject({ count: 2, counts: null, cont: false });
  });
});

describe('runPath', () => {
  it('names topic and sub topic, or the name once when they are the same', () => {
    expect(runPath(run(1, 1, 'Pairing', 'System integration'))).toBe(
      'System integration › Pairing',
    );
    expect(runPath(run(1, 1, 'Pairing', null))).toBe('Pairing');
    expect(runPath(run(1, 1, 'Pairing', 'pairing'))).toBe('Pairing');
  });
});
