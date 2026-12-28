'use client';

/** Workload per person (effective assignee) — table and stacked bar chart. */
import { formatMinutes, type OpenRunsDTO, type WorkloadRowDTO } from '@tmt/shared';
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from 'recharts';
import { ChartContainer, ChartTooltip, ChartTooltipContent } from '@/components/ui/chart';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { ArrowDown, ArrowUp, ArrowUpDown, ExternalLink } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { UserAvatar } from '@/features/collab/user-avatar';
import { formatNumber } from '@/lib/format';
import { useLocale, useT } from '@/lib/i18n';
import { routes } from '@/lib/routes';
import { useProject } from '@/providers/project-provider';
import { RESULT_TONES } from '@/lib/status';
import { cn } from '@/lib/utils';
import {
  chartConfig,
  GRID_COLOR,
  meterPercent,
  personName,
  sortWorkload,
  sortWorkloadBy,
  WORKLOAD_SERIES,
  type WorkloadSort,
  type WorkloadSortKey,
  workloadRows,
} from './report-format';
import { HEAD_ROW, TH, type LegendItem } from './report-ui';
import { RunsButton, runsText, WorkloadTotalRow } from './workload-runs';

export const WORKLOAD_LEGEND: LegendItem[] = WORKLOAD_SERIES.map((s) => ({
  label: s.label,
  color: s.color,
  bordered: s.key === 'untested',
}));

/** Less space between the columns, so that they fit a 1280 px screen beside the menu. */
const NARROW = '[&_:is(td,th):not(:first-child):not(:last-child)]:px-2';

/** Executed share of a person's run cases as a thin bar + number. */
function Meter({ value, total }: { value: number; total: number }) {
  return (
    <div className="flex items-center gap-2">
      <div
        aria-hidden
        className="h-1.5 w-[72px] shrink-0 overflow-hidden rounded-full"
        style={{ background: RESULT_TONES.untested.bar }}
      >
        <div className="h-full bg-primary" style={{ width: `${meterPercent(value, total)}%` }} />
      </div>
      <span className="text-sm tabular-nums">{formatNumber(value)}</span>
    </div>
  );
}

/** A column title that sorts the table: first click ascending, again descending. */
function SortHead({
  id,
  sort,
  onSort,
  children,
  align = 'left',
  className,
  title,
}: {
  id: WorkloadSortKey;
  sort: WorkloadSort | null;
  onSort: (key: WorkloadSortKey) => void;
  children: string;
  align?: 'left' | 'right';
  className?: string;
  title?: string;
}) {
  const t = useT();
  const { locale } = useLocale();
  const on = sort?.key === id;
  const Icon = !on ? ArrowUpDown : sort.direction === 'asc' ? ArrowUp : ArrowDown;
  return (
    <TableHead
      className={cn(TH, align === 'right' && 'text-right', className)}
      aria-sort={on ? (sort.direction === 'asc' ? 'ascending' : 'descending') : undefined}
      title={title}
    >
      <button
        type="button"
        onClick={() => onSort(id)}
        aria-label={t('Sort by {name}', {
          name: locale === 'th' ? children : children.toLowerCase(),
        })}
        className={cn(
          'inline-flex items-center gap-1 [text-transform:inherit] outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring',
          on && 'text-foreground',
        )}
      >
        {children}
        <Icon className="size-3" aria-hidden />
      </button>
    </TableHead>
  );
}

