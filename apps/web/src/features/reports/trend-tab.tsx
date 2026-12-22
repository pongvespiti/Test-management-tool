'use client';

import { formatPercent, type ReportTrendDTO } from '@tmt/shared';
import { ChartLine } from 'lucide-react';
import { EmptyState } from '@/components/common/empty-state';
import { useT } from '@/lib/i18n';
import { useTrendReport, type ReportScope } from '@/services/reports';
import { formatNumber } from '@/lib/format';
import { formatDay, trendTotals } from './report-format';
import { ChartCard, ReportState, SeriesLegend, StatTile } from './report-ui';
import {
  BurndownChart,
  EXECUTED_LEGEND,
  ExecutedPerDayChart,
  PassRateChart,
  TrendTable,
} from './trend-charts';

/** Executed per day (stacked by result), remaining untested (burndown) and pass rate. */
export function TrendTab({
  projectId,
  scope,
  days,
}: {
  projectId: number;
  scope: ReportScope;
  days: number;
}) {
  const trend = useTrendReport(projectId, { ...scope, days });
  return (
    <ReportState query={trend} className="min-h-80">
      {trend.data && <TrendContent data={trend.data} days={days} />}
    </ReportState>
  );
}

function TrendContent({ data, days }: { data: ReportTrendDTO; days: number }) {
  const t = useT();
  const points = data.points;
  const { executed, last, period } = trendTotals(data);

  if (data.total === 0 && executed === 0)
    return (
      <EmptyState
        icon={<ChartLine className="size-6" strokeWidth={1.6} />}
        title={t('No run cases in this scope')}
        description={t(
          'Create runs in a test plan of this release (or choose another scope) to see the trend.',
        )}
      />
    );

  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-1 gap-4 min-[576px]:grid-cols-2 lg:grid-cols-4">
        <StatTile label={t('Run cases in scope')} value={formatNumber(data.total)}>
          <p className="text-sm text-muted-foreground">{t('Current runs of the plans in scope')}</p>
        </StatTile>
        <StatTile label={t('Executed in {days} days', { days })} value={formatNumber(executed)}>
          <p className="text-sm text-muted-foreground">
            {t('Results recorded {period}', { period })}
          </p>
        </StatTile>
        <StatTile label={t('Remaining untested')} value={formatNumber(last?.remaining ?? 0)}>
          <p className="text-sm text-muted-foreground">
            {t('At the end of')} {last ? formatDay(last.date) : t('today')}
          </p>
        </StatTile>
        <StatTile label={t('Pass rate')} value={formatPercent(last?.passRate ?? null, 1)}>
          <p className="text-sm text-muted-foreground">
            {t('Latest result per run case · N/A and N/T excluded')}
          </p>
        </StatTile>
      </div>

      <ChartCard
        title={t('Executed per day')}
        subtitle={t('Results recorded each day, by result · {period} ({timezone})', {
          period,
          timezone: data.timezone,
        })}
        legend={<SeriesLegend items={EXECUTED_LEGEND} />}
        chart={<ExecutedPerDayChart points={points} height={280} />}
        table={<TrendTable points={points} remaining={false} passRate={false} />}
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <ChartCard
          title={t('Remaining untested (burndown)')}
          subtitle={t('Run cases without a result at the end of each day')}
          chart={<BurndownChart points={points} height={240} />}
          table={<TrendTable points={points} statuses={false} passRate={false} />}
        />
        <ChartCard
          title={t('Pass rate')}
          subtitle={t('Latest result per run case at the end of each day')}
          chart={<PassRateChart points={points} height={240} />}
          table={<TrendTable points={points} statuses={false} remaining={false} />}
        />
      </div>
    </div>
  );
}
