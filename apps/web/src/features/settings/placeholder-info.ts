import { RESULT_STATUSES, slugKey, type ResultStatus, type SuiteDTO } from '@tmt/shared';
import { RESULT_LABELS } from '@/lib/labels';
import type { TemplatePlaceholders } from '@/services/templates';

/** Where a placeholder works (same groups as `GET templates/placeholders`). */
export type PlaceholderGroup =
  'workbook' | 'runs' | 'run' | 'cases' | 'requirements' | 'dimensions' | 'sessions' | 'topics';

export const PLACEHOLDER_GROUPS: {
  key: PlaceholderGroup;
  label: string;
  hint: string;
}[] = [
  {
    key: 'workbook',
    label: 'Workbook',
    hint: 'Single values that work in any cell, header or footer of any sheet.',
  },
  {
    key: 'runs',
    label: 'Summary rows',
    hint: 'Put these in one row of the summary sheet — the row is repeated once per test run.',
  },
  {
    key: 'run',
    label: 'Run sheet',
    hint: 'Values of the run a sheet copy belongs to. Only on the run sheet (cloned once per run).',
  },
  {
    key: 'cases',
    label: 'Case rows',
    hint: 'Put these in one row of the run sheet — the row is repeated once per test case of the run.',
  },
  {
    key: 'requirements',
    label: 'Requirements',
    hint: 'Put these in one row of any sheet — the row is repeated once per requirement that the plan’s cases test, with the results of those cases.',
  },
  {
    key: 'dimensions',
    label: 'By environment',
    hint: 'Put these in one row of any sheet — the row is repeated once per value of an environment label (and per build) with the results of the runs that carry it.',
  },
  {
    key: 'sessions',
    label: 'Exploratory',
    hint: 'Put these in one row of any sheet — the row is repeated once per exploratory session of the plan’s release.',
  },
  {
    key: 'topics',
    label: 'Test plan topics',
    hint: 'For the test plan form: put these in one row of any sheet — the row is repeated once per sub-topic (No., Topic, Sub No., Sub topic, Purpose, Test category, Device under test, PIC, Result, Doc No.).',
  },
];

const TOPIC: Record<string, string> = {
  no: 'Topic number — only on the first row of the topic',
  topic: 'Topic name — only on the first row of the topic',
  topicAll: 'Topic name on every row',
  subNo: 'Sub-topic number (1.1)',
  subTopic: 'Sub-topic name',
  purpose: 'Purpose (summary report texts)',
  category: 'Test category / scope (summary report texts)',
  method: 'Test method (summary report texts)',
  criteria: 'Judgement criteria (summary report texts)',
  devices: 'Device under test — one line per test run with its environment',
  pic: 'Testers of the sub-topic',
  result: 'Result: PASS / NOT PASS / IN PROGRESS / NOT STARTED',
  docNo: 'Document No. of the sub-topic’s test report',
  remark: 'Remark (empty, for writing)',
  runs: 'Number of test runs',
  status: 'Review of the sub-topic report: Draft / Approved',
  environment: 'Test environment text of the row',
  notTested: '"Not tested" when this step does not test the row (grey), else empty',
};

const WORKBOOK: Record<string, string> = {
  'project.name': 'Project name',
  'project.key': 'Project key',
  'release.name': 'Release of the test plan',
  'plan.docNo': 'Document number of the test plan',
  'plan.title': 'Test plan title',
  'plan.purpose': 'Purpose',
  'plan.testMethod': 'Test method',
  'plan.judgementCriteria': 'Judgement criteria',
  'plan.rawDataPath': 'Raw data path',
  'plan.overallJudgement': 'Overall judgement (PASS / PASS WITH CONDITION / NOT PASS)',
  'plan.judgementNote': 'Judgement note',
  'plan.status': 'Plan status',
  'plan.reviewStatus': 'Review of the test plan document: Draft / Approved',
  'plan.approvedBy': 'Who approved the test plan document',
  'plan.approvedAt': 'Date the test plan document was approved',
  'plan.makeBy': 'Who signed Make of the test plan',
  'plan.makeAt': 'Date of Make of the test plan',
  'plan.checkBy': 'Who signed Check of the test plan',
  'plan.checkAt': 'Date of Check of the test plan',
  'plan.approveBy': 'Who signed Approve of the test plan',
  'plan.approveAt': 'Date of Approve of the test plan',
  'report.scope': 'What the file covers: Test plan / Topic / Test run',
  'report.topic': 'Topic or sub-topic of this file (the run’s suite for one test run)',
  'report.docNo': 'Document No. of this topic’s test report',
  'report.purpose': 'Purpose of the topic (summary report texts)',
  'report.method': 'Test method of the topic',
  'report.criteria': 'Judgement criteria of the topic',
  'report.testScope': 'Test scope / category of the topic',
  'report.remarks': 'Remarks & raw data of the topic',
  'report.judgement': 'Result of the runs in this file: PASS / NOT PASS / IN PROGRESS',
  'report.runs': 'Test IDs in this file',
  'report.status':
    'Review of this report: Draft / Approved (whole plan: Approved when every report is)',
  'report.approvedBy': 'Who approved this report',
  'report.approvedAt': 'Date this report was approved',
  'report.makeBy': 'Who signed Make of this report',
  'report.makeAt': 'Date of Make of this report',
  'report.checkBy': 'Who signed Check of this report',
  'report.checkAt': 'Date of Check of this report',
  'report.approveBy': 'Who signed Approve of this report',
  'report.approveAt': 'Date of Approve of this report',
  today: 'Export date',
};

