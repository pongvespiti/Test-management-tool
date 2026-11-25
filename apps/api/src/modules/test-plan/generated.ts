import type { TestPlan } from '@tmt/database';
import {
  TOPIC_JUDGEMENT_LABELS,
  deviceTableFromRuns,
  EMPTY_DEVICE_TABLE,
  type DeviceLibrary,
  type DeviceTable,
  buildTopicSummary,
  sumTopicTotals,
  topicKeyOf,
  type TopicNotesDTO,
  type TopicRunCaseInput,
  type TopicRunInput,
} from '@tmt/shared';
import { loadUserRefs, refOf } from '../../common/users/user-refs.js';
import type { Db } from '../../prisma/prisma.service.js';
import { libraryOfRow } from '../dimensions/dimensions.service.js';
import { envOf } from '../execution/execution.mapper.js';
import { loadTopicNotes } from '../execution/topic-summary.service.js';

type CaseRow = TopicRunCaseInput;

/** What generated test plan values are computed from: the plan's runs, their results and texts. */
export interface GenerationContext {
  runs: TopicRunInput[];
  caseRows: CaseRow[];
  testerOf: Map<number, string | null>;
  /** Summary report texts of this plan by topic key (own Doc No. only). */
  notes: Map<string, TopicNotesDTO>;
  /** Device library of the project (column order and types of generated tables). */
  library: DeviceLibrary;
}

export interface GeneratedValues {
  device: string;
  pic: string;
  result: string;
  docNo: string;
  runs: number;
  deviceTable: DeviceTable;
}

export const NO_GENERATED: GeneratedValues = {
  device: '',
  pic: '',
  result: '',
  docNo: '',
  runs: 0,
  deviceTable: EMPTY_DEVICE_TABLE,
};

export async function loadGenerationContext(db: Db, plan: TestPlan): Promise<GenerationContext> {
  const runs = await db.testRun.findMany({
    where: { planId: plan.id },
    orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
    select: {
      id: true,
      code: true,
      scenario: true,
      sortOrder: true,
      environment: true,
      testerId: true,
      build: { select: { name: true } },
      suite: { select: { id: true, name: true, topic: true, sortOrder: true } },
    },
  });
  const caseRows =
    runs.length === 0
      ? []
      : await db.runCase.findMany({
          where: { runId: { in: runs.map((r) => r.id) } },
          select: {
            runId: true,
            summaryGroup: true,
            sectionPath: true,
            caseType: true,
            status: true,
            sortOrder: true,
          },
          orderBy: [{ runId: 'asc' }, { sortOrder: 'asc' }, { id: 'asc' }],
        });
  const users = await loadUserRefs(
    db,
    runs.map((r) => r.testerId),
  );
  const names = new Set<string>();
  for (const r of runs) {
    names.add(r.suite.name);
    if (r.suite.topic?.trim()) names.add(r.suite.topic);
  }
  const project = await db.project.findUniqueOrThrow({
    where: { id: plan.projectId },
    select: { deviceLibrary: true, envDimensions: true },
  });
  return {
    library: libraryOfRow(project).library,
    runs: runs.map((r) => ({
      id: r.id,
      code: r.code,
      scenario: r.scenario,
      sortOrder: r.sortOrder,
      environment: envOf(r),
      build: r.build?.name ?? null,
      suite: r.suite,
    })),
    caseRows: caseRows.map((c) => ({ ...c, sectionPath: c.sectionPath ?? [] })),
    testerOf: new Map(runs.map((r) => [r.id, refOf(users, r.testerId)?.displayName ?? null])),
    notes: await loadTopicNotes(db, plan.projectId, plan.id, [...names]),
  };
}

/** Device / PIC / result / Doc No. of the plan's runs of the given suites (in link order). */
export function generatedFor(ctx: GenerationContext, suiteIds: readonly number[]): GeneratedValues {
  if (suiteIds.length === 0) return NO_GENERATED;
  const wanted = new Set(suiteIds);
  const list = ctx.runs.filter((r) => wanted.has(r.suite.id));
  const device = list
    .map((r) => {
      const env = r.environment.map((e) => e.value.trim()).filter(Boolean);
      return env.length ? `${r.code}: ${env.join(' / ')}` : r.code;
    })
    .join('\n');
  const pic = [
    ...new Set(list.map((r) => ctx.testerOf.get(r.id)).filter((t): t is string => !!t)),
  ].join(', ');
  // One summary per suite (a summary of a suite name only takes that suite's runs).
  const suiteNames = [...new Set(list.map((r) => r.suite.name))];
  const result =
    list.length === 0
      ? ''
      : TOPIC_JUDGEMENT_LABELS[
          sumTopicTotals(
            suiteNames.map(
              (name) =>
                buildTopicSummary(
                  name,
                  list.filter((r) => r.suite.name === name),
                  ctx.caseRows,
                  'summary',
                  null,
                ).totals,
            ),
          ).judgement
        ];
  let docNo = '';
  for (const id of suiteIds) {
    const suite = ctx.runs.find((r) => r.suite.id === id)?.suite;
    if (!suite) continue;
    const keys = [suite.name, ...(suite.topic?.trim() ? [suite.topic] : [])];
    docNo = keys.map((k) => ctx.notes.get(topicKeyOf(k))?.docNo ?? '').find(Boolean) ?? '';
    if (docNo) break;
  }
  const deviceTable = deviceTableFromRuns(
    list.map((r) => r.environment),
    ctx.library,
  );
  return { device, pic, result, docNo, runs: list.length, deviceTable };
}
