'use client';

import { DEFECT_SEVERITIES, type ReleaseSummaryDTO } from '@tmt/shared';
import { Bar, CartesianGrid, ComposedChart, LabelList, Line, XAxis, YAxis } from 'recharts';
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
import { cn } from '@/lib/utils';
import { chartConfig, formatDay, GRID_COLOR } from './report-format';
import { ChartCard, HEAD_ROW, SeriesLegend, TH } from './report-ui';
import { chartRows, severitySeries, STILL_OPEN_COLOR } from './release-summary-format';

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

/** New defects of each build by severity (stacked) and the line of what was still open after it. */
export function ReleaseDefectsChart({ data }: { data: ReleaseSummaryDTO }) {
  const t = useT();
  const series = severitySeries();
  const stillOpen = {
    key: 'stillOpen',
    label: t('Still open after the build'),
    color: STILL_OPEN_COLOR,
  };
  const config = chartConfig([...series, stillOpen]);
  const rows = chartRows(data);
  const dates = rows.map((r) => r.builtDate);
  const last = series.at(-1)!.key;
  return (
    <ChartCard
      title={t('Defects per build')}
      subtitle={t(
        'New defects of each build by severity; the line is what was still open after it',
      )}
      legend={<SeriesLegend items={[...series, { ...stillOpen, line: true }]} />}
      chart={
        rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t('This release has no builds yet.')}</p>
        ) : (
          <ChartContainer config={config} height={320}>
            <ComposedChart data={rows} margin={{ top: 24, right: 16, bottom: 16, left: 0 }}>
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
              <ChartTooltip isAnimationActive={false} content={<ChartTooltipContent />} />
              {series.map((s) => (
                <Bar
                  key={s.key}
                  dataKey={s.key}
                  name={s.key}
                  stackId="severity"
                  fill={s.color}
                  maxBarSize={72}
                  isAnimationActive={false}
                >
                  {s.key === last && (
                    <LabelList
                      dataKey="found"
                      position="top"
                      className="fill-foreground text-sm font-semibold"
                    />
                  )}
                </Bar>
              ))}
              <Line
                dataKey="stillOpen"
                name="stillOpen"
                stroke={STILL_OPEN_COLOR}
                strokeWidth={2}
                dot={{ r: 5, fill: 'var(--card)', strokeWidth: 2 }}
                isAnimationActive={false}
              >
                <LabelList
                  dataKey="stillOpen"
                  position="right"
                  offset={10}
                  className="fill-primary text-xs font-semibold"
                />
              </Line>
            </ComposedChart>
          </ChartContainer>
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
