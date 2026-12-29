'use client';

/** Workload per person (effective assignee): the dashboard's table and a stacked bar chart. */
import { formatMinutes, type WorkloadRowDTO } from '@tmt/shared';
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
import Link from 'next/link';
import { formatNumber } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { routes } from '@/lib/routes';
import { useProject } from '@/providers/project-provider';
import { cn } from '@/lib/utils';
import {
  chartConfig,
  GRID_COLOR,
  personName,
  sortWorkload,
  WORKLOAD_SERIES,
  workloadRows,
} from './report-format';
import { HEAD_ROW, TH, type LegendItem } from './report-ui';

export const WORKLOAD_LEGEND: LegendItem[] = WORKLOAD_SERIES.map((s) => ({
  label: s.label,
  color: s.color,
  bordered: s.key === 'untested',
}));

/** Person, what is untested, the time left and the results of the last 7 days. */
export function WorkloadTable({
  rows,
  releaseId = null,
}: {
  rows: WorkloadRowDTO[];
  /** Release of the table: the links to a person's work open the same one. */
  releaseId?: number | null;
}) {
  const t = useT();
  const { projectId, can } = useProject();
  const right = cn(TH, 'normal-case text-right');
  return (
    <Table className="min-w-[400px]">
      <TableHeader>
        <TableRow className={HEAD_ROW}>
          <TableHead className={cn(TH, 'normal-case pl-5')}>{t('Person')}</TableHead>
          <TableHead className={right}>{t('Untested')}</TableHead>
          <TableHead className={right} title={t('Sum of the estimates of the untested cases')}>
            {t('Est. left')}
          </TableHead>
          <TableHead className={cn(right, 'pr-5')} title={t('Results recorded in the last 7 days')}>
            {t('7 days')}
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody className="tabular-nums">
        {sortWorkload(rows).map((r) => (
          <TableRow key={r.user?.id ?? 'unassigned'}>
            <TableCell className="pl-5 whitespace-nowrap">
              {r.user && can('viewTeam') ? (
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
              <p className="text-xs text-muted-foreground">
                {formatNumber(r.executed)} {t('of')} {formatNumber(r.runCases)} {t('executed')}
              </p>
            </TableCell>
            <TableCell className="text-right font-semibold">{formatNumber(r.untested)}</TableCell>
            <TableCell className="text-right">
              {formatMinutes(r.remainingEstimateMinutes) || '—'}
            </TableCell>
            <TableCell className="pr-5 text-right">{formatNumber(r.executedLast7Days)}</TableCell>
          </TableRow>
        ))}
      </TableBody>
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
