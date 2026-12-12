/**
 * Data of a plan's test report (spec §8, ADR-002) for `renderReport`: labels in export wording,
 * environment in suite-template order, summary groups from the plan matrix, step cases as
 * numbered text. Reads only run snapshots (ADR-003).
 */
import type { RunCase, TestPlan } from '@tmt/database';
import type {
  ReportCase,
  ReportData,
  ReportRun,
  ReportScopeInfo,
  ReportSession,
  ReportTopic,
} from '@tmt/excel';
import {
  CASE_PRIORITY_LABELS,
  JUDGEMENT_LABELS,
  MATRIX_CELL_EXPORT_LABELS,
  PLAN_STATUS_LABELS,
  REQUIREMENT_SOURCE_LABELS,
  SESSION_STATUS_LABELS,
  RESULT_EXPORT_LABELS,
  defectKey,
  OPEN_DEFECT_STATUSES,
  slugKey,
  stepsToText,
  TOPIC_JUDGEMENT_LABELS,
  buildTopicSummary,
  runsInScope,
  scopesOfRuns,
  topicKeyOf,
  type EnvEntryDTO,
  type FieldDef,
  type TopicNotesDTO,
  type TopicRunInput,
  PLAN_REVIEW_TOPIC,
  planReviewStatus,
  type SignSlotDTO,
  type TestPlanDocDTO,
  reviewStatusLabel,
} from '@tmt/shared';
import { notFound } from '../../common/errors/app.exception.js';
import { dateOnly, loadUserRefs, refOf } from '../../common/users/user-refs.js';
import type { Db } from '../../prisma/prisma.service.js';
import { envOf, runStepsOf } from '../execution/execution.mapper.js';
import { buildRefs, countsByRun } from '../execution/execution.queries.js';
import { computePlanMatrix } from '../execution/matrix.js';
import { loadReviews } from '../execution/reviews.service.js';
import { loadTestPlan } from '../test-plan/test-plan.queries.js';
import { loadTopicNotes } from '../execution/topic-summary.service.js';
import { dateInZone, safeTimeZone } from '../execution/report-time.js';
import { envTemplateOf, fieldDefsOf } from '../library/library.mapper.js';
import { needsReview } from '../requirements/requirements.service.js';
import { dimensionRows, requirementRows } from './report-extras.js';

/** Case result remark: the library remark and the tester's remark (both, when they differ). */
function remarkOf(rc: Pick<RunCase, 'caseRemark' | 'resultRemark'>): string | null {
  const parts = [rc.caseRemark, rc.resultRemark].filter(
    (v, i, all): v is string => Boolean(v) && all.indexOf(v) === i,
  );
  return parts.length ? parts.join('\n') : null;
}

/** One row of `${table:cases.*}` (1-based `no` within the run). */
export function reportCaseOf(rc: RunCase, no: number): ReportCase {
  const texts =
    rc.template === 'steps'
      ? stepsToText(runStepsOf(rc))
      : { procedure: rc.procedure ?? '', expected: rc.expected ?? '' };
  const item: ReportCase = {
    no,
    code: rc.code ?? rc.displayId,
    section: (rc.sectionPath ?? []).join(' / '),
    sectionPath: rc.sectionPath ?? [],
    title: rc.title,
    type: rc.caseType,
    precondition: rc.precondition,
    procedure: texts.procedure || null,
    expected: texts.expected || null,
    result: RESULT_EXPORT_LABELS[rc.status] ?? '',
    actual: rc.actualResult,
    remark: remarkOf(rc),
    priority: CASE_PRIORITY_LABELS[rc.priority] ?? rc.priority,
    tags: (rc.tags ?? []).join(', '),
    references: rc.references,
    estimate: rc.estimateMinutes,
  };
  for (const [key, value] of Object.entries((rc.custom ?? {}) as Record<string, string>)) {
    item[`cf_${key}`] = value;
  }
  return item;
}

