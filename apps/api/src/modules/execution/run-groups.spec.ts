import { describe, expect, it } from '@jest/globals';
import { emptyCounts, type StatusCounts } from '@tmt/shared';
import { groupRuns, runIdsInGroupOrder, type GroupableRun } from './run-groups.js';

const counts = (c: Partial<StatusCounts>): StatusCounts => ({ ...emptyCounts(), ...c });
const run = (
  suiteId: number,
  suiteName: string,
  suiteTopic: string | null,
  c: Partial<StatusCounts> = {},
): GroupableRun => ({ suiteId, suiteName, suiteTopic, counts: counts(c) });

describe('groupRuns', () => {
  it('is empty without runs', () => {
    expect(groupRuns([])).toEqual({ total: 0, topics: [] });
  });

  it('counts runs and sums results per topic and per sub topic', () => {
    const out = groupRuns([
      run(1, 'Pairing', 'System', { ok: 3, ng: 1 }),
      run(1, 'Pairing', 'System', { ok: 2 }),
      run(2, 'Wi-Fi', 'System', { untested: 4 }),
    ]);
    expect(out.total).toBe(3);
    expect(out.topics).toHaveLength(1);
    const [topic] = out.topics;
    expect(topic).toMatchObject({ topic: 'System', count: 3 });
    expect(topic!.counts).toEqual(counts({ ok: 5, ng: 1, untested: 4 }));
    expect(topic!.suites.map((s) => [s.name, s.count])).toEqual([
      ['Pairing', 2],
      ['Wi-Fi', 1],
    ]);
    expect(topic!.suites[0]!.counts).toEqual(counts({ ok: 5, ng: 1 }));
  });

  it('uses the suite name when a suite has no topic, and ignores case when joining topics', () => {
    const out = groupRuns([
      run(1, 'Notifications', null),
      run(2, 'Alerts', 'system'),
      run(3, 'Pairing', 'System'),
    ]);
    expect(out.topics.map((t) => [t.topic, t.count])).toEqual([
      ['Notifications', 1],
      ['system', 2],
    ]);
  });

  it('sorts topics and sub topics by name', () => {
    const out = groupRuns([run(2, 'b', 'Beta'), run(1, 'z', 'Alpha'), run(3, 'a', 'Alpha')]);
    expect(out.topics.map((t) => t.topic)).toEqual(['Alpha', 'Beta']);
    expect(out.topics[0]!.suites.map((s) => s.name)).toEqual(['a', 'z']);
  });
});

describe('runIdsInGroupOrder', () => {
  const at = (id: number, name: string, topic: string | null, day: number) => ({
    id,
    suiteName: name,
    suiteTopic: topic,
    updatedAt: new Date(Date.UTC(2026, 11, day)),
  });

  it('orders by topic, then sub topic, then the most recently changed run', () => {
    const ids = runIdsInGroupOrder([
      at(1, 'Wi-Fi', 'System', 1),
      at(2, 'Pairing', 'System', 1),
      at(3, 'Pairing', 'System', 5),
      at(4, 'Alerts', null, 9),
      at(5, 'Pairing', 'system', 2),
    ]);
    // "Alerts" (no topic: its own name) < "System"; inside System: Pairing before Wi-Fi.
    expect(ids).toEqual([4, 3, 5, 2, 1]);
  });

  it('gives the same group sizes as groupRuns, so a page is a slice of the groups', () => {
    const runs = [at(1, 'B', 'T2', 1), at(2, 'A', 'T1', 1), at(3, 'B', 'T2', 2)];
    const order = runIdsInGroupOrder(runs);
    const sizes = groupRuns(
      runs.map((r) => ({ ...r, suiteId: r.suiteName.charCodeAt(0), counts: counts({}) })),
    ).topics.map((t) => t.count);
    expect(sizes).toEqual([1, 2]);
    expect(order).toEqual([2, 3, 1]);
  });
});
