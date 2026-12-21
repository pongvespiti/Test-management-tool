'use client';

import {
  SUMMARY_MAX_DIMS,
  formatPercent,
  matrixCell,
  passRateOf,
  totalOf,
  type SummaryCellDTO,
  type SummaryDTO,
} from '@tmt/shared';
import { ArrowLeftRight, Download, Grid3x3 } from 'lucide-react';
import Link from 'next/link';
import { Fragment, useMemo } from 'react';
import { MatrixCellBadge } from '@/components/common/badges';
import { ComboboxSelect } from '@/components/common/combobox-select';
import { EmptyState } from '@/components/common/empty-state';
import { FieldCaption, SegmentedControl } from '@/components/common/list-controls';
import { MultiSelect } from '@/components/common/multi-select';
import { StackedProgress, countsSummary } from '@/components/common/stacked-progress';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useUrlSearchParams } from '@/hooks/use-url-search-params';
import { translateNow, useT } from '@/lib/i18n';
import { useSummaryReport, type SummaryView } from '@/services/reports';
import { formatNumber } from '@/lib/format';
import { routes } from '@/lib/routes';
import { saveTextFile } from '@/lib/save-file';
import { cn } from '@/lib/utils';
import { SavedViewsBar } from './saved-views-bar';
import {
  cellLookup,
  cleanFilters,
  dimensionLabel,
  dimensionsLabel,
  filterCount,
  rateText,
  readDisplay,
  readView,
  summaryCsv,
  tupleKey,
  valueLabel,
  writeView,
  type CellDisplay,
} from './summary-format';
import { HEAD_ROW, ReportState, SectionCard, StatTile, TH } from './report-ui';
import { ClearButton } from '@/components/common/clear-button';

/** Most run links shown in one cell before "+n more". */
const RUNS_SHOWN = 3;

const DISPLAY_OPTIONS = [
  { value: 'rate', label: 'Pass rate' },
  { value: 'result', label: 'Result' },
] as const;

/**
 * Result counts of the runs, grouped by any dimensions — environment lists (unit, mobile, OS
 * version, firmware …), topic, sub-topic, Test ID, function, release, build — nested on both
 * sides of the table, and narrowed by filters on the same dimensions. The choice lives in the
 * URL; saved views keep it under a name. `defaultView` is used while the URL chooses nothing.
 */
export function SummaryTab({
  projectId,
  releaseId,
  planId,
  defaultView,
}: {
  projectId: number;
  releaseId: number | null;
  planId: number | null;
  defaultView?: SummaryView & { display?: CellDisplay };
}) {
  const t = useT();
  const [params, setParams] = useUrlSearchParams();
  const chosen = useMemo(() => readView(params), [params]);
  const untouched =
    chosen.rows.length === 0 &&
    chosen.cols.length === 0 &&
    params.getAll('f').length === 0 &&
    !params.has('show') &&
    !params.has('dims');
  const view = untouched && defaultView ? defaultView : chosen;
  const display: CellDisplay =
    untouched && defaultView?.display ? defaultView.display : readDisplay(params);
  const query = useSummaryReport(projectId, { releaseId, planId }, view);
  const data = query.data;
  // `dims` marks that the user chose (even "nothing"), so the default view stops applying.
  const setView = (next: SummaryView) =>
    setParams((prev) => {
      const out = writeView(prev, next);
      out.set('dims', '1');
      if (!out.has('show') && display !== 'rate') out.set('show', display);
      return out;
    });
  const setDisplay = (next: CellDisplay) =>
    setParams((prev) => {
      const out = writeView(prev, view);
      out.set('dims', '1');
      if (next === 'result') out.set('show', 'result');
      else out.set('show', 'rate');
      return out;
    });
  const filters = filterCount(view);

  return (
    <div className="flex flex-col gap-6">
      <SectionCard
        title={t('Choose what to see')}
        subtitle={t(
          'Nest any dimensions on the rows and the columns, and keep only the values you care about.',
        )}
        actions={<SavedViewsBar projectId={projectId} view={view} onApply={setView} />}
      >
        <ViewControls data={data} view={view} onChange={setView} />
      </SectionCard>

      <ReportState query={query} className="min-h-60">
        {!data || data.scopeRuns === 0 ? (
          <EmptyState
            icon={<Grid3x3 className="size-6" strokeWidth={1.6} />}
            title={t('No runs in this scope')}
            description={t(
              'Runs appear here once a plan has runs with their environment filled in.',
            )}
          />
        ) : (
          <SummaryResult
            data={data}
            projectId={projectId}
            filters={filters}
            display={display}
            onDisplay={setDisplay}
            onClear={() => setView({ ...view, filters: {} })}
          />
        )}
      </ReportState>
    </div>
  );
}

