import type { RunDTO } from '@tmt/shared';

/** A suite of the plan (a sub-topic) with its runs, numbered like the team's test plan. */
export interface OutlineSuite {
  /** `1.2` under a topic, `3` for a suite without a topic. */
  number: string;
  suite: RunDTO['suite'];
  runs: RunDTO[];
}

/** A topic (heading) of the plan, or a suite that has no topic (`topic` null). */
export interface OutlineTopic {
  number: string;
  topic: string | null;
  suites: OutlineSuite[];
}

/**
 * Runs of a plan as the team's test plan: topics in library order, the suites under each topic
 * numbered `1.1`, `1.2` …, and the runs of each suite in their order. A suite without a topic is
 * its own numbered item. Topics compare without case and surrounding spaces.
 */
export function planOutline(runs: readonly RunDTO[]): OutlineTopic[] {
  const bySuite = new Map<number, { suite: RunDTO['suite']; runs: RunDTO[] }>();
  for (const run of runs) {
    const entry = bySuite.get(run.suite.id) ?? { suite: run.suite, runs: [] };
    entry.runs.push(run);
    bySuite.set(run.suite.id, entry);
  }
  const suites = [...bySuite.values()].sort(
    (a, b) => a.suite.sortOrder - b.suite.sortOrder || a.suite.id - b.suite.id,
  );

  const groups: { key: string; topic: string | null; suites: typeof suites }[] = [];
  for (const entry of suites) {
    const topic = entry.suite.topic?.trim() || null;
    const key = topic === null ? `#${entry.suite.id}` : topic.toLowerCase();
    const group = groups.find((g) => g.key === key);
    if (group) group.suites.push(entry);
    else groups.push({ key, topic, suites: [entry] });
  }

  return groups.map((g, i) => {
    const number = String(i + 1);
    return {
      number,
      topic: g.topic,
      suites: g.suites.map((s, j) => ({
        number: g.topic === null ? number : `${number}.${j + 1}`,
        suite: s.suite,
        runs: s.runs.toSorted((a, b) => a.sortOrder - b.sortOrder || a.id - b.id),
      })),
    };
  });
}
