import { RESULT_STATUSES, type StatusCounts } from '@tmt/shared';

/**
 * Everything a report template can show (spec §8). Labels are already in export wording
 * (e.g. judgement "PASS WITH CONDITION", result "OK with condition"); empty values are '' or null.
 */
export interface ReportData {
  /** ISO date (YYYY-MM-DD) of the export. */
  today: string;
  project: { name: string; key: string };
  release: { name: string } | null;
  plan: {
    docNo: string | null;
    title: string;
    purpose: string | null;
    testMethod: string | null;
    judgementCriteria: string | null;
    rawDataPath: string | null;
    /** Export label, e.g. "PASS". */
    overallJudgement: string | null;
    judgementNote: string | null;
    /** Export label, e.g. "Completed". */
    status: string;
    /** Review of the test plan document: "Draft" or "Approved". */
    reviewStatus?: string;
    /** Who approved the test plan document ('' when not approved). */
    approvedBy?: string;
    /** Date (YYYY-MM-DD) of that approval ('' when not approved). */
    approvedAt?: string;
    /** Make / Check / Approve: who signed ("A for B" when an admin approved for a manager) and when. */
    makeBy?: string;
    makeAt?: string;
    checkBy?: string;
    checkAt?: string;
    approveBy?: string;
    approveAt?: string;
  };
  /** Summary group names in display order (columns of the summary matrix). */
  groups: string[];
  runs: ReportRun[];
  /** Requirements tested by the plan (`${table:requirements.*}`); none when left out. */
  requirements?: ReportRequirement[];
  /** Results by environment value (`${table:dimensions.*}`); none when left out. */
  dimensions?: ReportDimension[];
  /** Exploratory sessions of the plan's release (`${table:sessions.*}`); none when left out. */
  sessions?: ReportSession[];
  /** What this file reports on (`${report.*}`): the whole plan, one topic or one test run. */
  report?: ReportScopeInfo;
  /** Topics and sub-topics of the plan, as in the team's test plan (`${table:topics.*}`). */
  topics?: ReportTopic[];
}

/** `${report.*}`: the part of the plan this file covers and the texts of its report. */
export interface ReportScopeInfo {
  /** "Test plan", "Topic" or "Test run". */
  scope: string;
  /** Topic or sub-topic name; the run's suite for a test run; '' for the whole plan. */
  topic: string;
  /** Document number of the topic's test report (typed in the summary report texts). */
  docNo: string;
  purpose: string;
  method: string;
  criteria: string;
  /** "Test scope" / test category text of the topic. */
  testScope: string;
  remarks: string;
  /** PASS, NOT PASS, IN PROGRESS or NOT STARTED over the runs in the file. */
  judgement: string;
  /** Test IDs in the file, comma separated. */
  runs: string;
  /**
   * Review of the report: "Draft" or "Approved". A whole-plan file is "Approved" only when every
   * report of the plan is.
   */
  status?: string;
  /** Who approved the report ('' when not approved or for a whole-plan file). */
  approvedBy?: string;
  /** Date (YYYY-MM-DD) of the approval. */
  approvedAt?: string;
  /** Make / Check / Approve: who signed ("A for B" when an admin approved for a manager) and when. */
  makeBy?: string;
  makeAt?: string;
  checkBy?: string;
  checkAt?: string;
  approveBy?: string;
  approveAt?: string;
}

/** One row of `${table:topics.*}`: a sub-topic of the plan (or a topic without sub-topics). */
export interface ReportTopic {
  /** Topic number ("1"), only on the first row of the topic (else ''). */
  no: string;
  /** Topic name, only on the first row of the topic (else ''). */
  topic: string;
  /** Topic name on every row. */
  topicAll: string;
  /** "1.1"; for a topic without sub-topics the topic number. */
  subNo: string;
  subTopic: string;
  purpose: string;
  /** Test category / scope text of the sub-topic. */
  category: string;
  method: string;
  criteria: string;
  /** One line per test run: "Test ID: environment values". */
  devices: string;
  /** Testers of the runs, comma separated. */
  pic: string;
  /** PASS, NOT PASS, IN PROGRESS or NOT STARTED. */
  result: string;
  docNo: string;
  remark: string;
  runs: number;
  /** Review of the sub-topic's report: "Draft" or "Approved". */
  status?: string;
  /** Test environment text of the row. */
  environment?: string;
  /** "Not tested" when the step does not test it (row shown grey), else ''. */
  notTested?: string;
  /** Pictures of the Test environment / Device cells (built-in test plan only). */
  pictures?: { environment: ReportPicture[]; device: ReportPicture[] };
}