/** Ordered list of dimensions of one side: chips (outer first) and a picker to add one more. */
function DimensionList({
  label,
  keys,
  options,
  onChange,
  empty,
  data,
}: {
  label: string;
  keys: string[];
  options: { value: string; label: string }[];
  onChange: (keys: string[]) => void;
  empty: string;
  data: SummaryDTO | undefined;
}) {
  const t = useT();
  const free = options.filter((o) => !keys.includes(o.value));
  return (
    <div className="flex flex-col gap-2">
      <FieldCaption>{label}</FieldCaption>
      <div className="flex flex-wrap items-center gap-1.5">
        {keys.length === 0 && <span className="text-sm text-muted-foreground">{empty}</span>}
        {keys.map((k, i) => (
          <Fragment key={k}>
            {i > 0 && (
              <span aria-hidden className="text-muted-foreground">
                ×
              </span>
            )}
            <span className="inline-flex items-center gap-1 rounded-full border bg-muted/50 py-0.5 pr-1 pl-2.5 text-sm">
              {dimensionLabel(data, k)}
              <ClearButton
                label={t('Remove {dimension} from {list}', {
                  dimension: dimensionLabel(data, k),
                  list: label.toLowerCase(),
                })}
                className="rounded-full"
                onClick={() => onChange(keys.filter((x) => x !== k))}
              />
            </span>
          </Fragment>
        ))}
        {keys.length < SUMMARY_MAX_DIMS && free.length > 0 && (
          <ComboboxSelect
            aria-label={t('Add to {list}', { list: label.toLowerCase() })}
            options={free}
            value={null}
            onChange={(v) => v && onChange([...keys, v])}
            placeholder={keys.length === 0 ? t('Add a dimension') : t('Add')}
            searchable={free.length > 8}
            className="h-8 w-auto min-w-[150px]"
          />
        )}
      </div>
    </div>
  );
}

