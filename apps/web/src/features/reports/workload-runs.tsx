'use client';

/** What the workload table says about test runs: the runs a person holds, and the total row. */
import { formatMinutes, type OpenRunsDTO, type WorkloadRowDTO } from '@tmt/shared';
import { TableCell, TableFooter, TableRow } from '@/components/ui/table';
import { formatNumber } from '@/lib/format';
import { useT, type TFunction } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { workloadTotals } from './report-format';

type Runs = Pick<OpenRunsDTO, 'runs' | 'unfinishedRuns'>;

/** "5 (4 not finished)". */
export function runsText({ runs, unfinishedRuns }: Runs, t: TFunction): string {
  if (runs === 0) return '0';
  return unfinishedRuns === 0
    ? t('{runs} (all finished)', { runs: formatNumber(runs) })
    : t('{runs} ({unfinished} not finished)', {
        runs: formatNumber(runs),
        unfinished: formatNumber(unfinishedRuns),
      });
}

/** The runs of one person; a click picks the person, as a click on the name does. */
export function RunsButton({
  row,
  name,
  picked,
  onClick,
}: {
  row: WorkloadRowDTO;
  name: string;
  picked: boolean;
  onClick: () => void;
}) {
  const t = useT();
  const text = runsText(row, t);
  return (
    <button
      type="button"
      aria-pressed={picked}
      aria-label={t('{text}, test runs of {name}', { text, name })}
      title={t('Show only the topics of this person')}
      onClick={onClick}
      className="rounded whitespace-nowrap text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
    >
      {text}
    </button>
  );
}

/**
 * The last row. Every case belongs to one row, so cases are added up; a run can be held by two
 * people, so the runs come counted from the server (`null` = not known yet).
 */
export function WorkloadTotalRow({
  rows,
  openRuns,
}: {
  rows: readonly WorkloadRowDTO[];
  openRuns: Runs | null;
}) {
  const t = useT();
  const total = workloadTotals(rows);
  return (
    <TableFooter className="tabular-nums">
      <TableRow>
        <TableCell className="pl-5">{t('Total')}</TableCell>
        <TableCell
          className="whitespace-nowrap"
          title={t('Each run is counted once, also when two people share it')}
        >
          {openRuns ? runsText(openRuns, t) : '—'}
        </TableCell>
        <TableCell>{formatNumber(total.runCases)}</TableCell>
        <TableCell>{formatNumber(total.executed)}</TableCell>
        <TableCell className={cn(total.ng > 0 && 'text-destructive')}>
          {formatNumber(total.ng)}
        </TableCell>
        <TableCell>{formatNumber(total.untested)}</TableCell>
        <TableCell>{formatMinutes(total.remainingEstimateMinutes) || '—'}</TableCell>
        <TableCell className="pr-5">{formatNumber(total.executedLast7Days)}</TableCell>
      </TableRow>
    </TableFooter>
  );
}
