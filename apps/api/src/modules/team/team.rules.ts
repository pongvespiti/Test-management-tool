/** The pure rules of the Team page: release choice, filters, views, order and groups. */
import {
  addCounts,
  combinedTopicState,
  emptyCounts,
  isRunOpen,
  runCanChangeHands,
  runNeedsTester,
  totalOf,
  type TeamFilters,
  type TeamGroupDTO,
  type TeamPersonCasesDTO,
  type TeamReleaseChoice,
  type TeamRunSort,
  type TeamTopicDTO,
  type TeamView,
  type UserRef,
} from '@tmt/shared';
import { earliest } from '../topics/topics.compute.js';
import type { RunFacts } from './team.facts.js';

export interface ReleaseScope {
  choice: TeamReleaseChoice;
  has(releaseId: number | null): boolean;
}

/**
 * `active` = every active release and the runs of plans without a release. Without a choice it is
 * that, or `all` when no release is active.
 */
export function releaseScope(
  choice: TeamReleaseChoice | undefined,
  activeIds: ReadonlySet<number>,
): ReleaseScope {
  const applied = choice ?? (activeIds.size > 0 ? 'active' : 'all');
  const has = (releaseId: number | null) => {
    if (applied === 'all') return true;
    if (applied === 'none') return releaseId === null;
    if (applied === 'active') return releaseId === null || activeIds.has(releaseId);
    return releaseId === applied;
  };
  return { choice: applied, has };
}

export function inView(run: RunFacts, view: TeamView): boolean {
  if (view === 'noTester') return runNeedsTester(run);
  if (view === 'overdue') return run.overdue;
  if (view === 'unfinished') return run.state !== 'done';
  return true;
}

/** Every filter but the view (the view counts are counted without it). */
export function matches(run: RunFacts, f: TeamFilters): boolean {
  const { person, topic, dueBefore } = f;
  if (
    person !== undefined &&
    run.testerId !== person &&
    !run.cells.some((c) => c.assigneeId === person)
  ) {
    return false;
  }
  if (topic !== undefined && run.topic.toLowerCase() !== topic.toLowerCase()) return false;
  if (f.suiteId !== undefined && run.suite.id !== f.suiteId) return false;
  if (f.state !== undefined && run.state !== f.state) return false;
  if (f.buildId !== undefined && run.build?.id !== f.buildId) return false;
  if (dueBefore !== undefined && (run.dueDate === null || run.dueDate > dueBefore)) return false;
  if (f.noDue && run.dueDate !== null) return false;
  return !f.q || hasWords(run, f.q);
}

/** Every word, as plain text, somewhere in what names the run. */
function hasWords(run: RunFacts, q: string): boolean {
  const names = [run.topic, run.suite.name, run.code, run.scenario, run.tester?.displayName];
  const text = names.join('\n').toLowerCase();
  return q
    .toLowerCase()
    .split(/\s+/)
    .every((word) => text.includes(word));
}

/** The numbers of a group of runs; `matching` = how many of them pass the filters. */
export function groupOf(runs: readonly RunFacts[], matching: ReadonlySet<number>): TeamGroupDTO {
  const counts = runs.reduce((sum, r) => addCounts(sum, r.counts), emptyCounts());
  return {
    runs: runs.length,
    done: runs.filter((r) => r.state === 'done').length,
    noTester: runs.filter(runNeedsTester).length,
    overdue: runs.filter((r) => r.overdue).length,
    counts,
    total: totalOf(counts),
    state: combinedTopicState(runs.map((r) => r.state)),
    dueDate: earliest(runs.filter((r) => isRunOpen(r)).map((r) => r.dueDate)),
    matching: runs.filter((r) => matching.has(r.id)).length,
  };
}

/** Runs (in suite order) as topics and sub topics; groups without a matching run are left out. */
export function topicsOf(runs: readonly RunFacts[], matching: ReadonlySet<number>): TeamTopicDTO[] {
  return [...groupBy(runs, (r) => r.topic)]
    .map(([topic, ofTopic]) => ({
      topic,
      ...groupOf(ofTopic, matching),
      suites: [...groupBy(ofTopic, (r) => r.suite.id).values()]
        .map((ofSuite) => {
          const { id, name, prefix } = ofSuite[0]!.suite;
          return { suite: { id, name, prefix }, ...groupOf(ofSuite, matching) };
        })
        .filter((s) => s.matching > 0),
    }))
    .filter((t) => t.matching > 0);
}

/**
 * `group`: the order of the topics, inside a sub topic the runs that can be handed out first
 * (overdue, without a tester, by due date), then unfinished runs of completed plans, done runs
 * last. `due`: nearest due date first, done runs last.
 *
 * `inScope`: every run of the release choice in suite order. The topics stand where `topicsOf` puts
 * them for those, also when a filter leaves the first runs of a topic out.
 */
export function sortRuns(
  runs: readonly RunFacts[],
  sort: TeamRunSort,
  inScope: readonly RunFacts[],
): RunFacts[] {
  const done = (r: RunFacts) => Number(r.state === 'done');
  const byDue = (a: RunFacts, b: RunFacts) =>
    (a.dueDate ?? '9999').localeCompare(b.dueDate ?? '9999') || a.id - b.id;
  if (sort === 'due') return runs.toSorted((a, b) => done(a) - done(b) || byDue(a, b));
  const order = [...groupBy(inScope, (r) => r.topic).values()].flatMap((ofTopic) => [
    ...groupBy(ofTopic, (r) => r.suite.id).keys(),
  ]);
  const place = new Map(order.map((suiteId, index) => [suiteId, index]));
  const rank = (r: RunFacts) => (runCanChangeHands(r) ? 0 : 1 + done(r));
  return runs.toSorted(
    (a, b) =>
      place.get(a.suite.id)! - place.get(b.suite.id)! ||
      rank(a) - rank(b) ||
      Number(b.overdue) - Number(a.overdue) ||
      Number(runNeedsTester(b)) - Number(runNeedsTester(a)) ||
      byDue(a, b),
  );
}

/** Cases per explicit assignee that `counts` accepts, by name. */
export function casesByAssignee(
  run: RunFacts,
  people: Map<number, UserRef>,
  counts: (cell: RunFacts['cells'][number]) => boolean,
): TeamPersonCasesDTO[] {
  const cases = new Map<number, number>();
  for (const cell of run.cells) {
    if (cell.assigneeId === null || !counts(cell)) continue;
    cases.set(cell.assigneeId, (cases.get(cell.assigneeId) ?? 0) + cell.cases);
  }
  return [...cases]
    .flatMap(([id, n]) => {
      const user = people.get(id);
      return user ? [{ user, cases: n }] : [];
    })
    .toSorted(
      (a, b) => a.user.displayName.localeCompare(b.user.displayName) || a.user.id - b.user.id,
    );
}

export function groupBy<T, K>(items: readonly T[], key: (item: T) => K): Map<K, T[]> {
  const groups = new Map<K, T[]>();
  for (const item of items) {
    const k = key(item);
    const list = groups.get(k);
    if (list) list.push(item);
    else groups.set(k, [item]);
  }
  return groups;
}
