/**
 * Topic summary report: every test run of one topic in a plan, one row per run, one column per
 * function (summary group / section / case type), split into groups by suite and optionally by
 * an environment list. Mirrors the team's "Test Summary Report" sheet.
 */
import type { MatrixGroupBy, ResultStatus } from '../enums';
import type { StatusCounts } from '../dto';
import { emptyCounts } from './metrics';
import { groupKeyOf, matrixCell, type MatrixCell } from './matrix';

export type TopicJudgement = 'pass' | 'not_pass' | 'in_progress' | 'not_started';

export const TOPIC_JUDGEMENT_LABELS: Record<TopicJudgement, string> = {
  pass: 'PASS',
  not_pass: 'NOT PASS',
  in_progress: 'IN PROGRESS',
  not_started: 'NOT STARTED',
};

/** Counts over the function cells of a group (one cell = one function of one run). */
export interface TopicTotals {
  configs: number;
  checkpoints: number;
  pass: number;
  ng: number;
  na: number;
  nt: number;
  /** Blocked, in progress or untested cells. */
  open: number;
  /** pass / (pass + NG); null when neither. */
  passRate: number | null;
  judgement: TopicJudgement;
}

export interface TopicEnvEntry {
  label: string;
  value: string;
}

export interface TopicSummaryRow {
  run: { id: number; code: string; scenario: string | null };
  build: string | null;
  /** Values of the group's `envLabels`, in that order (null = not set on this run). */
  env: (string | null)[];
  cells: (MatrixCell | null)[];
  overall: MatrixCell | null;
}

export interface TopicSummaryGroup {
  /** A, B, C … in report order. */
  letter: string;
  title: string;
  suite: { id: number; name: string };
  /** Value of the group-by list (null = runs without a value, or no group-by list). */
  value: string | null;
  envLabels: string[];
  columns: string[];
  rows: TopicSummaryRow[];
  totals: TopicTotals;
}

export interface TopicSummaryPart {
  groups: TopicSummaryGroup[];
  totals: TopicTotals;
  /** Environment entries every run of the topic shares (e.g. adapter and firmware). */
  commonEnvironment: TopicEnvEntry[];
  builds: string[];
}

export interface TopicRunInput {
  id: number;
  code: string;
  scenario: string | null;
  sortOrder: number;
  environment: TopicEnvEntry[];
  build: string | null;
  suite: { id: number; name: string; topic: string | null; sortOrder: number };
}

export interface TopicRunCaseInput {
  runId: number;
  summaryGroup: string | null;
  sectionPath: string[];
  caseType: string;
  status: ResultStatus;
  sortOrder: number;
}

/** Topic of a suite: its topic text, else its name. */
export function topicOfSuite(suite: { name: string; topic: string | null }): string {
  return suite.topic?.trim() || suite.name;
}

/** Key that matches a topic across suites and plans (case and spacing do not matter). */
export function topicKeyOf(topic: string): string {
  return topic.trim().replace(/\s+/g, ' ').toLowerCase();
}

function letterOf(i: number): string {
  let n = i;
  let s = '';
  do {
    s = String.fromCharCode(65 + (n % 26)) + s;
    n = Math.floor(n / 26) - 1;
  } while (n >= 0);
  return s;
}

function judgementOf(t: Omit<TopicTotals, 'passRate' | 'judgement'>): TopicJudgement {
  if (t.ng > 0) return 'not_pass';
  if (t.checkpoints === 0 || t.pass + t.na + t.nt === 0) return 'not_started';
  if (t.open > 0) return 'in_progress';
  return 'pass';
}

/** Totals over a set of rows (cells counted as the team's sheet does: one per function and run). */
export function topicTotals(rows: readonly TopicSummaryRow[]): TopicTotals {
  const t = { configs: rows.length, checkpoints: 0, pass: 0, ng: 0, na: 0, nt: 0, open: 0 };
  for (const row of rows) {
    for (const cell of row.cells) {
      if (cell === null) continue;
      t.checkpoints += 1;
      if (cell === 'pass' || cell === 'pass_cond') t.pass += 1;
      else if (cell === 'ng') t.ng += 1;
      else if (cell === 'na') t.na += 1;
      else if (cell === 'nt') t.nt += 1;
      else t.open += 1;
    }
  }
  const denom = t.pass + t.ng;
  return { ...t, passRate: denom === 0 ? null : t.pass / denom, judgement: judgementOf(t) };
}

