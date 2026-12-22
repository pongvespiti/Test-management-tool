'use client';

import { DEFECT_SEVERITIES, type ReleaseSummaryDTO } from '@tmt/shared';
import { Bar, BarChart, CartesianGrid, LabelList, XAxis, YAxis } from 'recharts';
import { ChartContainer, ChartTooltip, ChartTooltipContent } from '@/components/ui/chart';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useT } from '@/lib/i18n';
import { DEFECT_SEVERITY_LABELS } from '@/lib/labels';
import { DEFECT_FLOW_COLORS } from '@/lib/status';
import { cn } from '@/lib/utils';
import { chartConfig, formatDay, GRID_COLOR } from './report-format';
import { ChartCard, HEAD_ROW, SeriesLegend, TH } from './report-ui';
import { chartRows, severitySeries, topLabelKey } from './release-summary-format';

/** Widest bar in px; two bars stand side by side for each build. */
const BAR_SIZE = 32;
/** Width in px a build name needs; more builds than fit make the chart scroll sideways. */
const BUILD_WIDTH = 100;

/** Build name with its date under it. */
function BuildTick({
  x,
  y,
  payload,
  dates,
}: {
  x?: number;
  y?: number;
  payload?: { value: string; index: number };
  dates: (string | null)[];
}) {
  const date = payload ? dates[payload.index] : null;
  return (
    <g transform={`translate(${x ?? 0},${y ?? 0})`}>
      <text dy={12} textAnchor="middle" className="fill-foreground font-mono text-xs">
        {payload?.value}
      </text>
      {date && (
        <text dy={27} textAnchor="middle" className="fill-muted-foreground text-xs">
          {formatDay(date)}
        </text>
      )}
    </g>
  );
}

/** New defects of each build by severity (stacked), beside a bar of what was still open after it. */
export function ReleaseDefectsChart({ data }: { data: ReleaseSummaryDTO }) {
  const t = useT();
  const series = severitySeries();
  const stillOpen = {
    key: 'stillOpen',
    label: t('Still open after the build'),
    color: DEFECT_FLOW_COLORS.open,
  };
  const config = chartConfig([...series, stillOpen], t);
  const rows = chartRows(data);
  const dates = rows.map((r) => r.builtDate);
  return (
    <ChartCard
      title={t('Defects per build')}
      subtitle={t(
        'New defects of each build by severity; the blue bar is what was still open after it',
      )}
      legend={<SeriesLegend items={[...series, stillOpen]} />}
      chart={
        rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t('This release has no builds yet.')}</p>
        ) : (
          <div className="overflow-x-auto">
            <div style={{ minWidth: rows.length * BUILD_WIDTH }}>
              <ChartContainer config={config} height={320}>
                <BarChart
                  data={rows}
                  margin={{ top: 24, right: 16, bottom: 16, left: 0 }}
                  barGap={4}
                >
                  <CartesianGrid vertical={false} stroke={GRID_COLOR} />
                  <XAxis
                    dataKey="name"
                    interval={0}
                    tickLine={false}
                    axisLine={false}
                    height={40}
                    tick={<BuildTick dates={dates} />}
                  />
                  <YAxis allowDecimals={false} width={32} tickLine={false} axisLine={false} />
                  <ChartTooltip
                    isAnimationActive={false}
                    content={<ChartTooltipContent hideZero />}
                  />
                  {series.map((s) => (
                    <Bar
                      key={s.key}
                      dataKey={s.key}
                      name={s.key}
                      stackId="severity"
                      fill={s.color}
                      stroke="var(--card)"
                      strokeWidth={1}
                      maxBarSize={BAR_SIZE}
                      isAnimationActive={false}
                    >
                      <LabelList
                        dataKey={topLabelKey(s.key)}
                        position="top"
                        className="fill-foreground text-sm font-semibold"
                      />
                    </Bar>
                  ))}
                  <Bar
                    dataKey="stillOpen"
                    name="stillOpen"
                    fill={DEFECT_FLOW_COLORS.open}
                    stroke="var(--card)"
                    strokeWidth={1}
                    maxBarSize={BAR_SIZE}
                    isAnimationActive={false}
                  >
                    <LabelList
                      dataKey="stillOpen"
                      position="top"
                      className="fill-foreground text-sm font-semibold"
                    />
                  </Bar>
                </BarChart>
              </ChartContainer>
            </div>
          </div>
        )
      }
      table={<DefectsPerBuildTable data={data} />}
    />
  );
}

/** Table twin of the chart. */
function DefectsPerBuildTable({ data }: { data: ReleaseSummaryDTO }) {
  const t = useT();
  return (
    <Table className="min-w-[420px]">
      <TableHeader>
        <TableRow className={HEAD_ROW}>
          <TableHead className={TH}>{t('Build')}</TableHead>
          {DEFECT_SEVERITIES.map((s) => (
            <TableHead key={s} className={cn(TH, 'text-right')}>
              {DEFECT_SEVERITY_LABELS[s]}
            </TableHead>
          ))}
          <TableHead className={cn(TH, 'text-right')}>{t('Still open')}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody className="tabular-nums">
        {data.perBuild.map((b) => (
          <TableRow key={b.id}>
            <TableCell className="font-mono text-xs">{b.name}</TableCell>
            {DEFECT_SEVERITIES.map((s) => (
              <TableCell key={s} className="text-right">
                {b.bySeverity[s]}
              </TableCell>
            ))}
            <TableCell className="text-right">{b.stillOpen}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