/** Environment entries in the suite template's order, other labels after them. */
export function orderedEnv(entries: EnvEntryDTO[], template: string[]): EnvEntryDTO[] {
  const rank = new Map(template.map((l, i) => [l.toLowerCase(), i]));
  return entries
    .map((e, i) => ({ e, r: rank.get(e.label.toLowerCase()) ?? template.length + i }))
    .toSorted((a, b) => a.r - b.r)
    .map((x) => x.e);
}

/** Report data plus the rows of the test plan form with their generated and typed values. */
/**
 * A test plan row generated from the plan's runs (one per sub-topic): what plans showed before
 * they had their own table, and what a plan's table is first filled with.
 */
export interface SeedPlanRow {
  value: string;
  no: string;
  topic: string;
  /** Topic name on every row. */
  topicAll: string;
  subNo: string;
  subTopic: string;
  runs: number;
  suiteIds: number[];
  generated: { devices: string; pic: string; result: string };
  notes: TopicNotesDTO;
  shown: {
    purpose: string;
    category: string;
    devices: string;
    pic: string;
    result: string;
    docNo: string;
    remark: string;
  };
}

export type PlanReportData = ReportData & {
  testPlanRows: SeedPlanRow[];
  /** The plan's own test plan table (no topics = not created yet; topics then come from the runs). */
  testPlanDoc: TestPlanDocDTO;
};

/** Part of the plan one export covers: the whole plan, one topic / sub-topic, or one run. */
export interface ReportScope {
  topic?: string;
  runId?: number;
}

