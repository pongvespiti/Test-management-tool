import type { Prisma, TestRun } from '@tmt/database';
import type { Db, Tx } from '../../prisma/prisma.service.js';
import { PROPOSAL_INCLUDE } from '../catalog/catalog-proposal.queries.js';
import { getRunInProject, holdProject, lockEditablePlan } from '../execution/execution.queries.js';

const USER = { select: { id: true, username: true, displayName: true } } as const;

const UNIT_INCLUDE = {
  class: {
    include: {
      size: { select: { size: true } },
      model: { select: { code: true, retiredAt: true } },
    },
  },
  configuration: true,
  proposal: { include: PROPOSAL_INCLUDE },
  linkedBy: USER,
  correctedBy: USER,
  // The IDs that a copy offers are those that count for its source now.
  copiedFromRun: {
    select: {
      id: true,
      code: true,
      unit: {
        include: { configuration: true, proposal: { select: { status: true } } },
      },
    },
  },
} satisfies Prisma.RunConfigurationInclude;

export type RunUnitRow = Prisma.RunConfigurationGetPayload<{ include: typeof UNIT_INCLUDE }>;

export const loadUnit = (db: Db, runId: number): Promise<RunUnitRow | null> =>
  db.runConfiguration.findUnique({ where: { runId }, include: UNIT_INCLUDE });

/** A case of the run has a result. */
export async function hasResults(db: Db, runId: number): Promise<boolean> {
  const done = await db.runCase.findFirst({
    where: { runId, status: { not: 'untested' } },
    select: { id: true },
  });
  return done !== null;
}

/**
 * Locks a run of an open plan for a change of its unit and reads it: plan, project, run. The locks
 * of the catalog (`lockSets`, then the classes) come after it. A request that names the run can
 * still be saved meanwhile.
 */
export async function lockRunForUnit(
  tx: Tx,
  { projectId, planId, runId }: { projectId: number; planId: number; runId: number },
): Promise<TestRun> {
  await lockEditablePlan(tx, planId);
  await holdProject(tx, projectId);
  await tx.$queryRaw`SELECT id FROM test_runs WHERE id = ${runId} FOR NO KEY UPDATE`;
  return (await getRunInProject(tx, projectId, runId)).run;
}

const CHECK_SELECT = {
  id: true,
  code: true,
  testedDate: true,
  unit: {
    include: {
      configuration: true,
      proposal: { select: { status: true, decidedConfiguration: true } },
    },
  },
} satisfies Prisma.TestRunSelect;

export type RunToCheck = Prisma.TestRunGetPayload<{ select: typeof CHECK_SELECT }>;

/** The runs of a plan with their units, in the order of the plan. */
export const loadRunsToCheck = (db: Db, planId: number): Promise<RunToCheck[]> =>
  db.testRun.findMany({
    where: { planId },
    select: CHECK_SELECT,
    orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
  });
