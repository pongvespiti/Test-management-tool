/**
 * Pure rule of `GET …/runs/groups`: runs counted into Topic → Sub topic groups (no database access —
 * unit tested in run-groups.spec.ts). A suite without a topic stands for its own name, as in the
 * test plan and in the `topic` filter of the run list; topics are matched ignoring case.
 */
import {
  addCounts,
  emptyCounts,
  type RunGroupsDTO,
  type RunSuiteGroupDTO,
  type RunTopicGroupDTO,
  type StatusCounts,
} from '@tmt/shared';

export interface GroupableRun {
  suiteId: number;
  suiteName: string;
  suiteTopic: string | null;
  counts: StatusCounts;
}

const byName = (a: string, b: string) => a.localeCompare(b, 'en', { sensitivity: 'base' });

export interface OrderableRun extends Pick<GroupableRun, 'suiteName' | 'suiteTopic'> {
  id: number;
  updatedAt: Date;
}

/**
 * Ids of the runs in group order: Topic, Sub topic (same comparison as `groupRuns`), then the most
 * recently changed first. A page of this list is a slice of the groups of `groupRuns`.
 */
export function runIdsInGroupOrder(runs: readonly OrderableRun[]): number[] {
  const topicOf = (r: OrderableRun) => r.suiteTopic?.trim() || r.suiteName;
  return runs
    .toSorted(
      (a, b) =>
        byName(topicOf(a), topicOf(b)) ||
        byName(a.suiteName, b.suiteName) ||
        b.updatedAt.getTime() - a.updatedAt.getTime() ||
        b.id - a.id,
    )
    .map((r) => r.id);
}

export function groupRuns(runs: readonly GroupableRun[]): RunGroupsDTO {
  const topics = new Map<string, RunTopicGroupDTO>();
  const suites = new Map<number, RunSuiteGroupDTO>();
  for (const run of runs) {
    const name = run.suiteTopic?.trim() || run.suiteName;
    const key = name.toLowerCase();
    let topic = topics.get(key);
    if (!topic) {
      topic = { topic: name, count: 0, counts: emptyCounts(), suites: [] };
      topics.set(key, topic);
    }
    let suite = suites.get(run.suiteId);
    if (!suite) {
      suite = { suiteId: run.suiteId, name: run.suiteName, count: 0, counts: emptyCounts() };
      suites.set(run.suiteId, suite);
      topic.suites.push(suite);
    }
    for (const group of [topic, suite]) {
      group.count += 1;
      group.counts = addCounts(group.counts, run.counts);
    }
  }
  const list = [...topics.values()].toSorted((a, b) => byName(a.topic, b.topic));
  for (const topic of list) topic.suites.sort((a, b) => byName(a.name, b.name));
  return { total: runs.length, topics: list };
}
