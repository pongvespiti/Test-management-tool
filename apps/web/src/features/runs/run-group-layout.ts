import type { RunDTO, RunGroupsDTO, StatusCounts } from '@tmt/shared';

/** What the grouped Test runs table draws, in order: group headers and the runs under them. */
export type RunEntry =
  | {
      kind: 'topic';
      key: string;
      name: string;
      count: number;
      counts: StatusCounts | null;
      /** The group began on an earlier page: this page shows its rest. */
      cont: boolean;
    }
  | {
      kind: 'suite';
      suiteId: number;
      topicKey: string;
      name: string;
      count: number;
      counts: StatusCounts | null;
      cont: boolean;
    }
  | { kind: 'run'; run: RunDTO; topicKey: string };

/** The Topic of a run: the suite's topic, or the suite's own name when it has none. */
export const topicOf = (run: RunDTO) => run.suite.topic?.trim() || run.suite.name;
export const topicKeyOf = (run: RunDTO) => topicOf(run).toLowerCase();

/** "Topic › Sub topic" under a run code; the name once when the suite has no topic of its own. */
export function runPath(run: RunDTO): string {
  const topic = topicOf(run);
  return topic.toLowerCase() === run.suite.name.toLowerCase()
    ? run.suite.name
    : `${topic} › ${run.suite.name}`;
}

/**
 * Lays one page of runs (in group order, see `GET …/runs?group=topic`) out under its group
 * headers. `offset` is the number of runs before the page; the totals and results of a header
 * come from `groups` (the whole list), and a group that began before `offset` is marked `cont`.
 */
export function layoutRuns(
  runs: readonly RunDTO[],
  groups: RunGroupsDTO | undefined,
  offset: number,
): RunEntry[] {
  // Where each group starts in the whole list (topics and, inside them, sub topics, in order).
  const topicStart = new Map<string, number>();
  const suiteStart = new Map<number, number>();
  let at = 0;
  for (const topic of groups?.topics ?? []) {
    topicStart.set(topic.topic.toLowerCase(), at);
    for (const suite of topic.suites) {
      suiteStart.set(suite.suiteId, at);
      at += suite.count;
    }
  }
  const topicInfo = new Map((groups?.topics ?? []).map((g) => [g.topic.toLowerCase(), g]));
  const suiteInfo = new Map(
    (groups?.topics ?? []).flatMap((g) => g.suites).map((s) => [s.suiteId, s]),
  );

  const entries: RunEntry[] = [];
  let topicKey: string | null = null;
  let suiteId: number | null = null;
  runs.forEach((run, i) => {
    const index = offset + i;
    const key = topicKeyOf(run);
    if (key !== topicKey) {
      const info = topicInfo.get(key);
      const onPage = runs.filter((r) => topicKeyOf(r) === key).length;
      entries.push({
        kind: 'topic',
        key,
        name: info?.topic ?? topicOf(run),
        count: info?.count ?? onPage,
        counts: info?.counts ?? null,
        cont: index > (topicStart.get(key) ?? index),
      });
      topicKey = key;
      suiteId = null;
    }
    if (run.suite.id !== suiteId) {
      const info = suiteInfo.get(run.suite.id);
      const onPage = runs.filter((r) => r.suite.id === run.suite.id).length;
      entries.push({
        kind: 'suite',
        suiteId: run.suite.id,
        topicKey: key,
        name: run.suite.name,
        count: info?.count ?? onPage,
        counts: info?.counts ?? null,
        cont: index > (suiteStart.get(run.suite.id) ?? index),
      });
      suiteId = run.suite.id;
    }
    entries.push({ kind: 'run', run, topicKey: key });
  });
  return entries;
}