export async function buildPlanReportData(
  db: Db,
  opts: {
    project: { name: string; key: string };
    plan: TestPlan;
    timezone: string;
    now?: Date;
    scope?: ReportScope;
  },
): Promise<PlanReportData> {
  const { plan } = opts;
  const scope = opts.scope ?? {};
  const tz = safeTimeZone(opts.timezone);
  const release =
    plan.releaseId !== null
      ? await db.release.findUnique({ where: { id: plan.releaseId }, select: { name: true } })
      : null;
  const allRuns = await db.testRun.findMany({
    where: { planId: plan.id },
    orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
  });
  const suiteRows = allRuns.length
    ? await db.suite.findMany({
        where: { id: { in: [...new Set(allRuns.map((r) => r.suiteId))] } },
      })
    : [];
  const suiteRefs = new Map(
    suiteRows.map((s) => [
      s.id,
      { id: s.id, name: s.name, topic: s.topic, sortOrder: s.sortOrder },
    ]),
  );
  const allBuilds = await buildRefs(
    db,
    allRuns.map((r) => r.buildId),
  );
  const topicRuns: TopicRunInput[] = allRuns.map((r) => ({
    id: r.id,
    code: r.code,
    scenario: r.scenario,
    sortOrder: r.sortOrder,
    environment: envOf(r),
    build: (r.buildId !== null ? allBuilds.get(r.buildId)?.name : null) ?? null,
    suite: suiteRefs.get(r.suiteId) ?? { id: r.suiteId, name: '', topic: null, sortOrder: 0 },
  }));
  // The runs this file covers.
  let scopeTopic = '';
  let inScope = topicRuns;
  if (scope.runId !== undefined) {
    inScope = topicRuns.filter((r) => r.id === scope.runId);
    if (inScope.length === 0) throw notFound('Test run', 'RUN_NOT_FOUND');
    scopeTopic = inScope[0]!.suite.name;
  } else if (scope.topic !== undefined) {
    const value = scopesOfRuns(topicRuns).find(
      (s) => topicKeyOf(s.value) === topicKeyOf(scope.topic!),
    )?.value;
    inScope = value ? runsInScope(topicRuns, value) : [];
    if (!value || inScope.length === 0) throw notFound('Topic', 'TOPIC_NOT_FOUND');
    scopeTopic = value;
  }
  const scopeIds = new Set(inScope.map((r) => r.id));
  const runs = allRuns.filter((r) => scopeIds.has(r.id));
  const runIds = runs.map((r) => r.id);
  const suiteById = new Map(suiteRows.map((s) => [s.id, s]));
  const builds = await buildRefs(
    db,
    runs.map((r) => r.buildId),
  );
  const users = await loadUserRefs(
    db,
    runs.map((r) => r.testerId),
  );
  const counts = await countsByRun(db, runIds);
  const allCaseRows = allRuns.length
    ? await db.runCase.findMany({
        where: { runId: { in: allRuns.map((r) => r.id) } },
        orderBy: [{ runId: 'asc' }, { sortOrder: 'asc' }, { id: 'asc' }],
      })
    : [];
  const caseRows = allCaseRows.filter((rc) => scopeIds.has(rc.runId));
  const matrix = computePlanMatrix(runs, caseRows, 'summary');
  const cellsByRun = new Map(matrix.rows.map((row) => [row.run.id, row.cells]));

  const reportRuns: ReportRun[] = runs.map((run) => {
    const suite = suiteById.get(run.suiteId);
    const envList = orderedEnv(envOf(run), suite ? envTemplateOf(suite) : []);
    const env: Record<string, string> = {};
    for (const e of envList) env[slugKey(e.label)] = e.value;
    const groups: ReportRun['groups'] = {};
    const cells = cellsByRun.get(run.id) ?? [];
    matrix.groups.forEach((g, i) => {
      const cell = cells[i];
      groups[`g_${slugKey(g)}`] = cell ? MATRIX_CELL_EXPORT_LABELS[cell] : '';
    });
    return {
      code: run.code,
      scenario: run.scenario,
      build: (run.buildId !== null ? builds.get(run.buildId)?.name : null) ?? null,
      tester: refOf(users, run.testerId)?.displayName ?? null,
      testedDate: dateOnly(run.testedDate),
      judgement: run.judgement ? JUDGEMENT_LABELS[run.judgement] : null,
      judgementNote: run.judgementNote,
      remark: run.remark,
      docNo: run.reportDocNo,
      envList,
      env,
      groups,
      counts: counts.get(run.id)!,
      cases: caseRows.filter((rc) => rc.runId === run.id).map((rc, i) => reportCaseOf(rc, i + 1)),
    };
  });

  const { planReview, ...parts } = await topicParts(
    db,
    plan,
    topicRuns,
    allCaseRows,
    inScope,
    scope,
    scopeTopic,
    tz,
  );
  const base = {
    plan: {
      docNo: plan.docNo,
      title: plan.title,
      purpose: plan.purpose,
      testMethod: plan.testMethod,
      judgementCriteria: plan.judgementCriteria,
      rawDataPath: plan.rawDataPath,
      overallJudgement: plan.overallJudgement ? JUDGEMENT_LABELS[plan.overallJudgement] : null,
      judgementNote: plan.judgementNote,
      status: PLAN_STATUS_LABELS[plan.status] ?? plan.status,
    },
  };
  return {
    today: dateInZone(opts.now ?? new Date(), tz),
    project: opts.project,
    release: release ? { name: release.name } : null,
    groups: matrix.groups,
    runs: reportRuns,
    requirements: await requirementTable(db, plan.projectId, caseRows),
    dimensions: dimensionRows(reportRuns),
    sessions: await sessionTable(db, plan.projectId, plan.releaseId, tz),
    ...parts,
    plan: { ...base.plan, ...planReview },
  };
}

const judgementLabel = (j: keyof typeof TOPIC_JUDGEMENT_LABELS) => TOPIC_JUDGEMENT_LABELS[j];

function hasText(n: TopicNotesDTO | undefined): boolean {
  return Boolean(n && (n.purpose || n.method || n.criteria || n.scope || n.remarks || n.docNo));
}