function ViewControls({
  data,
  view,
  onChange,
}: {
  data: SummaryDTO | undefined;
  view: SummaryView;
  onChange: (view: SummaryView) => void;
}) {
  const t = useT();
  const dims = data?.dimensions ?? [];
  const dimOptions = dims.map((d) => ({ value: d.key, label: t(d.label) }));
  // A dimension chosen earlier (URL, saved view) that the scope no longer carries stays selectable.
  for (const key of [...view.rows, ...view.cols]) {
    if (!dimOptions.some((o) => o.value === key)) {
      dimOptions.push({ value: key, label: dimensionLabel(data, key) });
    }
  }
  const filterable = dims.filter(
    (d) => d.options.length > 1 || (view.filters[d.key]?.length ?? 0) > 0,
  );
  const setFilter = (key: string, values: string[]) =>
    onChange({ ...view, filters: cleanFilters({ ...view.filters, [key]: values }) });

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[1fr_auto_1fr]">
        <DimensionList
          label={t('Rows')}
          keys={view.rows}
          options={dimOptions.filter((o) => !view.cols.includes(o.value))}
          onChange={(rows) => onChange({ ...view, rows })}
          empty={t('One row')}
          data={data}
        />
        <Button
          variant="ghost"
          size="sm"
          className="self-center"
          aria-label={t('Swap rows and columns')}
          disabled={view.rows.length === 0 && view.cols.length === 0}
          onClick={() => onChange({ ...view, rows: view.cols, cols: view.rows })}
        >
          <ArrowLeftRight />
        </Button>
        <DimensionList
          label={t('Columns')}
          keys={view.cols}
          options={dimOptions.filter((o) => !view.rows.includes(o.value))}
          onChange={(cols) => onChange({ ...view, cols })}
          empty={t('Result counts')}
          data={data}
        />
      </div>
      {filterable.length > 0 && (
        <div>
          <FieldCaption>{t('Only runs where')}</FieldCaption>
          <div className="grid grid-cols-1 gap-3 min-[576px]:grid-cols-2 lg:grid-cols-4">
            {filterable.map((d) => (
              <div key={d.key} className="flex flex-col gap-1">
                <span className="text-sm font-medium">{t(d.label)}</span>
                <MultiSelect
                  aria-label={t('Filter {label}', { label: t(d.label) })}
                  options={d.options.map((o) => ({
                    value: o.value,
                    label: valueLabel(o.value),
                    hint: formatNumber(o.runs),
                  }))}
                  value={view.filters[d.key] ?? []}
                  onChange={(values) => setFilter(d.key, values)}
                  placeholder={t('Any')}
                  searchable={d.options.length > 8}
                />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function SummaryResult({
  data,
  projectId,
  filters,
  display,
  onDisplay,
  onClear,
}: {
  data: SummaryDTO;
  projectId: number;
  filters: number;
  display: CellDisplay;
  onDisplay: (display: CellDisplay) => void;
  onClear: () => void;
}) {
  const t = useT();
  const { totals } = data;
  const rate = passRateOf(totals.counts);
  if (totals.runs === 0) {
    return (
      <EmptyState
        icon={<Grid3x3 className="size-6" strokeWidth={1.6} />}
        title={t('No run matches these filters')}
        description={`${formatNumber(data.scopeRuns)} runs are in the scope; none has all the values you chose.`}
        action={
          filters > 0 ? (
            <Button variant="outline" onClick={onClear}>
              {t('Clear filters')}
            </Button>
          ) : undefined
        }
      />
    );
  }
  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-1 gap-4 min-[576px]:grid-cols-3">
        <StatTile label={t('Runs')} value={formatNumber(totals.runs)}>
          <p className="text-sm text-muted-foreground">
            {totals.runs === data.scopeRuns
              ? t('All runs in the scope')
              : `of ${formatNumber(data.scopeRuns)} in the scope`}
          </p>
        </StatTile>
        <StatTile label={t('Pass rate')} value={rate === null ? '—' : formatPercent(rate)}>
          <p className="text-sm text-muted-foreground">
            {t('OK and OK w/ cond. over OK, NG and Blocked')}
          </p>
        </StatTile>
        <StatTile label={t('Run cases')} value={formatNumber(totalOf(totals.counts))}>
          <p className="text-sm text-muted-foreground">{countsSummary(totals.counts)}</p>
        </StatTile>
      </div>
      <SectionCard
        title={tableTitle(data)}
        flush
        actions={
          <>
            {filters > 0 && (
              <Button variant="ghost" size="sm" onClick={onClear}>
                {t('Clear filters')}
              </Button>
            )}
            <SegmentedControl
              aria-label={t('Show in the cells')}
              value={display}
              onChange={onDisplay}
              options={DISPLAY_OPTIONS}
            />
            <Button
              variant="outline"
              size="sm"
              onClick={() => saveTextFile('summary.csv', summaryCsv(data))}
            >
              <Download className="size-4" /> {t('Export CSV')}
            </Button>
          </>
        }
      >
        {data.cols.length > 0 ? (
          <Matrix data={data} projectId={projectId} display={display} />
        ) : (
          <GroupTable data={data} projectId={projectId} display={display} />
        )}
      </SectionCard>
    </div>
  );
}

function tableTitle(data: SummaryDTO): string {
  const rows = data.rows.length ? dimensionsLabel(data, data.rows) : null;
  const cols = data.cols.length ? dimensionsLabel(data, data.cols) : null;
  if (rows && cols) return `${rows} × ${cols}`;
  if (rows) return translateNow('Results by {dimension}', { dimension: rows });
  if (cols) return translateNow('Results by {dimension}', { dimension: cols });
  return translateNow('Results of all runs');
}

function RunLinks({ cell, projectId }: { cell: SummaryCellDTO; projectId: number }) {
  const shown = cell.runs.slice(0, RUNS_SHOWN);
  const more = cell.runs.length - shown.length;
  return (
    <span className="text-xs text-muted-foreground">
      {shown.map((r, i) => (
        <span key={r.id}>
          {i > 0 && ', '}
          <Link href={routes.run(projectId, r.id)} className="text-primary hover:underline">
            {r.code}
          </Link>
        </span>
      ))}
      {more > 0 && ` ${translateNow('+{count} more', { count: more })}`}
    </span>
  );
}

/** Row header cells: a value is shown only where it differs from the row above (outer first). */
function RowHeads({ data, rows, index }: { data: SummaryDTO; rows: string[][]; index: number }) {
  const t = useT();
  if (data.rows.length === 0) {
    return <TableCell className="pl-5 align-top font-medium">{t('All test runs')}</TableCell>;
  }
  const row = rows[index]!;
  const prev = index > 0 ? rows[index - 1]! : null;
  // First position where this row differs from the one above; outer values before it repeat.
  const firstDiff = prev === null ? 0 : row.findIndex((v, j) => prev[j] !== v);
  const from = firstDiff === -1 ? row.length : firstDiff;
  return (
    <>
      {row.map((v, j) => (
        <TableCell
          key={data.rows[j]}
          className={cn(
            'align-top whitespace-nowrap',
            j === 0 && 'pl-5',
            j >= from && 'font-medium',
          )}
        >
          {j >= from ? valueLabel(v) : ''}
        </TableCell>
      ))}
    </>
  );
}

function RowHeadNames({ data, rowSpan }: { data: SummaryDTO; rowSpan?: number }) {
  const t = useT();
  if (data.rows.length === 0) {
    return (
      <TableHead rowSpan={rowSpan} className={cn(TH, 'pl-5')}>
        {t('Runs')}
      </TableHead>
    );
  }
  return (
    <>
      {data.rows.map((k, j) => (
        <TableHead key={k} rowSpan={rowSpan} className={cn(TH, 'align-bottom', j === 0 && 'pl-5')}>
          {dimensionLabel(data, k)}
        </TableHead>
      ))}
    </>
  );
}

function ResultBadge({ cell }: { cell: SummaryCellDTO }) {
  return <MatrixCellBadge cell={matrixCell(cell.counts)} />;
}

/** One row per combination of row values with its pass rate and result bar. */
function GroupTable({
  data,
  projectId,
  display,
}: {
  data: SummaryDTO;
  projectId: number;
  display: CellDisplay;
}) {
  const t = useT();
  const right = cn(TH, 'text-right');
  const lookup = cellLookup(data);
  return (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow className={HEAD_ROW}>
            <RowHeadNames data={data} />
            <TableHead className={right}>{t('Runs')}</TableHead>
            <TableHead className={right}>{t('Pass rate')}</TableHead>
            {display === 'result' && <TableHead className={TH}>{t('Result')}</TableHead>}
            <TableHead className={cn(TH, 'w-[40%] pr-5')}>{t('Results')}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {data.rowValues.map((row, i) => {
            const cell = lookup.get(`${tupleKey(row)}\u0000`);
            if (!cell) return null;
            return (
              <TableRow key={tupleKey(row)}>
                <RowHeads data={data} rows={data.rowValues} index={i} />
                <TableCell className="text-right align-top">{cell.runs.length}</TableCell>
                <TableCell className="text-right align-top font-semibold">
                  {rateText(passRateOf(cell.counts))}
                </TableCell>
                {display === 'result' && (
                  <TableCell className="align-top">
                    <ResultBadge cell={cell} />
                  </TableCell>
                )}
                <TableCell className="pr-5 align-top">
                  <StackedProgress counts={cell.counts} showSummary />
                  <RunLinks cell={cell} projectId={projectId} />
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}

/** Column header rows: one per column dimension, equal neighbours merged under one heading. */
function headerSpans(
  cols: string[][],
  level: number,
): { label: string; span: number; key: string }[] {
  const out: { label: string; span: number; key: string }[] = [];
  cols.forEach((col, i) => {
    const prefix = tupleKey(col.slice(0, level + 1));
    const last = out.at(-1);
    if (last && last.key === prefix && i > 0) last.span += 1;
    else out.push({ label: valueLabel(col[level]!), span: 1, key: prefix });
  });
  return out;
}

/** Row combinations × column combinations; a cell shows the pass rate or the worst result. */
function Matrix({
  data,
  projectId,
  display,
}: {
  data: SummaryDTO;
  projectId: number;
  display: CellDisplay;
}) {
  const lookup = cellLookup(data);
  const levels = data.cols.length;
  return (
    <div className="overflow-x-auto">
      <Table className="min-w-max">
        <TableHeader>
          {data.cols.map((colKey, level) => (
            <TableRow key={colKey} className={HEAD_ROW}>
              {level === 0 && <RowHeadNames data={data} rowSpan={levels} />}
              {headerSpans(data.colValues, level).map((h) => (
                <TableHead
                  key={h.key}
                  colSpan={h.span}
                  className={cn(
                    TH,
                    'border-l text-center whitespace-normal',
                    level === levels - 1 && 'min-w-[84px]',
                  )}
                  title={dimensionLabel(data, colKey)}
                >
                  {h.label}
                </TableHead>
              ))}
            </TableRow>
          ))}
        </TableHeader>
        <TableBody>
          {data.rowValues.map((row, i) => (
            <TableRow key={tupleKey(row)}>
              <RowHeads data={data} rows={data.rowValues} index={i} />
              {data.colValues.map((col) => {
                const cell = lookup.get(`${tupleKey(row)}\u0000${tupleKey(col)}`);
                return (
                  <TableCell
                    key={tupleKey(col)}
                    className={cn(
                      'border-l align-top',
                      display === 'result' ? 'text-center' : 'min-w-[150px]',
                    )}
                  >
                    {!cell ? (
                      <span className="text-muted-foreground">—</span>
                    ) : display === 'result' ? (
                      <ResultBadge cell={cell} />
                    ) : (
                      <div className="flex flex-col gap-1">
                        <span className="text-base font-semibold">
                          {rateText(passRateOf(cell.counts))}
                        </span>
                        <StackedProgress counts={cell.counts} height={6} />
                        <span className="text-xs text-muted-foreground">
                          {countsSummary(cell.counts)}
                        </span>
                        <RunLinks cell={cell} projectId={projectId} />
                      </div>
                    )}
                  </TableCell>
                );
              })}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
