import {
  COMPARE_CHANGES,
  RESULT_STATUSES,
  type BuildMatrixBuildDTO,
  type BuildMatrixRowDTO,
  type CompareChange,
  type CompareRowDTO,
  type ResultStatus,
} from '@tmt/shared';

/** The latest result of one library case on one side, with how the case is shown. */
export interface SideResult {
  testCaseId: number;
  displayId: string;
  title: string;
  suite: string;
  status: ResultStatus;
}

const GOOD: ReadonlySet<ResultStatus> = new Set(['ok', 'ok_cond']);
const BAD: ReadonlySet<ResultStatus> = new Set(['ng', 'blocked']);

/**
 * What happened to a case from the base to the target: OK → NG/Blocked is a regression, the other
 * way round is fixed; a case that is not run (untested, N/T, N/A) on the target of a case that had a
 * verdict is "not run"; a verdict on the target of a case that had none is "newly run".
 */
export function classify(base: ResultStatus | null, target: ResultStatus | null): CompareChange {
  if (base === null) return 'only_target';
  if (target === null) return 'only_base';
  const baseGood = GOOD.has(base);
  const baseBad = BAD.has(base);
  const targetGood = GOOD.has(target);
  const targetBad = BAD.has(target);
  if (baseGood && targetBad) return 'regression';
  if (baseBad && targetGood) return 'fixed';
  if (baseBad && targetBad) return 'still_failing';
  if ((baseGood || baseBad) && !targetGood && !targetBad) return 'not_run';
  if (!baseGood && !baseBad && (targetGood || targetBad)) return 'newly_run';
  return 'unchanged';
}

/** Rows of cases on either side, regressions first and unchanged cases last. */
export function compareResults(
  base: readonly SideResult[],
  target: readonly SideResult[],
): { rows: CompareRowDTO[]; summary: Record<CompareChange, number> } {
  const baseBy = new Map(base.map((r) => [r.testCaseId, r]));
  const targetBy = new Map(target.map((r) => [r.testCaseId, r]));
  const ids = new Set([...baseBy.keys(), ...targetBy.keys()]);
  const summary = Object.fromEntries(COMPARE_CHANGES.map((c) => [c, 0])) as Record<
    CompareChange,
    number
  >;
  const rows: CompareRowDTO[] = [];
  for (const id of ids) {
    const b = baseBy.get(id);
    const t = targetBy.get(id);
    const shown = (t ?? b)!;
    const change = classify(b?.status ?? null, t?.status ?? null);
    summary[change] += 1;
    rows.push({
      testCaseId: id,
      displayId: shown.displayId,
      title: shown.title,
      suite: shown.suite,
      base: b?.status ?? null,
      target: t?.status ?? null,
      change,
    });
  }
  const rank = (c: CompareChange) => COMPARE_CHANGES.indexOf(c);
  rows.sort(
    (a, b) =>
      rank(a.change) - rank(b.change) ||
      a.suite.localeCompare(b.suite, 'en', { numeric: true }) ||
      a.displayId.localeCompare(b.displayId, 'en', { numeric: true }),
  );
  return { rows, summary };
}

/** A build column of the matrix before its results are counted. */
export interface MatrixBuild {
  id: number;
  name: string;
  release: string;
}

/** The latest result of one case on one build. */
export interface BuildResult extends SideResult {
  buildId: number;
}

/**
 * The latest result of every case on each build, side by side. `change` compares the first build with
 * the last one (see `classify`); the builds in between are only shown.
 */
export function buildMatrix(
  builds: readonly MatrixBuild[],
  results: readonly BuildResult[],
): {
  builds: BuildMatrixBuildDTO[];
  rows: BuildMatrixRowDTO[];
  summary: Record<CompareChange, number>;
} {
  const column = new Map(builds.map((b, i) => [b.id, i]));
  const cases = new Map<number, BuildMatrixRowDTO>();
  const counts = builds.map(
    () => Object.fromEntries(RESULT_STATUSES.map((s) => [s, 0])) as Record<ResultStatus, number>,
  );
  for (const r of results) {
    const col = column.get(r.buildId);
    if (col === undefined) continue;
    let row = cases.get(r.testCaseId);
    if (!row) {
      row = {
        testCaseId: r.testCaseId,
        displayId: r.displayId,
        title: r.title,
        suite: r.suite,
        results: builds.map(() => null),
        change: 'unchanged',
      };
      cases.set(r.testCaseId, row);
    }
    row.results[col] = r.status;
    counts[col]![r.status] += 1;
  }
  const summary = Object.fromEntries(COMPARE_CHANGES.map((c) => [c, 0])) as Record<
    CompareChange,
    number
  >;
  const rows = [...cases.values()];
  for (const row of rows) {
    row.change = classify(row.results[0] ?? null, row.results[builds.length - 1] ?? null);
    summary[row.change] += 1;
  }
  const rank = (c: CompareChange) => COMPARE_CHANGES.indexOf(c);
  rows.sort(
    (a, b) =>
      rank(a.change) - rank(b.change) ||
      a.suite.localeCompare(b.suite, 'en', { numeric: true }) ||
      a.displayId.localeCompare(b.displayId, 'en', { numeric: true }),
  );
  return {
    builds: builds.map((b, i) => {
      const c = counts[i]!;
      const good = c.ok + c.ok_cond;
      const judged = good + c.ng + c.blocked;
      return { ...b, counts: c, passRate: judged === 0 ? null : good / judged };
    }),
    rows,
    summary,
  };
}
