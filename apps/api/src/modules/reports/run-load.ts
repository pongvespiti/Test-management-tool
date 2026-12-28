/**
 * Runs per person over the open plans (Team page, dashboard workload). A person holds a run when
 * they are its tester or a case in it is assigned to them, so two people can hold the same run.
 */
import { Prisma } from '@tmt/database';
import type { OpenRunsDTO } from '@tmt/shared';
import type { Db } from '../../prisma/prisma.service.js';

export interface RunLoad {
  /** null = runs without a tester, also when single cases of them are assigned. */
  userId: number | null;
  runs: number;
  unfinishedRuns: number;
}

/**
 * Runs of the plans in scope (`planScopeSql`) that are not completed. A run is finished when it has
 * cases and none is untested, the same rule as `stateOf` of the topics.
 */
function openRunsSql(planScope: Prisma.Sql): Prisma.Sql {
  return Prisma.sql`
    SELECT r.id, r.tester_id,
           count(rc.id) FILTER (WHERE rc.status <> 'untested') < count(*) AS unfinished
    FROM test_runs r
    JOIN test_plans p ON p.id = r.plan_id
    LEFT JOIN run_cases rc ON rc.run_id = r.id
    WHERE ${planScope} AND p.status <> 'completed'
    GROUP BY r.id`;
}

export function loadRunLoad(db: Db, planScope: Prisma.Sql): Promise<RunLoad[]> {
  return db.$queryRaw<RunLoad[]>`
    WITH open_runs AS (${openRunsSql(planScope)}),
    holders AS (
      SELECT id AS run_id, tester_id AS user_id FROM open_runs
      UNION
      SELECT rc.run_id, rc.assignee_id
      FROM run_cases rc
      JOIN open_runs o ON o.id = rc.run_id
      WHERE rc.assignee_id IS NOT NULL
    )
    SELECT h.user_id AS "userId", count(*)::int AS "runs",
           (count(*) FILTER (WHERE o.unfinished))::int AS "unfinishedRuns"
    FROM holders h
    JOIN open_runs o ON o.id = h.run_id
    GROUP BY h.user_id`;
}

/** The same runs counted once each. */
export async function loadOpenRuns(db: Db, planScope: Prisma.Sql): Promise<OpenRunsDTO> {
  const [row] = await db.$queryRaw<OpenRunsDTO[]>`
    SELECT count(*)::int AS "runs",
           (count(*) FILTER (WHERE unfinished))::int AS "unfinishedRuns",
           (count(*) FILTER (WHERE unfinished AND tester_id IS NULL))::int AS "toHandOut"
    FROM (${openRunsSql(planScope)}) open_runs`;
  return row!;
}