/** Sums group totals into the overall line. */
export function sumTopicTotals(parts: readonly TopicTotals[]): TopicTotals {
  const t = { configs: 0, checkpoints: 0, pass: 0, ng: 0, na: 0, nt: 0, open: 0 };
  for (const p of parts) {
    t.configs += p.configs;
    t.checkpoints += p.checkpoints;
    t.pass += p.pass;
    t.ng += p.ng;
    t.na += p.na;
    t.nt += p.nt;
    t.open += p.open;
  }
  const denom = t.pass + t.ng;
  return { ...t, passRate: denom === 0 ? null : t.pass / denom, judgement: judgementOf(t) };
}

function valueOf(run: TopicRunInput, label: string): string | null {
  const key = label.toLowerCase();
  return run.environment.find((e) => e.label.toLowerCase() === key)?.value || null;
}

/** Environment labels in first-seen order (case-insensitive), skipping the group-by list. */
function envLabelsOf(runs: readonly TopicRunInput[], skip: string | null): string[] {
  const seen = new Map<string, string>();
  for (const r of runs) {
    for (const e of r.environment) {
      const k = e.label.toLowerCase();
      if (k === skip?.toLowerCase() || !e.value) continue;
      if (!seen.has(k)) seen.set(k, e.label);
    }
  }
  return [...seen.values()];
}

function commonEnvOf(runs: readonly TopicRunInput[]): TopicEnvEntry[] {
  if (runs.length === 0) return [];
  return envLabelsOf(runs.slice(0, 1), null)
    .map((label) => ({ label, value: valueOf(runs[0]!, label) }))
    .filter(
      (e): e is TopicEnvEntry =>
        e.value !== null && runs.every((r) => valueOf(r, e.label) === e.value),
    );
}

/**
 * Builds the report part of one plan for one topic. `runs` may hold runs of other topics; only
 * those whose suite topic matches are used. Groups are ordered by suite order, then by the
 * first run of each group-by value; rows keep the plan's run order.
 */
