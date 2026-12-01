'use client';

import { formatPercent, passRateOf, type RunDTO } from '@tmt/shared';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { JudgementBadge } from '@/components/common/badges';
import { StackedProgress } from '@/components/common/stacked-progress';
import { TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { PlanStatusPill } from '@/features/plans/plan-status-pill';
import { formatDate } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { routes } from '@/lib/routes';
import { runDue } from './due';

/** Whether a column of the Test runs table is shown (`test` always is). */
export type ShowColumn = (columnId: string) => boolean;

export function RunsTableHead({ show }: { show: ShowColumn }) {
  const t = useT();
  return (
    <TableHeader>
      <TableRow>
        <TableHead className="pl-5">{t('Test ID')}</TableHead>
        {show('plan') && <TableHead>{t('Plan')}</TableHead>}
        {show('tester') && <TableHead>{t('Tester · date')}</TableHead>}
        {show('results') && <TableHead className="min-w-[190px]">{t('Results')}</TableHead>}
        {show('passRate') && <TableHead className="text-right">{t('Pass rate')}</TableHead>}
        {show('judgement') && <TableHead className="pr-5">{t('Judgement')}</TableHead>}
      </TableRow>
    </TableHeader>
  );
}

/** One run of the Test runs table: opens the run; the plan link opens the owning plan. */
export function RunRow({
  projectId,
  run,
  show,
  indent = false,
}: {
  projectId: number;
  run: RunDTO;
  show: ShowColumn;
  /** Sits under a group header (a deeper left margin). */
  indent?: boolean;
}) {
  const t = useT();
  const router = useRouter();
  const to = routes.run(projectId, run.id);
  const due = runDue(run);
  return (
    <TableRow className="cursor-pointer" onClick={() => router.push(to)}>
      <TableCell
        className={`max-w-[240px] py-3 align-top whitespace-normal ${indent ? 'pl-16' : 'pl-5'}`}
      >
        <Link
          href={to}
          onClick={(e) => e.stopPropagation()}
          className="font-mono text-sm font-semibold text-primary hover:underline"
        >
          {run.code}
        </Link>
        <p className="text-xs [overflow-wrap:anywhere] text-muted-foreground">
          {run.suite.name}
          {run.scenario && ` · ${run.scenario}`}
        </p>
        {run.build && (
          <p className="text-xs text-muted-foreground">
            {t('Build')}{' '}
            <span className="font-mono font-semibold text-foreground">{run.build.name}</span>
          </p>
        )}
      </TableCell>
      {show('plan') && (
        <TableCell className="max-w-[260px] py-3 align-top whitespace-normal">
          <Link
            href={routes.plan(projectId, run.planId)}
            onClick={(e) => e.stopPropagation()}
            className="text-sm font-semibold hover:underline"
          >
            {run.planDocNo}
          </Link>
          <p className="line-clamp-1 text-xs text-muted-foreground">{run.planTitle}</p>
          <div className="mt-1">
            <PlanStatusPill status={run.planStatus} />
          </div>
        </TableCell>
      )}
      {show('tester') && (
        <TableCell className="py-3 align-top whitespace-nowrap">
          <p className="text-sm">{run.tester?.displayName ?? '—'}</p>
          <p className="text-xs text-muted-foreground">
            {run.testedDate ? formatDate(run.testedDate) : t('No date')}
          </p>
          {due && (
            <p
              className={
                due.overdue
                  ? 'text-xs font-medium text-destructive'
                  : 'text-xs text-muted-foreground'
              }
            >
              {t('Due')} {formatDate(due.date)}
              {due.overdue && ` · ${t('overdue')}`}
            </p>
          )}
        </TableCell>
      )}
      {show('results') && (
        <TableCell className="min-w-[190px] py-3 align-top">
          <StackedProgress counts={run.counts} showSummary />
        </TableCell>
      )}
      {show('passRate') && (
        <TableCell className="py-3 text-right align-top text-sm font-semibold">
          {formatPercent(passRateOf(run.counts), 1)}
        </TableCell>
      )}
      {show('judgement') && (
        <TableCell className="py-3 pr-5 align-top">
          <JudgementBadge judgement={run.judgement} />
        </TableCell>
      )}
    </TableRow>
  );
}