/** `${report.*}` (what the file covers, with the topic's texts) and `${table:topics.*}`. */
async function topicParts(
  db: Db,
  plan: TestPlan,
  runs: TopicRunInput[],
  caseRows: RunCase[],
  inScope: TopicRunInput[],
  scope: ReportScope,
  scopeTopic: string,
  tz: string,
): Promise<{
  report: ReportScopeInfo;
  topics: ReportTopic[];
  testPlanRows: SeedPlanRow[];
  testPlanDoc: TestPlanDocDTO;
  planReview: Record<string, string> & { reviewStatus: string };
}> {
  const scopes = scopesOfRuns(runs);
  const reviews = await loadReviews(db, plan.id, [
    ...scopes.map((s) => s.value),
    ...(scopeTopic ? [scopeTopic] : []),
    PLAN_REVIEW_TOPIC,
  ]);
  const reviewOf = (topic: string) =>
    reviews.find((r) => topicKeyOf(r.topic) === topicKeyOf(topic));
  const signOf = (topic: string) => {
    const r = reviewOf(topic);
    const who = (s: SignSlotDTO | null | undefined) =>
      s ? `${s.by?.displayName ?? ''}${s.for ? ` for ${s.for.displayName}` : ''}` : '';
    const when = (s: SignSlotDTO | null | undefined) => (s ? dateInZone(new Date(s.at), tz) : '');
    return {
      status: reviewStatusLabel(r),
      approvedBy: who(r?.approved),
      approvedAt: when(r?.approved),
      makeBy: who(r?.made),
      makeAt: when(r?.made),
      checkBy: who(r?.checked),
      checkAt: when(r?.checked),
      approveBy: who(r?.approved),
      approveAt: when(r?.approved),
    };
  };
  const rc = caseRows.map((c) => ({
    runId: c.runId,
    summaryGroup: c.summaryGroup,
    sectionPath: c.sectionPath ?? [],
    caseType: c.caseType,
    status: c.status,
    sortOrder: c.sortOrder,
  }));
  const parentOf = new Map<string, string>();
  let parent = '';
  for (const s of scopes) {
    if (s.level === 1) parent = s.value;
    else parentOf.set(topicKeyOf(s.value), parent);
  }
  const notes = await loadTopicNotes(db, plan.projectId, plan.id, [
    ...scopes.map((s) => s.value),
    ...(scopeTopic ? [scopeTopic] : []),
  ]);
  const notesFor = (value: string): TopicNotesDTO | undefined => {
    const own = notes.get(topicKeyOf(value));
    if (hasText(own)) return own;
    const p = parentOf.get(topicKeyOf(value));
    return p ? notes.get(topicKeyOf(p)) : own;
  };
  const judgementOf = (value: string, list: TopicRunInput[]) =>
    judgementLabel(buildTopicSummary(value, list, rc, 'summary', null).totals.judgement);

  // What this file covers.
  const scopeNotes = scopeTopic ? notesFor(scopeTopic) : undefined;
  const report: ReportScopeInfo = {
    scope:
      scope.runId !== undefined ? 'Test run' : scope.topic !== undefined ? 'Topic' : 'Test plan',
    topic: scopeTopic,
    docNo: scopeNotes?.docNo ?? '',
    purpose: scopeNotes?.purpose ?? '',
    method: scopeNotes?.method ?? '',
    criteria: scopeNotes?.criteria ?? '',
    testScope: scopeNotes?.scope ?? '',
    remarks: scopeNotes?.remarks ?? '',
    judgement: scopeTopic
      ? notes.get(topicKeyOf(scopeTopic))?.result || judgementOf(scopeTopic, inScope)
      : plan.overallJudgement
        ? JUDGEMENT_LABELS[plan.overallJudgement]
        : '',
    runs: inScope.map((r) => r.code).join(', '),
    // The file of the whole plan is approved only when every report in it is (filled in below).
    ...(scopeTopic ? signOf(scopeTopic) : { status: 'Draft', approvedBy: '', approvedAt: '' }),
  };

  // One row per sub-topic (or per topic without sub-topics), numbered as in the plan outline.
  const testerRows = await db.testRun.findMany({
    where: { id: { in: runs.map((r) => r.id) } },
    select: { id: true, testerId: true },
  });
  const users = await loadUserRefs(
    db,
    testerRows.map((r) => r.testerId),
  );
  const testerOf = new Map(
    testerRows.map((r) => [r.id, refOf(users, r.testerId)?.displayName ?? null]),
  );
  const topics: ReportTopic[] = [];
  const testPlanRows: SeedPlanRow[] = [];
  scopes.forEach((s, i) => {
    if (s.level === 2) return;
    const children = [];
    for (let j = i + 1; j < scopes.length && scopes[j]!.level === 2; j++) children.push(scopes[j]!);
    const rows = children.length ? children : [s];
    rows.forEach((row, k) => {
      const list = runsInScope(runs, row.value);
      const n = notesFor(row.value);
      // Overrides belong to this row of this plan only.
      const own = notes.get(topicKeyOf(row.value))!;
      const generated = {
        devices: list
          .map((r) => {
            const env = r.environment.map((e) => e.value.trim()).filter(Boolean);
            return env.length ? `${r.code}: ${env.join(' / ')}` : r.code;
          })
          .join('\n'),
        pic: [...new Set(list.map((r) => testerOf.get(r.id)).filter((t): t is string => !!t))].join(
          ', ',
        ),
        result: judgementOf(row.value, list),
      };
      const shown = {
        purpose: n?.purpose ?? '',
        category: n?.scope ?? '',
        devices: own.devices || generated.devices,
        pic: own.pic || generated.pic,
        result: own.result || generated.result,
        docNo: own.docNo,
        remark: own.planRemark,
      };
      topics.push({
        no: k === 0 ? s.number : '',
        topic: k === 0 ? s.value : '',
        topicAll: s.value,
        subNo: row.number,
        subTopic: row.value,
        purpose: shown.purpose,
        category: shown.category,
        method: n?.method ?? '',
        criteria: n?.criteria ?? '',
        devices: shown.devices,
        pic: shown.pic,
        result: shown.result,
        docNo: shown.docNo,
        remark: shown.remark,
        runs: list.length,
        status: signOf(row.value).status,
      });
      testPlanRows.push({
        value: row.value,
        no: k === 0 ? s.number : '',
        topic: k === 0 ? s.value : '',
        topicAll: s.value,
        subNo: row.number,
        subTopic: row.value,
        runs: list.length,
        suiteIds: [...new Set(list.map((r) => r.suite.id))],
        generated,
        notes: own,
        shown,
      });
    });
  });
  const table = await loadTestPlan(db, plan);
  if (table.topics.length > 0) {
    // The plan's own table is the test plan document.
    topics.splice(
      0,
      topics.length,
      ...table.topics.flatMap((t) =>
        t.rows.map((r, k): ReportTopic => ({
          no: k === 0 ? t.no : '',
          topic: k === 0 ? t.name : '',
          topicAll: t.name,
          subNo: r.no,
          subTopic: r.subTopic,
          purpose: r.purpose,
          category: r.category,
          method: '',
          criteria: '',
          devices: r.shown.device,
          pic: r.shown.pic,
          result: r.shown.result,
          docNo: r.shown.docNo,
          remark: r.remark,
          runs: r.runs,
          status: signOf(r.subTopic).status,
          environment: r.environment,
          notTested: r.notTested ? 'Not tested' : '',
        })),
      ),
    );
  }
  if (!scopeTopic) {
    report.status = planReviewStatus(
      reviews,
      testPlanRows.map((r) => r.value),
    );
  }
  const planSign = signOf(PLAN_REVIEW_TOPIC);
  return {
    report,
    topics,
    testPlanRows,
    testPlanDoc: table,
    planReview: {
      reviewStatus: planSign.status,
      approvedBy: planSign.approvedBy,
      approvedAt: planSign.approvedAt,
      makeBy: planSign.makeBy,
      makeAt: planSign.makeAt,
      checkBy: planSign.checkBy,
      checkAt: planSign.checkAt,
      approveBy: planSign.approveBy,
      approveAt: planSign.approveAt,
    },
  };
}