export function WorkloadTable({
  rows,
  compact = false,
  picked = null,
  onPick,
  releaseId = null,
  openRuns,
}: {
  rows: WorkloadRowDTO[];
  /** Dashboard version: person, untested, remaining estimate, last 7 days. */
  compact?: boolean;
  /**
   * Team page: a click on a person's name picks them (`onPick(id)`; again = `null`) and the
   * column titles sort the table.
   */
  picked?: number | null;
  onPick?: (userId: number | null) => void;
  /** Release of the table: the links to a person's work open the same one. */
  releaseId?: number | null;
  /** Adds the total row: every run of the open plans counted once (`null` = not known yet). */
  openRuns?: OpenRunsDTO | null;
}) {
  const t = useT();
  const { projectId, can } = useProject();
  const sortable = !compact && onPick !== undefined;
  const [sort, setSort] = useState<WorkloadSort | null>(null);
  const sorted = sort ? sortWorkloadBy(rows, sort) : sortWorkload(rows);
  const sortBy = (key: WorkloadSortKey) =>
    setSort((prev) =>
      prev?.key === key
        ? { key, direction: prev.direction === 'asc' ? 'desc' : 'asc' }
        : { key, direction: key === 'person' ? 'asc' : 'desc' },
    );
  // Team page (board "Team"): titles in sentence case and every column aligned to the left.
  const plain = sortable;
  const th = cn(
    TH,
    plain && '[&:not([scope=row])]:normal-case [&:not([scope=row])]:tracking-normal normal-case',
  );
  const right = cn(th, !plain && 'text-right');
  const align = plain ? 'left' : 'right';
  const num = plain ? '' : 'text-right';
  return (
    <Table className={compact ? 'min-w-[400px]' : cn('min-w-[820px]', plain && NARROW)}>
      <TableHeader>
        <TableRow className={HEAD_ROW}>
          {sortable ? (
            <SortHead id="person" sort={sort} onSort={sortBy} className={cn(th, 'pl-5')}>
              {t('Person')}
            </SortHead>
          ) : (
            <TableHead className={cn(th, 'pl-5')}>{t('Person')}</TableHead>
          )}
          {!compact &&
            (sortable ? (
              <SortHead
                className={th}
                id="runs"
                sort={sort}
                onSort={sortBy}
                align={align}
                title={t(
                  'Runs of open plans that the person tests or has a case in. A shared run counts for each person.',
                )}
              >
                {t('Test runs')}
              </SortHead>
            ) : (
              <TableHead className={right}>{t('Test runs')}</TableHead>
            ))}
          {!compact &&
            (sortable ? (
              <SortHead className={th} id="runCases" sort={sort} onSort={sortBy} align={align}>
                {t('Run cases')}
              </SortHead>
            ) : (
              <TableHead className={right}>{t('Run cases')}</TableHead>
            ))}
          {!compact && <TableHead className={th}>{t('Executed')}</TableHead>}
          {!compact &&
            (sortable ? (
              <SortHead className={th} id="ng" sort={sort} onSort={sortBy} align={align}>
                {t('NG')}
              </SortHead>
            ) : (
              <TableHead className={right}>{t('NG')}</TableHead>
            ))}
          {sortable ? (
            <SortHead className={th} id="untested" sort={sort} onSort={sortBy} align={align}>
              {t('Untested')}
            </SortHead>
          ) : (
            <TableHead className={right}>{t('Untested')}</TableHead>
          )}
          {sortable ? (
            <SortHead
              className={th}
              id="remaining"
              sort={sort}
              onSort={sortBy}
              align={align}
              title={t('Sum of the estimates of the untested cases')}
            >
              {t('Est. remaining')}
            </SortHead>
          ) : (
            <TableHead className={right} title={t('Sum of the estimates of the untested cases')}>
              {compact ? t('Est. left') : t('Est. remaining')}
            </TableHead>
          )}
          <TableHead className={cn(right, 'pr-5')} title={t('Results recorded in the last 7 days')}>
            {compact ? t('7 days') : t('Last 7 days')}
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody className="tabular-nums">
        {sorted.map((r) => (
          <TableRow
            className="group/row"
            key={r.user?.id ?? 'unassigned'}
            data-state={onPick && r.user && picked === r.user.id ? 'selected' : undefined}
          >
            <TableCell className="pl-5 whitespace-nowrap">
              {r.user && onPick ? (
                <div className="flex items-center gap-1.5">
                  <UserAvatar user={r.user} size={24} />
                  <button
                    type="button"
                    aria-pressed={picked === r.user.id}
                    onClick={() => onPick(picked === r.user!.id ? null : r.user!.id)}
                    title={t('Show only the topics of this person')}
                    className={cn(
                      'rounded px-1 text-sm font-medium outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring',
                      picked === r.user.id ? 'bg-accent text-accent-foreground' : 'text-primary',
                    )}
                  >
                    {personName(r.user)}
                  </button>
                  {can('viewTeam') && (
                    <Link
                      href={routes.myWork(projectId, { user: r.user.id, release: releaseId })}
                      aria-label={t('Open the work of {name}', { name: personName(r.user) })}
                      title={t("Open this person's waiting cases and day / week summary")}
                      className="rounded p-1 text-muted-foreground opacity-0 group-hover/row:opacity-100 hover:text-foreground focus-visible:opacity-100"
                    >
                      <ExternalLink className="size-3.5" aria-hidden />
                    </Link>
                  )}
                </div>
              ) : r.user && can('viewTeam') ? (
                <Link
                  href={routes.myWork(projectId, { user: r.user.id, release: releaseId })}
                  className="text-sm font-medium text-primary hover:underline"
                  title={t("Open this person's waiting cases and day / week summary")}
                >
                  {personName(r.user)}
                </Link>
              ) : (
                <p className={cn('text-sm', !r.user && 'text-muted-foreground')}>
                  {r.user ? personName(r.user) : t('Unassigned')}
                </p>
              )}
              {compact && (
                <p className="text-xs text-muted-foreground">
                  {formatNumber(r.executed)} {t('of')} {formatNumber(r.runCases)} {t('executed')}
                </p>
              )}
            </TableCell>
            {!compact && (
              <TableCell className={cn(num, 'whitespace-nowrap')}>
                {r.user && onPick ? (
                  <RunsButton
                    row={r}
                    name={personName(r.user)}
                    picked={picked === r.user.id}
                    onClick={() => onPick(picked === r.user!.id ? null : r.user!.id)}
                  />
                ) : (
                  runsText(r, t)
                )}
              </TableCell>
            )}
            {!compact && <TableCell className={num}>{formatNumber(r.runCases)}</TableCell>}
            {!compact && (
              <TableCell>
                <Meter value={r.executed} total={r.runCases} />
              </TableCell>
            )}
            {!compact && (
              <TableCell
                className={cn(
                  num,
                  r.ng ? 'font-semibold text-destructive' : 'text-muted-foreground',
                )}
              >
                {formatNumber(r.ng)}
              </TableCell>
            )}
            <TableCell className={cn(num, 'font-semibold')}>{formatNumber(r.untested)}</TableCell>
            <TableCell className={num}>
              {formatMinutes(r.remainingEstimateMinutes) || '—'}
            </TableCell>
            <TableCell className={cn(num, 'pr-5')}>{formatNumber(r.executedLast7Days)}</TableCell>
          </TableRow>
        ))}
      </TableBody>
      {!compact && openRuns !== undefined && <WorkloadTotalRow rows={rows} openRuns={openRuns} />}
    </Table>
  );
}

/** One horizontal stacked bar per person: executed, NG, untested. */
export function WorkloadChart({ rows }: { rows: WorkloadRowDTO[] }) {
  const t = useT();
  const data = workloadRows(rows);
  return (
    <ChartContainer
      config={chartConfig(WORKLOAD_SERIES, t)}
      height={Math.max(140, 48 + data.length * 40)}
    >
      <BarChart data={data} layout="vertical" margin={{ top: 4, right: 12, bottom: 0, left: 0 }}>
        <CartesianGrid horizontal={false} stroke={GRID_COLOR} />
        <XAxis type="number" allowDecimals={false} tickLine={false} axisLine={false} />
        <YAxis type="category" dataKey="person" width={140} tickLine={false} axisLine={false} />
        <ChartTooltip isAnimationActive={false} content={<ChartTooltipContent hideZero />} />
        {WORKLOAD_SERIES.map((s) => (
          <Bar
            key={s.key}
            dataKey={s.key}
            name={s.key}
            stackId="workload"
            fill={s.color}
            stroke="#FFFFFF"
            strokeWidth={1}
            maxBarSize={20}
            isAnimationActive={false}
          />
        ))}
      </BarChart>
    </ChartContainer>
  );
}
