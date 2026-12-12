import {
  SUMMARY_BUILD,
  SUMMARY_FUNCTION,
  SUMMARY_RELEASE,
  SUMMARY_RUN,
  SUMMARY_SUITE,
  SUMMARY_TOPIC,
  addCounts,
  emptyCounts,
  envKey,
  type EnvEntryDTO,
  type StatusCounts,
  type SummaryCellDTO,
  type SummaryDTO,
  type SummaryDimensionDTO,
  type SummaryFilters,
} from '@tmt/shared';

/** Result counts of one function of a run (summary group of its cases, else their top section). */
export interface SummaryFunction {
  name: string;
  counts: StatusCounts;
}

/** One run with its result counts, as the summary sees it. */
export interface SummaryRun {
  id: number;
  planId: number;
  code: string;
  environment: readonly EnvEntryDTO[];
  topic: string | null;
  /** Suite (sub-topic) name. */
  suite: string;
  release: string | null;
  build: string | null;
  counts: StatusCounts;
  /** Counts per function, in case order; optional (then the function dimension is not offered). */
  functions?: readonly SummaryFunction[];
}

export interface SummaryOptions {
  rows: readonly string[];
  cols: readonly string[];
  filters: SummaryFilters;
  /** Labels of the project's environment lists, in list order (decides the order of dimensions). */
  labelOrder: readonly string[];
}

const BUILTINS: readonly { key: string; label: string }[] = [
  { key: SUMMARY_TOPIC, label: 'Topic' },
  { key: SUMMARY_SUITE, label: 'Sub-topic (suite)' },
  { key: SUMMARY_RUN, label: 'Test ID' },
  { key: SUMMARY_FUNCTION, label: 'Function' },
  { key: SUMMARY_RELEASE, label: 'Release' },
  { key: SUMMARY_BUILD, label: 'Build' },
];

/** Built-ins listed in the order the runs come in (not sorted by value). */
const IN_RUN_ORDER = new Set([SUMMARY_RUN, SUMMARY_FUNCTION]);

/** The value a run has on one dimension; '' when the run does not say. */
export function valueOfRun(run: SummaryRun, key: string): string {
  if (key === SUMMARY_TOPIC) return run.topic?.trim() || run.suite.trim();
  if (key === SUMMARY_SUITE) return run.suite.trim();
  if (key === SUMMARY_RUN) return run.code;
  if (key === SUMMARY_RELEASE) return run.release?.trim() ?? '';
  if (key === SUMMARY_BUILD) return run.build?.trim() ?? '';
  if (key === SUMMARY_FUNCTION) return '';
  const k = envKey(key);
  const entry = run.environment.find((e) => envKey(e.label) === k);
  return entry?.value.trim() ?? '';
}

/** Natural order (2 < 10, 15 < 15.1), the empty value last. */
export function compareValues(a: string, b: string): number {
  if (a === b) return 0;
  if (a === '') return 1;
  if (b === '') return -1;
  return a.localeCompare(b, 'en', { numeric: true, sensitivity: 'base' });
}

/** A run, or one function of a run when the function dimension is in use. */
interface Item {
  run: SummaryRun;
  fn: string;
  counts: StatusCounts;
}

function valueOf(item: Item, key: string): string {
  return key === SUMMARY_FUNCTION ? item.fn : valueOfRun(item.run, key);
}

function matches(item: Item, filters: SummaryFilters, skip?: string): boolean {
  for (const [key, values] of Object.entries(filters)) {
    if (key === skip || values.length === 0) continue;
    const v = envKey(valueOf(item, key));
    if (!values.some((x) => envKey(x) === v)) return false;
  }
  return true;
}

/** Labels offered as dimensions: the lists' labels, then any other label used by a run. */
function environmentLabels(runs: readonly SummaryRun[], order: readonly string[]): string[] {
  const seen = new Map<string, string>();
  for (const label of order) if (!seen.has(envKey(label))) seen.set(envKey(label), label);
  const extra: string[] = [];
  for (const r of runs) {
    for (const e of r.environment) {
      const k = envKey(e.label);
      if (k && !seen.has(k)) {
        seen.set(k, e.label.trim());
        extra.push(k);
      }
    }
  }
  const listed = order.map((l) => seen.get(envKey(l))!).filter((l, i, a) => a.indexOf(l) === i);
  return [...listed, ...extra.toSorted().map((k) => seen.get(k)!)];
}

function itemsOf(runs: readonly SummaryRun[], byFunction: boolean): Item[] {
  return runs.flatMap((run) =>
    byFunction && run.functions && run.functions.length > 0
      ? run.functions.map((f) => ({ run, fn: f.name, counts: f.counts }))
      : [{ run, fn: '', counts: run.counts }],
  );
}

