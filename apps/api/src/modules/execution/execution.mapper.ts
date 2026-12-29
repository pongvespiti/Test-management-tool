/** Prisma rows of plans, runs, run cases and results → response DTOs (pure functions). */
import {
  Prisma,
  type RunCase,
  type RunCaseResult,
  type RunTimeEntry,
  type Suite,
  type TestPlan,
  type TestRun,
} from '@tmt/database';
import {
  addCounts,
  emptyCounts,
  suggestJudgement,
  type AttachmentDTO,
  type CaseRunHistoryItem,
  type EnvEntryDTO,
  type NamedRef,
  type PlanDTO,
  type ResultHistoryDTO,
  type ResultStatus,
  type RunCaseDTO,
  type RunDTO,
  type RunTimeDTO,
  type RunRef,
  type RunStepDTO,
  type RunSummaryDTO,
  type StatusCounts,
  type StepResultDTO,
  type TimeEntryDTO,
  type UserRef,
} from '@tmt/shared';
import { dateOnly, iso, refOf } from '../../common/users/user-refs.js';
import { envPinsOf, fieldDefsOf } from '../library/library.mapper.js';

/** Sum of case estimates of a run; remaining = untested run cases only. */
export type RunEstimate = RunDTO['estimate'];

export function emptyRunTime(): RunTimeDTO {
  return { elapsedSec: 0, waitingSec: 0, loggedSec: 0 };
}

export function addRunTime(a: RunTimeDTO, b: RunTimeDTO): RunTimeDTO {
  return {
    elapsedSec: a.elapsedSec + b.elapsedSec,
    waitingSec: a.waitingSec + b.waitingSec,
    loggedSec: a.loggedSec + b.loggedSec,
  };
}

/** Suite fields shown in a RunDTO. */
export type RunSuite = Pick<
  Suite,
  'id' | 'name' | 'prefix' | 'fieldDefs' | 'topic' | 'sortOrder' | 'isGuiTest' | 'envPins'
>;

/** Environment entries of a run (`[{ label, value }]`). */
export function envOf(run: Pick<TestRun, 'environment'>): EnvEntryDTO[] {
  return Array.isArray(run.environment) ? (run.environment as unknown as EnvEntryDTO[]) : [];
}

/** Environment entries as a JSON column value. */
export function envInput(env: readonly EnvEntryDTO[]): Prisma.InputJsonValue {
  return env.map((e) => ({ label: e.label, value: e.value }));
}

/** Snapshot steps of a run case. */
export function runStepsOf(rc: Pick<RunCase, 'steps'>): RunStepDTO[] {
  return Array.isArray(rc.steps) ? (rc.steps as unknown as RunStepDTO[]) : [];
}

/** Per-step results of a run case, or null when none were recorded. */
export function stepResultsOf(v: unknown): StepResultDTO[] | null {
  return Array.isArray(v) ? (v as StepResultDTO[]) : null;
}

/** Step results as a nullable JSON column value (`null` → SQL NULL). */
export function stepResultsInput(
  v: StepResultDTO[] | null,
): Prisma.InputJsonValue | typeof Prisma.DbNull {
  return v === null ? Prisma.DbNull : (v as unknown as Prisma.InputJsonValue);
}

export function toRunDTO(
  run: TestRun,
  plan: Pick<TestPlan, 'docNo' | 'title' | 'status' | 'releaseId'>,
  suite: RunSuite,
  counts: StatusCounts,
  users: Map<number, UserRef>,
  sourceRun: RunRef | null = null,
  estimate: RunEstimate = { totalMinutes: 0, remainingMinutes: 0 },
  build: NamedRef | null = null,
  time: RunTimeDTO = emptyRunTime(),
): RunDTO {
  return {
    id: run.id,
    planId: run.planId,
    planDocNo: plan.docNo,
    planTitle: plan.title,
    planStatus: plan.status,
    planReleaseId: plan.releaseId,
    suite: {
      id: suite.id,
      name: suite.name,
      prefix: suite.prefix,
      fieldDefs: fieldDefsOf(suite),
      topic: suite.topic,
      sortOrder: suite.sortOrder,
      isGuiTest: suite.isGuiTest,
      envPins: envPinsOf(suite),
    },
    code: run.code,
    scenario: run.scenario,
    environment: envOf(run),
    tester: refOf(users, run.testerId),
    testedDate: dateOnly(run.testedDate),
    dueDate: dateOnly(run.dueDate),
    judgement: run.judgement,
    judgementNote: run.judgementNote,
    remark: run.remark,
    reportDocNo: run.reportDocNo,
    sortOrder: run.sortOrder,
    counts,
    suggestedJudgement: suggestJudgement(counts),
    sourceRun,
    build,
    estimate,
    time,
    createdAt: run.createdAt.toISOString(),
    updatedAt: run.updatedAt.toISOString(),
  };
}

