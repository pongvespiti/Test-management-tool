'use client';

import type { ReleaseSummaryDTO } from '@tmt/shared';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { pluralize } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { ChartCard, HEAD_ROW, SeriesLegend, TH } from './report-ui';
import { DEFECT_FLOW_COLORS } from '@/lib/status';
import { SegmentBar } from '@/components/common/segment-bar';

type Source = ReleaseSummaryDTO['bySource'][number];

/** One row: closed in green, still open in blue, on a track scaled to the largest group. */
function SourceBar({ s, max }: { s: Source; max: number }) {
  const total = s.closed + s.open;
  return (
    <li className="grid grid-cols-[minmax(120px,55%)_minmax(40px,1fr)_auto] items-center gap-3">
      <span className="text-sm leading-snug">
        {s.suite} › {s.section}
      </span>
      <SegmentBar
        segments={[
          { key: 'closed', value: s.closed, color: DEFECT_FLOW_COLORS.closed },
          { key: 'open', value: s.open, color: DEFECT_FLOW_COLORS.open },
        ]}
        rest={max - total}
      />
      <span className="min-w-6 text-right text-sm font-semibold tabular-nums">{total}</span>
    </li>
  );
}

/** Where the defects come from: suite › section of the linked case, closed vs still open. */
export function ReleaseSourceCard({ data }: { data: ReleaseSummaryDTO }) {
  const t = useT();
  const rows = data.bySource;
  const max = Math.max(1, ...rows.map((s) => s.closed + s.open));
  const notLinked = data.defects.notLinked > 0 && (
    <p className="mt-4 text-sm text-muted-foreground">
      {t('{defects} not linked to a case', {
        defects: pluralize(data.defects.notLinked, 'defect'),
      })}
    </p>
  );
  return (
    <ChartCard
      title={t('Where defects come from')}
      subtitle={t('By suite › section of the linked case, most first')}
      legend={
        <SeriesLegend
          items={[
            { label: t('Closed'), color: DEFECT_FLOW_COLORS.closed },
            { label: t('Still open'), color: DEFECT_FLOW_COLORS.open },
          ]}
        />
      }
      chart={
        <>
          {rows.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {t('No defect is linked to a test case yet.')}
            </p>
          ) : (
            <ul aria-label={t('Where defects come from')} className="m-0 grid list-none gap-3 p-0">
              {rows.map((s) => (
                <SourceBar key={`${s.suite}›${s.section}`} s={s} max={max} />
              ))}
            </ul>
          )}
          {notLinked}
        </>
      }
      table={
        <>
          <Table>
            <TableHeader>
              <TableRow className={HEAD_ROW}>
                <TableHead className={TH}>{t('Suite › section')}</TableHead>
                <TableHead className={cn(TH, 'text-right')}>{t('Closed')}</TableHead>
                <TableHead className={cn(TH, 'text-right')}>{t('Still open')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="tabular-nums">
              {rows.map((s) => (
                <TableRow key={`${s.suite}›${s.section}`}>
                  <TableCell className="whitespace-normal">
                    {s.suite} › {s.section}
                  </TableCell>
                  <TableCell className="text-right">{s.closed}</TableCell>
                  <TableCell className="text-right">{s.open}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {notLinked}
        </>
      }
    />
  );
}