/** Requirements tested by the plan's case rows, with their results and open defects. */
async function requirementTable(db: Db, projectId: number, caseRows: RunCase[]) {
  if (caseRows.length === 0) return [];
  const [requirements, links, defectLinks] = await Promise.all([
    db.requirement.findMany({ where: { projectId } }),
    db.requirementCase.findMany({
      where: { requirement: { projectId } },
      select: { requirementId: true, testCaseId: true },
    }),
    db.defectLink.findMany({
      where: {
        runCaseId: { in: caseRows.map((rc) => rc.id) },
        defect: { status: { in: [...OPEN_DEFECT_STATUSES] } },
      },
      select: { runCaseId: true, defect: { select: { seq: true } } },
      orderBy: { defect: { seq: 'asc' } },
    }),
  ]);
  const linked = new Map<number, Set<number>>();
  for (const l of links) {
    const set = linked.get(l.requirementId) ?? new Set<number>();
    set.add(l.testCaseId);
    linked.set(l.requirementId, set);
  }
  const defectKeys = new Map<number, string[]>();
  for (const l of defectLinks) {
    if (l.runCaseId === null) continue;
    defectKeys.set(l.runCaseId, [...(defectKeys.get(l.runCaseId) ?? []), defectKey(l.defect.seq)]);
  }
  return requirementRows(
    requirements.map((r) => ({
      id: r.id,
      key: r.key,
      title: r.title,
      source: REQUIREMENT_SOURCE_LABELS[r.source] ?? r.source,
      externalStatus: r.externalStatus,
      needsReview: needsReview(r),
    })),
    linked,
    caseRows,
    defectKeys,
  );
}

