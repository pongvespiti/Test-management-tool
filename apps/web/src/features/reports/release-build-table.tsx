'use client';

import { DEFECT_SEVERITIES, formatPercent, type ReleaseSummaryDTO } from '@tmt/shared';
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { pluralize } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { DEFECT_SEVERITY_LABELS } from '@/lib/labels';
import { cn } from '@/lib/utils';
import { formatDay } from './report-format';
import { HEAD_ROW, SectionCard, TH } from './report-ui';

const NUM = 'text-right tabular-nums';
const TH_NUM = cn(TH, 'text-right uppercase');

/** A count, muted when zero. */
function Count({ n, strong = false }: { n: number; strong?: boolean }) {
  return (
    <span
      className={cn(n === 0 && !strong && 'text-muted-foreground/50', strong && 'font-semibold')}
    >
      {n}
    </span>
  );
}

/** Per build: new by severity, closed, still open, cumulative closure rate and pass rate. */
export function ReleaseBuildTable({ data }: { data: ReleaseSummaryDTO }) {
  const t = useT();
  const { totals, defects } = data;
  return (
    <SectionCard title={t('Per build')} flush>
      <Table className="min-w-[960px]">
        <TableHeader>
          <TableRow className={HEAD_ROW}>
            <TableHead className={cn(TH, 'pl-5 uppercase')}>{t('Build')}</TableHead>
            <TableHead className={cn(TH, 'uppercase')}>{t('Tested from')}</TableHead>
            {DEFECT_SEVERITIES.map((s) => (
              <TableHead key={s} className={TH_NUM}>
                {DEFECT_SEVERITY_LABELS[s]}
              </TableHead>
            ))}
            <TableHead className={TH_NUM}>{t('New')}</TableHead>
            <TableHead className={TH_NUM}>{t('Closed')}</TableHead>
            <TableHead className={TH_NUM}>{t('Still open')}</TableHead>
            <TableHead className={TH_NUM}>{t('Closure rate')}</TableHead>
            <TableHead className={cn(TH_NUM, 'pr-5')}>{t('Pass rate')}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {data.perBuild.map((b) => (
            <TableRow key={b.id}>
              <TableCell className="pl-5 font-mono text-xs">{b.name}</TableCell>
              <TableCell>{b.builtDate ? formatDay(b.builtDate) : '—'}</TableCell>
              {DEFECT_SEVERITIES.map((s) => (
                <TableCell key={s} className={NUM}>
                  <Count n={b.bySeverity[s]} />
                </TableCell>
              ))}
              <TableCell className={NUM}>
                <Count n={b.found} strong />
              </TableCell>
              <TableCell className={NUM}>{b.closed}</TableCell>
              <TableCell className={cn(NUM, 'font-semibold text-primary')}>{b.stillOpen}</TableCell>
              <TableCell className={NUM}>{formatPercent(b.closureRate)}</TableCell>
              <TableCell className={cn(NUM, 'pr-5')}>{formatPercent(b.passRate)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
        {data.perBuild.length > 0 && (
          <TableFooter className="bg-muted/40">
            <TableRow className="font-semibold hover:bg-transparent">
              <TableCell className="pl-5">{t('Total')}</TableCell>
              <TableCell />
              {DEFECT_SEVERITIES.map((s) => (
                <TableCell key={s} className={NUM}>
                  {totals.bySeverity[s]}
                </TableCell>
              ))}
              <TableCell className={NUM}>{totals.found}</TableCell>
              <TableCell className={NUM}>{totals.closed}</TableCell>
              <TableCell
                className={cn(NUM, totals.stillOpen === 0 ? 'text-[#2b8a3e]' : 'text-primary')}
              >
                {totals.stillOpen}
              </TableCell>
              <TableCell className={NUM}>{formatPercent(totals.closureRate)}</TableCell>
              <TableCell className="pr-5" />
            </TableRow>
          </TableFooter>
        )}
      </Table>
      {defects.noBuild > 0 && (
        <p className="px-5 py-3 text-sm text-muted-foreground">
          {t('Not in the rows (not found in a build of this release): {defects}', {
            defects: pluralize(defects.noBuild, 'defect'),
          })}
        </p>
      )}
    </SectionCard>
  );
}