export function buildTopicSummary(
  topic: string,
  runs: readonly TopicRunInput[],
  runCases: readonly TopicRunCaseInput[],
  columns: MatrixGroupBy,
  groupBy: string | null,
): TopicSummaryPart {
  const mine = runsInScope(runs, topic).toSorted(
    (a, b) =>
      a.suite.sortOrder - b.suite.sortOrder ||
      a.suite.id - b.suite.id ||
      a.sortOrder - b.sortOrder ||
      a.id - b.id,
  );
  const casesByRun = new Map<number, TopicRunCaseInput[]>();
  for (const rc of runCases) {
    const list = casesByRun.get(rc.runId) ?? [];
    list.push(rc);
    casesByRun.set(rc.runId, list);
  }

  // suite → group-by value → runs (insertion order = report order)
  const buckets = new Map<
    string,
    { suite: TopicRunInput['suite']; value: string | null; runs: TopicRunInput[] }
  >();
  for (const r of mine) {
    const value = groupBy ? valueOf(r, groupBy) : null;
    const k = `${r.suite.id}\u0000${value ?? ''}`;
    const b = buckets.get(k) ?? { suite: r.suite, value, runs: [] };
    b.runs.push(r);
    buckets.set(k, b);
  }
  const suiteCount = new Set(mine.map((r) => r.suite.id)).size;

  const groups: TopicSummaryGroup[] = [...buckets.values()].map((b, i) => {
    const cols: string[] = [];
    const seen = new Set<string>();
    const cells = new Map<string, StatusCounts>();
    for (const r of b.runs) {
      const list = (casesByRun.get(r.id) ?? []).toSorted((x, y) => x.sortOrder - y.sortOrder);
      for (const rc of list) {
        const col = groupKeyOf(columns, rc);
        if (!seen.has(col)) {
          seen.add(col);
          cols.push(col);
        }
        const ck = `${r.id}\u0000${col}`;
        const c = cells.get(ck) ?? emptyCounts();
        c[rc.status] += 1;
        cells.set(ck, c);
      }
    }
    const envLabels = envLabelsOf(b.runs, groupBy);
    const rows: TopicSummaryRow[] = b.runs.map((r) => {
      const all = emptyCounts();
      const rowCells = cols.map((col) => {
        const c = cells.get(`${r.id}\u0000${col}`);
        if (!c) return null;
        for (const s of Object.keys(c) as ResultStatus[]) all[s] += c[s];
        return matrixCell(c);
      });
      return {
        run: { id: r.id, code: r.code, scenario: r.scenario },
        build: r.build,
        env: envLabels.map((l) => valueOf(r, l)),
        cells: rowCells,
        overall: matrixCell(all),
      };
    });
    const parts = [suiteCount > 1 || !b.value ? b.suite.name : null, b.value].filter(Boolean);
    return {
      letter: letterOf(i),
      title: parts.join(' – ') || b.suite.name,
      suite: { id: b.suite.id, name: b.suite.name },
      value: b.value,
      envLabels,
      columns: cols,
      rows,
      totals: topicTotals(rows),
    };
  });

  const builds = [...new Set(mine.map((r) => r.build).filter((b): b is string => !!b))];
  return {
    groups,
    totals: sumTopicTotals(groups.map((g) => g.totals)),
    commonEnvironment: commonEnvOf(mine),
    builds,
  };
}

/** A report scope of the plan: a topic (all its suites) or one suite (a sub-topic). */
export interface TopicScope {
  /** What to pass as `topic` (the topic text or the suite name). */
  value: string;
  /** `1`, `1.2` … as in the plan outline. */
  number: string;
  level: 1 | 2;
}

/**
 * Runs of a report scope: the runs of every suite whose topic matches, else the runs of the suite
 * with that name (topics win over suite names). Case and spacing do not matter.
 */
export function runsInScope<T extends Pick<TopicRunInput, 'suite'>>(
  runs: readonly T[],
  scope: string,
): T[] {
  const key = topicKeyOf(scope);
  const byTopic = runs.filter((r) => r.suite.topic && topicKeyOf(r.suite.topic) === key);
  if (byTopic.length > 0) return byTopic;
  return runs.filter((r) => topicKeyOf(r.suite.name) === key);
}

/**
 * Report scopes of a plan in outline order: each topic (numbered 1, 2 …) followed by its suites
 * (1.1, 1.2 …); a suite without a topic is a scope of its own at the first level.
 */
export function scopesOfRuns(runs: readonly Pick<TopicRunInput, 'suite'>[]): TopicScope[] {
  const suites = new Map<number, TopicRunInput['suite']>();
  for (const r of runs) suites.set(r.suite.id, r.suite);
  const ordered = [...suites.values()].sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id);
  const heads: { key: string; topic: string | null; suites: TopicRunInput['suite'][] }[] = [];
  for (const s of ordered) {
    const topic = s.topic?.trim() || null;
    const key = topic === null ? `#${s.id}` : topicKeyOf(topic);
    const head = heads.find((h) => h.key === key);
    if (head) head.suites.push(s);
    else heads.push({ key, topic, suites: [s] });
  }
  const out: TopicScope[] = [];
  heads.forEach((h, i) => {
    const n = String(i + 1);
    if (h.topic === null) {
      out.push({ value: h.suites[0]!.name, number: n, level: 1 });
      return;
    }
    out.push({ value: h.topic, number: n, level: 1 });
    h.suites.forEach((s, j) => {
      // A suite named like its topic is the same scope.
      if (topicKeyOf(s.name) !== h.key)
        out.push({ value: s.name, number: `${n}.${j + 1}`, level: 2 });
    });
  });
  return out;
}