/** A picture placed in a cell of the built-in test plan. */
export interface ReportPicture {
  fileName: string;
  /** 'png' | 'jpeg' | 'gif' */
  extension: string;
  buffer: Buffer;
}

/** One row of `${table:requirements.*}`: a requirement and the results of the plan's cases that test it. */
export interface ReportRequirement {
  key: string;
  title: string;
  /** Export label: "Excel", "Jira" or "Typed in". */
  source: string;
  /** Status of the Jira issue, for requirements read from Jira. */
  jiraStatus: string | null;
  /** "Passing", "Failing", "In progress" or "Not covered". */
  status: string;
  /** "Review" while the text changed and the cases were not checked again, else ''. */
  review: string;
  /** Case rows of the plan that test the requirement (a case in two runs counts twice). */
  cases: number;
  /** Case results of those rows by status. */
  counts: StatusCounts;
  /** Keys of the open defects raised on those rows, comma separated. */
  defects: string;
}

/** One row of `${table:dimensions.*}`: one value of an environment label (or Build) and its results. */
export interface ReportDimension {
  /** Environment label, e.g. "Platform", or "Build". */
  dimension: string;
  value: string;
  runs: number;
  counts: StatusCounts;
}

/** One row of `${table:sessions.*}`. */
export interface ReportSession {
  /** `EXP-<seq>` */
  key: string;
  title: string;
  /** Export label, e.g. "Completed". */
  status: string;
  owner: string | null;
  build: string | null;
  timeBox: number | null;
  /** ISO date (YYYY-MM-DD). */
  started: string | null;
  ended: string | null;
  notes: number;
  defects: number;
  references: string | null;
  summary: string | null;
}

export interface ReportRun {
  /** Test ID, e.g. "UT_02" — also the name of the run's sheet. */
  code: string;
  scenario: string | null;
  /** Name of the application build under test, e.g. "1.1.7(2.0.0)". */
  build: string | null;
  tester: string | null;
  /** ISO date (YYYY-MM-DD). */
  testedDate: string | null;
  /** Export label, e.g. "NOT PASS". */
  judgement: string | null;
  judgementNote: string | null;
  remark: string | null;
  /** Document number of the run's test report ('' = not set). */
  docNo?: string;
  /** Environment values in template order. */
  envList: { label: string; value: string }[];
  /** Environment values by slug (`slugKey(label)`), for `${env.<slug>}`. */
  env: Record<string, string>;
  /** Summary-matrix cell per group, keyed `g_<slug>` (e.g. `g_set_temperature`: "Pass"). */
  groups: Record<`g_${string}`, string>;
  counts: StatusCounts;
  cases: ReportCase[];
}

export interface ReportCase {
  /** 1-based position in the run. */
  no: number;
  code: string;
  /** Section path joined with " / ". */
  section: string;
  sectionPath: string[];
  title: string;
  type: string;
  precondition: string | null;
  procedure: string | null;
  expected: string | null;
  /** Export label (OK, NG, OK with condition, Blocked, N/T, N/A or ''). */
  result: string;
  actual: string | null;
  remark: string | null;
  /** Priority label, e.g. "High". */
  priority: string;
  /** Tags joined with ", ". */
  tags: string;
  references: string | null;
  /** Estimate in minutes (a number cell), or null. */
  estimate: number | null;
  /** Custom field values keyed `cf_<field key>`. */
  [customField: `cf_${string}`]: string | null | undefined;
}

/** Scalar value a placeholder can produce. */
export type CellScalar = string | number | boolean | Date | null | undefined;