/** Exploratory sessions of the plan's release (none without a release), oldest first. */
async function sessionTable(
  db: Db,
  projectId: number,
  releaseId: number | null,
  tz: string,
): Promise<ReportSession[]> {
  if (releaseId === null) return [];
  const sessions = await db.exploratorySession.findMany({
    where: { projectId, releaseId },
    orderBy: { seq: 'asc' },
    include: {
      owner: { select: { displayName: true } },
      build: { select: { name: true } },
      _count: { select: { notes: true, defects: true } },
    },
  });
  const day = (d: Date | null) => (d ? dateInZone(d, tz) : null);
  return sessions.map((s) => ({
    key: `EXP-${s.seq}`,
    title: s.title,
    status: SESSION_STATUS_LABELS[s.status] ?? s.status,
    owner: s.owner?.displayName ?? null,
    build: s.build?.name ?? null,
    timeBox: s.timeBoxMinutes,
    started: day(s.startedAt),
    ended: day(s.endedAt),
    notes: s._count.notes,
    defects: s._count.defects,
    references: s.references,
    summary: s.summary,
  }));
}

/**
 * Custom fields, environment labels and summary groups a template can refer to: of one suite, or
 * of every non-archived suite of the project (fields de-duplicated by key, labels by slug).
 */
export async function templateContext(
  db: Db,
  projectId: number,
  suiteId: number | null,
): Promise<{ fieldDefs: FieldDef[]; envLabels: string[]; groups: string[] }> {
  const rows = await db.suite.findMany({
    where: suiteId !== null ? { projectId, id: suiteId } : { projectId, isArchived: false },
    orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
  });
  const fieldDefs: FieldDef[] = [];
  const envLabels: string[] = [];
  const seenKeys = new Set<string>();
  const seenSlugs = new Set<string>();
  for (const s of rows) {
    for (const d of fieldDefsOf(s)) {
      if (!seenKeys.has(d.key)) {
        seenKeys.add(d.key);
        fieldDefs.push(d);
      }
    }
    for (const l of envTemplateOf(s)) {
      if (!seenSlugs.has(slugKey(l))) {
        seenSlugs.add(slugKey(l));
        envLabels.push(l);
      }
    }
  }
  const groups = rows.length
    ? (
        await db.testCase.findMany({
          where: {
            suiteId: { in: rows.map((s) => s.id) },
            isDeleted: false,
            summaryGroup: { not: null },
          },
          distinct: ['summaryGroup'],
          select: { summaryGroup: true },
          orderBy: { summaryGroup: 'asc' },
        })
      ).map((r) => r.summaryGroup!)
    : [];
  return { fieldDefs, envLabels, groups };
}
