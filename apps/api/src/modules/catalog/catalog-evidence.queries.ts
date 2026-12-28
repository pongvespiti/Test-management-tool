import { Prisma } from '@tmt/database';
import type { CatalogEvidenceAppVersionDTO } from '@tmt/shared';
import { dateOnly } from '../../common/users/user-refs.js';
import type { Db, Tx } from '../../prisma/prisma.service.js';

const EVIDENCE_RUN_INCLUDE = {
  unit: { select: { configurationId: true } },
  plan: {
    select: {
      docNo: true,
      projectId: true,
      project: { select: { key: true } },
      release: { select: { appVersion: { select: { name: true, releasedOn: true } } } },
    },
  },
} satisfies Prisma.TestRunInclude;

/** The run of a request, read live; its copies count only when it is gone. */
export const EVIDENCE_INCLUDE = {
  run: { include: EVIDENCE_RUN_INCLUDE },
} satisfies Prisma.CatalogProposalInclude;

export type EvidenceRunRow = Prisma.TestRunGetPayload<{ include: typeof EVIDENCE_RUN_INCLUDE }>;
export type EvidenceRow = Prisma.CatalogProposalGetPayload<{ include: typeof EVIDENCE_INCLUDE }>;

interface TestedAppVersion {
  testedDate: Date | null;
  plan: { release: { appVersion: { name: string; releasedOn: Date | null } | null } | null };
}

/** The app version of the release, and whether the run tested a build from before its release day. */
export function evidenceAppVersion({
  plan,
  testedDate,
}: TestedAppVersion): CatalogEvidenceAppVersionDTO | null {
  const version = plan.release?.appVersion;
  if (!version) return null;
  const { name, releasedOn } = version;
  const isBefore = testedDate !== null && releasedOn !== null && testedDate < releasedOn;
  return { name, testBuild: releasedOn === null || isBefore };
}

/** What a request keeps of its run, for when the run, its plan or its project is gone. */
export function evidenceCopies(run: EvidenceRunRow) {
  const appVersion = evidenceAppVersion(run);
  return {
    evidenceNo: `E-${run.id}`,
    runCode: run.code,
    runPlanDocNo: run.plan.docNo,
    runProjectKey: run.plan.project.key,
    runTestedOn: run.testedDate,
    runAppVersion: appVersion ? { ...appVersion } : Prisma.DbNull,
  };
}

/** The day of the test, live or as it was kept. */
export const testedOn = ({ run, runTestedOn }: EvidenceRow): string | null =>
  dateOnly(run ? run.testedDate : runTestedOn);

/** A run that stays until the end of the transaction; null = there is none. */
export async function holdEvidenceRun(tx: Tx, id: number): Promise<EvidenceRunRow | null> {
  await tx.$queryRaw`SELECT id FROM test_runs WHERE id = ${id} FOR KEY SHARE`;
  return loadEvidenceRun(tx, id);
}

export function loadEvidenceRun(db: Db, id: number): Promise<EvidenceRunRow | null> {
  return db.testRun.findUnique({ where: { id }, include: EVIDENCE_RUN_INCLUDE });
}

/**
 * Before runs are deleted: writes what their requests keep of them. It also changes `updatedAt` of
 * the requests, those that a run only joined too, so that a person who decides sees that the run is
 * gone. Call it under `lockSets`.
 */
export async function keepEvidence(tx: Tx, runIds: readonly number[]): Promise<void> {
  const ids = [...runIds];
  await tx.catalogProposal.updateMany({
    where: { status: 'waiting', runs: { some: { runId: { in: ids } } } },
    data: { updatedAt: new Date() },
  });
  const runs = await tx.testRun.findMany({
    where: { id: { in: ids }, catalogProposals: { some: {} } },
    include: EVIDENCE_RUN_INCLUDE,
  });
  for (const run of runs) {
    await tx.catalogProposal.updateMany({ where: { runId: run.id }, data: evidenceCopies(run) });
  }
}