/** One row of a `${table:<name>.<field>}` table. */
export type TableItem = Record<string, CellScalar>;

/** Row of the `${table:runs.*}` summary table. */
export function runTableItem(run: ReportRun): TableItem {
  const item: TableItem = {
    code: run.code,
    scenario: run.scenario,
    build: run.build,
    tester: run.tester,
    testedDate: run.testedDate,
    judgement: run.judgement,
    judgementNote: run.judgementNote,
    remark: run.remark,
  };
  for (const [slug, value] of Object.entries(run.env)) item[`env_${slug}`] = value;
  for (const [key, value] of Object.entries(run.groups)) item[key] = value;
  let total = 0;
  for (const s of RESULT_STATUSES) {
    item[s] = run.counts[s] ?? 0;
    total += run.counts[s] ?? 0;
  }
  item.total = total;
  return item;
}

/** Row of the `${table:cases.*}` table (`sectionMerged` carries the section for merged section cells). */
export function caseTableItem(c: ReportCase): TableItem {
  const item: TableItem = {};
  for (const [k, v] of Object.entries(c)) {
    if (k === 'sectionPath') continue;
    item[k] = v as CellScalar;
  }
  item.sectionMerged = c.section;
  return item;
}

/** Workbook-wide scalar context (`${project.name}`, `${plan.title}`, `${today}` …). */
export function workbookContext(data: ReportData): Record<string, unknown> {
  return {
    today: data.today,
    project: data.project,
    release: data.release ?? { name: '' },
    plan: { reviewStatus: 'Draft', approvedBy: '', approvedAt: '', ...NO_SIGNS, ...data.plan },
    report: {
      status: 'Draft',
      approvedBy: '',
      approvedAt: '',
      ...NO_SIGNS,
      ...(data.report ?? EMPTY_REPORT),
    },
  };
}

const NO_SIGNS = { makeBy: '', makeAt: '', checkBy: '', checkAt: '', approveBy: '', approveAt: '' };

const EMPTY_REPORT: ReportScopeInfo = {
  scope: 'Test plan',
  topic: '',
  docNo: '',
  purpose: '',
  method: '',
  criteria: '',
  testScope: '',
  remarks: '',
  judgement: '',
  runs: '',
};

/** Context of one run sheet: workbook values plus `${run.*}` and `${env.*}`. */
export function runContext(data: ReportData, run: ReportRun): Record<string, unknown> {
  const { cases: _cases, envList: _envList, ...runFields } = run;
  return {
    ...workbookContext(data),
    run: { ...runFields, ...run.counts },
    env: run.env,
  };
}

function withCounts(item: TableItem, counts: StatusCounts): TableItem {
  let total = 0;
  for (const status of RESULT_STATUSES) {
    item[status] = counts[status] ?? 0;
    total += counts[status] ?? 0;
  }
  item.total = total;
  return item;
}

/** Row of the `${table:requirements.*}` table. */
export function requirementTableItem(r: ReportRequirement): TableItem {
  return withCounts(
    {
      key: r.key,
      title: r.title,
      source: r.source,
      jiraStatus: r.jiraStatus,
      status: r.status,
      review: r.review,
      cases: r.cases,
      defects: r.defects,
    },
    r.counts,
  );
}

/** Row of the `${table:dimensions.*}` table. */
export function dimensionTableItem(d: ReportDimension): TableItem {
  return withCounts({ dimension: d.dimension, value: d.value, runs: d.runs }, d.counts);
}

/** Row of the `${table:sessions.*}` table. */
export function sessionTableItem(s: ReportSession): TableItem {
  return { ...s };
}

/** Tables every sheet can use besides the ones of its own context. */
export function workbookTables(data: ReportData): Record<string, TableItem[]> {
  return {
    requirements: (data.requirements ?? []).map(requirementTableItem),
    dimensions: (data.dimensions ?? []).map(dimensionTableItem),
    sessions: (data.sessions ?? []).map(sessionTableItem),
    topics: (data.topics ?? []).map(({ pictures: _pictures, ...t }) => ({ ...t })),
  };
}
