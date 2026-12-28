import {
  addCounts,
  emptyCounts,
  runNeedsTester,
  type TopicGroupDTO,
  type TopicRunDTO,
  type TopicsDTO,
  type TopicState,
  type TopicSuiteDTO,
} from '@tmt/shared';

/** How the Topics list is grouped; the board has the one choice, kept as a list for the menu. */
export const TEAM_GROUPINGS = [{ value: 'topic-suite', label: 'Topic › Suite' }] as const;
export type TeamGrouping = (typeof TEAM_GROUPINGS)[number]['value'];

/** Ready-made filters of the Topics list (one at a time). */
export type TeamQuick = 'unassigned' | 'overdue';

export function parseTeamQuick(value: string | null): TeamQuick | null {
  return value === 'unassigned' || value === 'overdue' ? value : null;
}

const RUN_RULES: Record<TeamQuick, (run: TopicRunDTO) => boolean> = {
  unassigned: runNeedsTester,
  overdue: (run) => run.overdue,
};

const wordsOf = (text: string) => text.toLowerCase().split(/\s+/).filter(Boolean);

const hasWords = (haystack: readonly string[], words: readonly string[]) => {
  const all = haystack.join(' ').toLowerCase();
  return words.every((w) => all.includes(w));
};

/** Every word is found in the topic, sub topic, run code, scenario or tester of the run. */
function matchesText(
  topic: string,
  suite: TopicSuiteDTO,
  run: TopicRunDTO,
  words: readonly string[],
): boolean {
  return hasWords(
    [
      topic,
      suite.suite.name,
      suite.suite.prefix,
      run.code,
      run.scenario ?? '',
      run.tester?.displayName ?? '',
      run.tester?.username ?? '',
    ],
    words,
  );
}

/** All done = done, none started = not started, anything else = in progress. */
function combinedState(states: readonly TopicState[]): TopicState {
  if (states.every((s) => s === 'done')) return 'done';
  if (states.every((s) => s === 'not_started')) return 'not_started';
  return 'in_progress';
}

type Sums = Pick<TopicRunDTO, 'counts' | 'total' | 'runCounts' | 'runTotal'>;

/** The person's own cases and every case of the runs, each summed over the parts. */
function sumsOf(parts: readonly Sums[]): Sums {
  return {
    counts: parts.reduce((sum, p) => addCounts(sum, p.counts), emptyCounts()),
    total: parts.reduce((sum, p) => sum + p.total, 0),
    runCounts: parts.reduce((sum, p) => addCounts(sum, p.runCounts), emptyCounts()),
    runTotal: parts.reduce((sum, p) => sum + p.runTotal, 0),
  };
}

function rebuildSuite(source: TopicSuiteDTO, runs: TopicRunDTO[]): TopicSuiteDTO {
  const dates = runs
    .filter((r) => r.state !== 'done' && r.dueDate)
    .map((r) => r.dueDate!)
    .toSorted();
  return {
    ...source,
    runs,
    ...sumsOf(runs),
    state: combinedState(runs.map((r) => r.state)),
    dueDate: dates[0] ?? null,
    overdue: runs.some((r) => r.overdue),
  };
}

/**
 * The topics with only the runs the quick filter keeps; sub-topics and topics left empty go, and
 * the counts of what stays are summed again from its runs.
 */
export function filterTopicGroups(
  groups: readonly TopicGroupDTO[],
  quick: TeamQuick | null,
  text = '',
): TopicGroupDTO[] {
  const words = wordsOf(text);
  if (!quick && words.length === 0) return [...groups];
  const rule = quick ? RUN_RULES[quick] : () => true;
  return groups.flatMap((group) => {
    const suites = group.suites
      .map((s) => ({
        s,
        runs: s.runs.filter((run) => rule(run) && matchesText(group.topic, s, run, words)),
      }))
      .filter(({ runs }) => runs.length > 0)
      .map(({ s, runs }) => rebuildSuite(s, runs));
    if (suites.length === 0) return [];
    return [
      {
        ...group,
        suites,
        ...sumsOf(suites),
        state: combinedState(suites.map((s) => s.state)),
      },
    ];
  });
}

/** "3 topics · 6 runs". */
export function countTopicGroups(groups: readonly TopicGroupDTO[]): {
  topics: number;
  runs: number;
} {
  return {
    topics: groups.length,
    runs: groups.reduce((sum, g) => sum + g.suites.reduce((n, s) => n + s.runs.length, 0), 0),
  };
}

/** What still has to be handed out: the one source of the number at the filter and of the card. */
export interface HandOut {
  /**
   * Runs without a tester; null when it cannot be told: a person's list holds only their runs, and
   * the number of the whole release does not fit a search.
   */
  count: number | null;
  /** The runs to list; empty in a person's list, where only the number is known. */
  runs: Array<{ topic: string; suite: string; run: TopicRunDTO }>;
  suitesWithoutRuns: TopicsDTO['suitesWithoutRuns'];
}

export function handOutOf(data: TopicsDTO, text = ''): HandOut {
  const words = wordsOf(text);
  const suitesWithoutRuns = data.suitesWithoutRuns.filter((s) =>
    hasWords([s.topic, s.name], words),
  );
  if (data.user) {
    const count = words.length > 0 ? null : (data.openRuns?.toHandOut ?? null);
    return { count, runs: [], suitesWithoutRuns };
  }
  const runs = filterTopicGroups(data.topics, 'unassigned', text).flatMap((g) =>
    g.suites.flatMap((s) => s.runs.map((run) => ({ topic: g.topic, suite: s.suite.name, run }))),
  );
  return { count: runs.length, runs, suitesWithoutRuns };
}