const RUN: Record<string, string> = {
  code: 'Test ID',
  scenario: 'Scenario',
  tester: 'Tester',
  testedDate: 'Tested date',
  judgement: 'Run judgement',
  judgementNote: 'Run judgement note',
  remark: 'Run remark',
  docNo: "Document No. of the run's test report",
  total: 'Number of test cases',
  ...Object.fromEntries(
    RESULT_STATUSES.map((s) => [s, `Number of “${RESULT_LABELS[s]}” results`] as const),
  ),
};

const CASE: Record<string, string> = {
  no: 'Row number (1, 2, 3 …)',
  code: 'Case code (system id when empty)',
  section: 'Section name, on the first row of each section',
  sectionMerged: 'Section name, cells merged down the whole section',
  title: 'Title / test item',
  type: 'Normal / Abnormal / Boundary',
  precondition: 'Precondition',
  procedure: 'Procedure (steps as numbered text)',
  expected: 'Expected result',
  result: 'Result (OK, NG, OK with condition, N/T, N/A)',
  actual: 'Actual result',
  remark: 'Remark (library remark + result remark)',
  priority: 'Priority',
  tags: 'Tags, comma separated',
  references: 'References (requirements, Jira keys …)',
  estimate: 'Estimate in minutes',
};

const COUNTS: Record<string, string> = Object.fromEntries(
  [...RESULT_STATUSES, 'total'].map((s) => [
    s,
    s === 'total'
      ? 'Number of case rows'
      : `Number of “${RESULT_LABELS[s as ResultStatus]}” results`,
  ]),
);

const REQUIREMENT: Record<string, string> = {
  key: 'Requirement ID',
  title: 'Requirement title',
  source: 'Where it came from (Excel, Jira, Typed in)',
  jiraStatus: 'Status of the Jira issue',
  status: 'Passing, Failing, In progress or Not covered',
  review: '“Review” while the text changed and the cases were not checked again',
  cases: 'Case rows of the plan that test it',
  defects: 'Open defects raised on those case rows',
  ...COUNTS,
};

const DIMENSION: Record<string, string> = {
  dimension: 'Environment label (Platform, Unit model …) or Build',
  value: 'The value of that label',
  runs: 'Number of runs that carry the value',
  ...COUNTS,
};

const SESSION: Record<string, string> = {
  key: 'Session key (EXP-1)',
  title: 'Session title',
  status: 'Planned, In progress or Completed',
  owner: 'Owner',
  build: 'Build under test',
  timeBox: 'Time box in minutes',
  started: 'Start date',
  ended: 'End date',
  notes: 'Number of notes',
  defects: 'Number of defects found',
  references: 'References explored',
  summary: 'Debrief summary',
};

/** Labels of custom fields and environment entries, to explain `cf_*` / `env_*` placeholders. */
export interface PlaceholderNames {
  fields: Map<string, string>;
  env: Map<string, string>;
}

export function placeholderNames(suites: readonly SuiteDTO[] | undefined): PlaceholderNames {
  const fields = new Map<string, string>();
  const env = new Map<string, string>();
  for (const s of suites ?? []) {
    for (const f of s.fieldDefs) if (!fields.has(f.key)) fields.set(f.key, f.label);
    for (const label of s.envTemplate) {
      const slug = slugKey(label);
      if (!env.has(slug)) env.set(slug, label);
    }
  }
  return { fields, env };
}

