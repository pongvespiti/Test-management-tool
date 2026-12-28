import type { CatalogConfiguration, CatalogSetLabel, Prisma } from '@tmt/database';
import { catalogIdsOf, lowerRunLabel, readDifferences } from '@tmt/shared';
import { chunked } from '../../common/lists/chunked.js';
import type { Db, Tx } from '../../prisma/prisma.service.js';
import type { ClassRow } from './catalog.queries.js';

/*
 * The link from the unit of a run to its set. The catalog changes only `run_configurations`, under
 * `lockSets`, never the run itself: its environment, its reports and their signatures stay. The IDs
 * and the label as they were read stay too.
 */

export const RUN_REF_INCLUDE = {
  run: {
    select: {
      id: true,
      code: true,
      testedDate: true,
      planId: true,
      plan: {
        select: { docNo: true, status: true, projectId: true, project: { select: { key: true } } },
      },
    },
  },
} satisfies Prisma.RunConfigurationInclude;

export type RunRefRow = Prisma.RunConfigurationGetPayload<{ include: typeof RUN_REF_INCLUDE }>;

/** The oldest test first; those without a test date last. */
export const OLDEST_TEST_FIRST = [
  { run: { testedDate: { sort: 'asc', nulls: 'last' } } },
  { runId: 'asc' },
] satisfies Prisma.RunConfigurationOrderByWithRelationInput[];

/** The runs of every class that are linked to the set, newest test first. */
export function loadRunsOfSet(db: Db, configurationId: number): Promise<RunRefRow[]> {
  return db.runConfiguration.findMany({
    where: { configurationId },
    include: RUN_REF_INCLUDE,
    orderBy: [{ run: { testedDate: { sort: 'desc', nulls: 'last' } } }, { runId: 'desc' }],
  });
}

type ClassWithSets = Pick<ClassRow, 'periods' | 'runs'>;

/** The sets that runs of the class are linked to and no period has. */
export function linkedSetsOf({ periods, runs }: ClassWithSets): CatalogConfiguration[] {
  const seen = new Set(periods.map((p) => p.configurationId));
  return runs.flatMap(({ configuration: set }) => {
    if (!set || seen.has(set.id)) return [];
    seen.add(set.id);
    return [set];
  });
}

/** The set, when the class uses or used it; a set that only its runs have counts too. */
export const usedSetOf = (cls: ClassWithSets, id: number | null): CatalogConfiguration | null =>
  cls.periods.find((p) => p.configurationId === id)?.configuration ??
  linkedSetsOf(cls).find((set) => set.id === id) ??
  null;

export const hasRunsOf = ({ runs }: Pick<ClassRow, 'runs'>, configurationId: number): boolean =>
  runs.some((r) => r.configurationId === configurationId);

/** An approval links every run of the request, each with its own label. */
export async function linkRunsOfProposal(
  tx: Tx,
  proposalId: number,
  set: Pick<CatalogConfiguration, 'id' | 'label'>,
): Promise<void> {
  for (const labelRead of ['develop', 'final'] satisfies CatalogSetLabel[]) {
    await tx.runConfiguration.updateMany({
      where: { proposalId, labelRead },
      data: { configurationId: set.id, label: lowerRunLabel(set.label, labelRead) },
    });
  }
}

/**
 * A correction moves the runs of the classes from the wrong set to the right one, in every project
 * and plan. A run that is back at the IDs read in it was not corrected any more.
 */
export async function moveRuns(
  tx: Tx,
  userId: number,
  classIds: readonly number[],
  wrongId: number,
  right: CatalogConfiguration,
): Promise<void> {
  if (right.id === wrongId) return;
  const runs = await tx.runConfiguration.findMany({
    where: { classId: { in: [...classIds] }, configurationId: wrongId },
  });
  const isBack = (r: (typeof runs)[number]) =>
    readDifferences(catalogIdsOf(r), catalogIdsOf(right)).length === 0;
  const corrected = { correctedById: userId, correctedAt: new Date() };
  const cleared = { correctedById: null, correctedAt: null };
  for (const label of ['develop', 'final'] satisfies CatalogSetLabel[]) {
    for (const back of [false, true]) {
      const moved = runs.filter((r) => r.label === label && isBack(r) === back);
      for (const part of chunked(moved)) {
        await tx.runConfiguration.updateMany({
          where: { runId: { in: part.map((r) => r.runId) } },
          data: {
            configurationId: right.id,
            label: lowerRunLabel(right.label, label),
            ...(back ? cleared : corrected),
          },
        });
      }
    }
  }
}

/**
 * Back to Develop: what was Final in a run is not any more. `label_read` keeps what was read. Every
 * run of the set counts as changed, so that an editor opened before is out of date.
 */
export async function lowerRunLabels(tx: Tx, configurationId: number): Promise<void> {
  await tx.runConfiguration.updateMany({
    where: { configurationId, label: 'final' },
    data: { label: 'develop' },
  });
  await tx.runConfiguration.updateMany({
    where: { configurationId },
    data: { updatedAt: new Date() },
  });
}
