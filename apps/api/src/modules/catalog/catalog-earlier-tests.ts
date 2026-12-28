import type { Prisma } from '@tmt/database';
import {
  compareTests,
  earlierTestState,
  isEarlierTest,
  type CaseCounts,
  type CatalogTestState,
} from '@tmt/shared';
import { dateOnly } from '../../common/users/user-refs.js';
import type { Db } from '../../prisma/prisma.service.js';
import { localDate } from '../reports/report-dates.js';

const TEST_SELECT = {
  runId: true,
  classId: true,
  configurationId: true,
  label: true,
  linkedAt: true,
  configuration: { select: { label: true } },
  run: {
    select: {
      code: true,
      testedDate: true,
      planId: true,
      suite: { select: { name: true } },
      plan: {
        select: {
          docNo: true,
          status: true,
          projectId: true,
          project: { select: { key: true } },
          release: { select: { appVersion: { select: { name: true, releasedOn: true } } } },
        },
      },
    },
  },
} satisfies Prisma.RunConfigurationSelect;

type LinkedRunRow = Prisma.RunConfigurationGetPayload<{ select: typeof TEST_SELECT }>;

/** A run that tested its class with its set, and what its cases say. */
export interface EarlierTestRow extends LinkedRunRow {
  state: CatalogTestState;
  cases: number;
}

/** Newest first, of one class with one set. */
export type TestsOfSet = (configurationId: number) => EarlierTestRow[];

/**
 * The one place that finds the earlier tests, so that Compare and the page of a model name the same
 * runs. Two queries, however many classes and runs there are; the cases are counted by the database.
 * One after the other, because a caller may pass a transaction, which has one connection.
 */
export async function loadEarlierTests(
  db: Db,
  classes: Prisma.CatalogClassWhereInput,
  timeZone: string,
): Promise<Map<number, EarlierTestRow[]>> {
  const linked = {
    configurationId: { not: null },
    class: classes,
  } satisfies Prisma.RunConfigurationWhereInput;
  const runs = await db.runConfiguration.findMany({ where: linked, select: TEST_SELECT });
  const counted = await db.runCase.groupBy({
    by: ['runId', 'status'],
    where: { run: { unit: linked } },
    _count: { _all: true },
  });
  const counts = new Map<number, CaseCounts>();
  for (const { runId, status, _count } of counted)
    counts.set(runId, { ...counts.get(runId), [status]: _count._all });

  const tests = runs.flatMap((r) => {
    const ofRun = counts.get(r.runId) ?? {};
    if (!isEarlierTest(r.configurationId, ofRun)) return [];
    const planCompleted = r.run.plan.status === 'completed';
    const day = {
      runId: r.runId,
      testedOn: dateOnly(r.run.testedDate),
      recordedOn: localDate(r.linkedAt, timeZone),
    };
    return [{ day, row: { ...r, ...earlierTestState(ofRun, { planCompleted }) } }];
  });
  tests.sort((a, b) => compareTests(a.day, b.day));
  const byClass = new Map<number, EarlierTestRow[]>();
  for (const { row } of tests) {
    const ofClass = byClass.get(row.classId);
    if (ofClass) ofClass.push(row);
    else byClass.set(row.classId, [row]);
  }
  return byClass;
}

export const testsOfSet =
  (tests: readonly EarlierTestRow[] = []): TestsOfSet =>
  (configurationId) =>
    tests.filter((t) => t.configurationId === configurationId);