export function toRunCaseDTO(
  rc: RunCase,
  users: Map<number, UserRef>,
  defectCount = 0,
  attachmentCount = 0,
  lastResultId: number | null = null,
): RunCaseDTO {
  return {
    id: rc.id,
    runId: rc.runId,
    testCaseId: rc.testCaseId,
    displayId: rc.displayId,
    code: rc.code,
    title: rc.title,
    caseType: rc.caseType,
    sectionPath: rc.sectionPath ?? [],
    priority: rc.priority,
    tags: rc.tags ?? [],
    estimateMinutes: rc.estimateMinutes,
    references: rc.references,
    template: rc.template,
    precondition: rc.precondition,
    procedure: rc.procedure,
    expected: rc.expected,
    steps: runStepsOf(rc),
    caseRemark: rc.caseRemark,
    summaryGroup: rc.summaryGroup,
    custom: (rc.custom ?? {}) as Record<string, string>,
    sortOrder: rc.sortOrder,
    assignee: refOf(users, rc.assigneeId),
    status: rc.status,
    actualResult: rc.actualResult,
    resultRemark: rc.resultRemark,
    executedBy: refOf(users, rc.executedById),
    executedAt: iso(rc.executedAt),
    elapsedSec: rc.elapsedSec,
    waitingSec: rc.waitingSec,
    stepResults: stepResultsOf(rc.stepResults),
    defectCount,
    attachmentCount,
    lastResultId,
    updatedAt: rc.updatedAt.toISOString(),
  };
}

export function toResultHistoryDTO(
  h: RunCaseResult,
  users: Map<number, UserRef>,
): ResultHistoryDTO {
  return {
    id: h.id,
    status: h.status,
    actualResult: h.actualResult,
    remark: h.remark,
    elapsedSec: h.elapsedSec,
    waitingSec: h.waitingSec,
    stepResults: stepResultsOf(h.stepResults),
    source: h.source,
    executedBy: refOf(users, h.executedById),
    executedAt: h.executedAt.toISOString(),
    undoneAt: iso(h.undoneAt),
  };
}

/** Run line of a PlanDTO. */
export function toRunSummaryDTO(
  run: TestRun,
  suiteName: string,
  counts: StatusCounts,
  sourceRun: RunRef | null,
  time: RunTimeDTO = emptyRunTime(),
): RunSummaryDTO {
  return {
    id: run.id,
    code: run.code,
    scenario: run.scenario,
    suiteName,
    environment: envOf(run),
    counts,
    judgement: run.judgement,
    sourceRun,
    time,
  };
}

/** PlanDTO from the plan row and its loaded parts; counts are the sum over its runs. */
export function toPlanDTO(
  p: TestPlan,
  parts: {
    release: NamedRef | null;
    signedCopy: AttachmentDTO | null;
    runs: RunSummaryDTO[];
    users: Map<number, UserRef>;
  },
): PlanDTO {
  const total = parts.runs.reduce((sum, r) => addCounts(sum, r.counts), emptyCounts());
  return {
    id: p.id,
    projectId: p.projectId,
    release: parts.release,
    docNo: p.docNo,
    title: p.title,
    purpose: p.purpose,
    testMethod: p.testMethod,
    judgementCriteria: p.judgementCriteria,
    rawDataPath: p.rawDataPath,
    reportMode: p.reportMode,
    startDate: dateOnly(p.startDate),
    dueDate: dateOnly(p.dueDate),
    overallJudgement: p.overallJudgement,
    judgementNote: p.judgementNote,
    suggestedJudgement: suggestJudgement(total),
    status: p.status,
    completedAt: iso(p.completedAt),
    completedBy: refOf(parts.users, p.completedById),
    templateId: p.templateId,
    signedCopy: parts.signedCopy,
    counts: total,
    time: parts.runs.reduce((sum, r) => addRunTime(sum, r.time), emptyRunTime()),
    runs: parts.runs,
    createdBy: refOf(parts.users, p.createdById),
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
  };
}

/** A run case of the same library case, with its run, plan and release. */
export interface CaseRunHistoryRow {
  id: number;
  status: ResultStatus;
  actualResult: string | null;
  executedById: number | null;
  executedAt: Date | null;
  run: {
    id: number;
    code: string;
    plan: { id: number; docNo: string; title: string; release: { name: string } | null };
  };
}

export function toCaseRunHistoryItem(
  r: CaseRunHistoryRow,
  users: Map<number, UserRef>,
): CaseRunHistoryItem {
  return {
    runCaseId: r.id,
    runId: r.run.id,
    runCode: r.run.code,
    planId: r.run.plan.id,
    planDocNo: r.run.plan.docNo,
    planTitle: r.run.plan.title,
    releaseName: r.run.plan.release?.name ?? null,
    status: r.status,
    actualResult: r.actualResult,
    executedBy: refOf(users, r.executedById),
    executedAt: iso(r.executedAt),
  };
}

/** A time entry row with its person; `users` is the batch-loaded refs. */
export function toTimeEntryDTO(
  row: Pick<
    RunTimeEntry,
    'id' | 'runId' | 'userId' | 'kind' | 'seconds' | 'note' | 'workedOn' | 'createdAt'
  >,
  users: Map<number, UserRef>,
): TimeEntryDTO {
  return {
    id: row.id,
    runId: row.runId,
    user: refOf(users, row.userId),
    kind: row.kind,
    seconds: row.seconds,
    note: row.note,
    date: row.workedOn.toISOString().slice(0, 10),
    createdAt: row.createdAt.toISOString(),
  };
}
