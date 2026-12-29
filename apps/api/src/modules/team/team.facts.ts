/** One light record per run of a project: everything the Team page filters, sorts and sums. */
import {
  emptyCounts,
  isRunOverdue,
  totalOf,
  type NamedRef,
  type PlanStatus,
  type ResultStatus,
  type StatusCounts,
  type TeamMovingDTO,
  type TopicState,
  type UserRef,
} from '@tmt/shared';
import { dateOnly, loadUserRefs } from '../../common/users/user-refs.js';
import type { Db } from '../../prisma/prisma.service.js';
import { stateOf, topicOf } from '../topics/topics.compute.js';

/** Cases of a run with one assignee and one status. */
export interface CaseCell {
  assigneeId: number | null;
  status: ResultStatus;
  cases: number;
  minutes: number;
  withoutEstimate: number;
  /** Of them, with a result of the last 7 days. */
  recent: number;
}

export interface RunFacts extends TeamMovingDTO {
  id: number;
  code: string;
  scenario: string | null;
  sortOrder: number;
  planId: number;
  planDocNo: string;
  planStatus: PlanStatus;
  releaseId: number | null;
  suite: { id: number; name: string; prefix: string; sortOrder: number };
  topic: string;
  build: NamedRef | null;
  testerId: number | null;
  tester: UserRef | null;
  dueDate: string | null;
  cells: CaseCell[];
  counts: StatusCounts;
  total: number;
  /** Estimate of every untested case of the run. */
  remainingMinutes: number;
  state: TopicState;
  overdue: boolean;
}

export type RunRow = Pick<
  RunFacts,
  'id' | 'code' | 'scenario' | 'sortOrder' | 'planId' | 'planDocNo' | 'planStatus' | 'releaseId'
> &
  Pick<RunFacts, 'suite' | 'topic' | 'build' | 'testerId' | 'tester' | 'dueDate'>;

/** Sums the cells of a run; moving cases are the untested ones without an explicit assignee. */
export function toRunFacts(row: RunRow, cells: CaseCell[], today: string): RunFacts {
  const counts = emptyCounts();
  let movingCases = 0;
  let movingMinutes = 0;
  let movingWithoutEstimate = 0;
  let remainingMinutes = 0;
  for (const cell of cells) {
    counts[cell.status] += cell.cases;
    if (cell.status !== 'untested') continue;
    remainingMinutes += cell.minutes;
    if (cell.assigneeId !== null) continue;
    movingCases += cell.cases;
    movingMinutes += cell.minutes;
    movingWithoutEstimate += cell.withoutEstimate;
  }
  return {
    ...row,
    cells,
    counts,
    total: totalOf(counts),
    movingCases,
    movingMinutes,
    movingWithoutEstimate,
    remainingMinutes,
    state: stateOf(counts),
    overdue: isRunOverdue({ dueDate: row.dueDate, planStatus: row.planStatus, counts }, today),
  };
}

export interface ProjectRuns {
  /** Every run of the project, in the order of the suites, then of the runs. */
  runs: RunFacts[];
  /** Testers and explicit assignees of those runs. */
  people: Map<number, UserRef>;
}

/** `since`: start of the 7-day window of recent results. */
export async function loadProjectRuns(
  db: Db,
  projectId: number,
  today: string,
  since: Date,
): Promise<ProjectRuns> {
  const rows = await db.testRun.findMany({
    where: { plan: { projectId } },
    select: {
      id: true,
      code: true,
      scenario: true,
      sortOrder: true,
      testerId: true,
      dueDate: true,
      plan: { select: { id: true, docNo: true, status: true, releaseId: true } },
      suite: { select: { id: true, name: true, prefix: true, topic: true, sortOrder: true } },
      build: { select: { id: true, name: true } },
    },
    orderBy: [
      { suite: { sortOrder: 'asc' } },
      { suiteId: 'asc' },
      { sortOrder: 'asc' },
      { id: 'asc' },
    ],
  });
  // The instant goes in as ISO text: a bound Date would be read in the session time zone.
  const cellRows = await db.$queryRaw<(CaseCell & { runId: number })[]>`
    SELECT rc.run_id AS "runId", rc.assignee_id AS "assigneeId", rc.status::text AS status,
           count(*)::int AS cases,
           coalesce(sum(rc.estimate_minutes), 0)::int AS minutes,
           (count(*) FILTER (WHERE rc.estimate_minutes IS NULL))::int AS "withoutEstimate",
           (count(*) FILTER (WHERE rc.status <> 'untested'
             AND rc.executed_at >= ${since.toISOString()}::timestamptz))::int AS recent
    FROM run_cases rc
    JOIN test_runs r ON r.id = rc.run_id
    JOIN test_plans p ON p.id = r.plan_id
    WHERE p.project_id = ${projectId}
    GROUP BY rc.run_id, rc.assignee_id, rc.status`;
  const cells = new Map<number, CaseCell[]>();
  for (const { runId, ...cell } of cellRows) {
    const list = cells.get(runId);
    if (list) list.push(cell);
    else cells.set(runId, [cell]);
  }
  const people = await loadUserRefs(db, [
    ...rows.map((r) => r.testerId),
    ...cellRows.map((c) => c.assigneeId),
  ]);
  const runs = rows.map((r) =>
    toRunFacts(
      {
        id: r.id,
        code: r.code,
        scenario: r.scenario,
        sortOrder: r.sortOrder,
        planId: r.plan.id,
        planDocNo: r.plan.docNo,
        planStatus: r.plan.status,
        releaseId: r.plan.releaseId,
        suite: {
          id: r.suite.id,
          name: r.suite.name,
          prefix: r.suite.prefix,
          sortOrder: r.suite.sortOrder,
        },
        topic: topicOf(r.suite),
        build: r.build,
        testerId: r.testerId,
        tester: r.testerId === null ? null : (people.get(r.testerId) ?? null),
        dueDate: dateOnly(r.dueDate),
      },
      cells.get(r.id) ?? [],
      today,
    ),
  );
  return { runs, people };
}