/** `${plan.title}` → `plan.title` (the check endpoint returns inner texts, the reference wraps them). */
export function innerOf(placeholder: string): string {
  const t = placeholder.trim();
  return t.startsWith('${') && t.endsWith('}') ? t.slice(2, -1) : t;
}

export function wrapPlaceholder(inner: string): string {
  return `\${${innerOf(inner)}}`;
}

/** Group of a placeholder by its shape (used to sort the placeholders found in a template). */
export function groupOf(placeholder: string): PlaceholderGroup {
  const inner = innerOf(placeholder);
  if (inner.startsWith('table:runs.')) return 'runs';
  if (inner.startsWith('table:cases.')) return 'cases';
  if (inner.startsWith('table:requirements.')) return 'requirements';
  if (inner.startsWith('table:dimensions.')) return 'dimensions';
  if (inner.startsWith('table:sessions.')) return 'sessions';
  if (inner.startsWith('table:topics.')) return 'topics';
  if (inner.startsWith('run.') || inner.startsWith('env.') || inner.startsWith('table:envList.'))
    return 'run';
  return 'workbook';
}

const envName = (names: PlaceholderNames, slug: string) => {
  const label = names.env.get(slug);
  return label ? `Environment “${label}”` : 'Environment value';
};

/** Plain-language meaning of a placeholder, or null when it is not a known one. */
export function describePlaceholder(placeholder: string, names: PlaceholderNames): string | null {
  const inner = innerOf(placeholder);
  if (WORKBOOK[inner]) return WORKBOOK[inner];
  let m = /^run\.(\w+)$/.exec(inner);
  if (m) return RUN[m[1]!] ?? null;
  m = /^env\.(\w+)$/.exec(inner);
  if (m) return envName(names, m[1]!);
  if (inner === 'table:envList.label') return 'Environment label — the row repeats per entry';
  if (inner === 'table:envList.value') return 'Environment value — the row repeats per entry';
  m = /^table:runs\.(\w+)$/.exec(inner);
  if (m) {
    const f = m[1]!;
    if (f.startsWith('env_')) return envName(names, f.slice(4));
    if (f.startsWith('g_')) return 'Result of one summary group (OK / NG …) in this run';
    return RUN[f] ?? null;
  }
  m = /^table:requirements\.(\w+)$/.exec(inner);
  if (m) return REQUIREMENT[m[1]!] ?? null;
  m = /^table:dimensions\.(\w+)$/.exec(inner);
  if (m) return DIMENSION[m[1]!] ?? null;
  m = /^table:sessions\.(\w+)$/.exec(inner);
  if (m) return SESSION[m[1]!] ?? null;
  m = /^table:topics\.(\w+)$/.exec(inner);
  if (m) return TOPIC[m[1]!] ?? null;
  m = /^table:cases\.(\w+)$/.exec(inner);
  if (m) {
    const f = m[1]!;
    if (f.startsWith('cf_')) {
      const label = names.fields.get(f.slice(3));
      return label ? `Custom field “${label}”` : 'Custom field';
    }
    return CASE[f] ?? null;
  }
  return null;
}

/** Edit distance (Levenshtein) of two strings. */
export function editDistance(a: string, b: string): number {
  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let diag = prev[0]!;
    prev[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const up = prev[j]!;
      prev[j] = Math.min(up + 1, prev[j - 1]! + 1, diag + (a[i - 1] === b[j - 1] ? 0 : 1));
      diag = up;
    }
  }
  return prev[b.length]!;
}

/** Closest known placeholder for a misspelt one (`plan.docno` → `plan.docNo`), if any is close. */
export function suggestPlaceholder(
  unknown: string,
  reference: TemplatePlaceholders | undefined,
): string | null {
  if (!reference) return null;
  const all = [
    ...reference.workbook,
    ...reference.runs,
    ...reference.run,
    ...reference.cases,
    ...reference.requirements,
    ...reference.dimensions,
    ...reference.sessions,
    ...reference.topics,
  ].map(innerOf);
  const target = unknown.toLowerCase();
  let best: { inner: string; d: number } | null = null;
  for (const inner of all) {
    const d = editDistance(target, inner.toLowerCase());
    if (!best || d < best.d) best = { inner, d };
  }
  return best && best.d <= Math.max(2, Math.floor(unknown.length / 6)) ? best.inner : null;
}