/** Compares value tuples position by position (run and function keep their first-seen order). */
function tupleComparer(keys: readonly string[], rank: Map<string, Map<string, number>>) {
  return (a: readonly string[], b: readonly string[]): number => {
    for (let i = 0; i < keys.length; i++) {
      const order = rank.get(keys[i]!);
      const d = order
        ? (order.get(a[i]!) ?? 0) - (order.get(b[i]!) ?? 0)
        : compareValues(a[i]!, b[i]!);
      if (d !== 0) return d;
    }
    return 0;
  };
}

const tupleId = (t: readonly string[]) => t.join('\u0001');

/**
 * Filters the runs, offers the dimensions with the values seen (counted with the filters of the
 * other dimensions applied, so choosing Android narrows the OS versions) and sums the result
 * counts per combination of row values × combination of column values. Several dimensions per
 * side nest outer first (Unit × Mobile × OS ver). A dimension no run carries is not offered.
 */
export function summaryOf(runs: readonly SummaryRun[], opts: SummaryOptions): SummaryDTO {
  const filters = opts.filters;
  const hasFunctions = runs.some((r) => (r.functions?.length ?? 0) > 0);
  const byFunction =
    hasFunctions &&
    (opts.rows.includes(SUMMARY_FUNCTION) ||
      opts.cols.includes(SUMMARY_FUNCTION) ||
      (filters[SUMMARY_FUNCTION]?.length ?? 0) > 0);
  const allFunctions = itemsOf(runs, hasFunctions);
  const items = itemsOf(runs, byFunction);

  const dims: { key: string; label: string; builtin: boolean }[] = [
    ...environmentLabels(runs, opts.labelOrder).map((label) => ({
      key: label,
      label,
      builtin: false,
    })),
    ...BUILTINS.map((b) => ({ ...b, builtin: true })),
  ];
  const dimensions: SummaryDimensionDTO[] = dims
    .map((d) => {
      // Options count runs; the function dimension looks at every function of the runs.
      const source = d.key === SUMMARY_FUNCTION ? allFunctions : items;
      const counts = new Map<string, Set<number>>();
      for (const it of source) {
        if (!matches(it, filters, d.key)) continue;
        const v = valueOf(it, d.key);
        const set = counts.get(v) ?? new Set<number>();
        set.add(it.run.id);
        counts.set(v, set);
      }
      for (const [key, values] of Object.entries(filters)) {
        if (envKey(key) !== envKey(d.key)) continue;
        for (const v of values)
          if (![...counts.keys()].some((c) => envKey(c) === envKey(v))) counts.set(v, new Set());
      }
      const options = [...counts.entries()]
        .map(([value, set]) => ({ value, runs: set.size }))
        .toSorted((a, b) => compareValues(a.value, b.value));
      return { ...d, options };
    })
    // A dimension no run carries is of no use as a filter or grouping.
    .filter((d) =>
      (d.key === SUMMARY_FUNCTION ? allFunctions : items).some((it) => valueOf(it, d.key) !== ''),
    );

  const kept = items.filter((it) => matches(it, filters));
  // First-seen order of runs and functions (runs come in plan order, functions in case order).
  const rank = new Map<string, Map<string, number>>();
  for (const key of [...opts.rows, ...opts.cols]) {
    if (!IN_RUN_ORDER.has(key) || rank.has(key)) continue;
    const order = new Map<string, number>();
    for (const it of kept) {
      const v = valueOf(it, key);
      if (!order.has(v)) order.set(v, order.size);
    }
    rank.set(key, order);
  }

  const cells = new Map<string, SummaryCellDTO>();
  const rowSet = new Map<string, string[]>();
  const colSet = new Map<string, string[]>();
  const runIds = new Set<number>();
  let total = emptyCounts();
  for (const it of kept) {
    const row = opts.rows.map((k) => valueOf(it, k));
    const col = opts.cols.map((k) => valueOf(it, k));
    rowSet.set(tupleId(row), row);
    colSet.set(tupleId(col), col);
    const id = `${tupleId(row)}\u0000${tupleId(col)}`;
    let cell = cells.get(id);
    if (!cell) {
      cell = { row, col, counts: emptyCounts(), runs: [] };
      cells.set(id, cell);
    }
    cell.counts = addCounts(cell.counts, it.counts);
    if (!cell.runs.some((r) => r.id === it.run.id)) {
      cell.runs.push({ id: it.run.id, planId: it.run.planId, code: it.run.code });
    }
    runIds.add(it.run.id);
    total = addCounts(total, it.counts);
  }
  return {
    dimensions,
    rows: [...opts.rows],
    cols: [...opts.cols],
    rowValues: [...rowSet.values()].toSorted(tupleComparer(opts.rows, rank)),
    colValues: [...colSet.values()].toSorted(tupleComparer(opts.cols, rank)),
    cells: [...cells.values()],
    totals: { counts: total, runs: runIds.size },
    scopeRuns: runs.length,
  };
}
