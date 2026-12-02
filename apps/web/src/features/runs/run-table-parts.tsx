'use client';

import { formatPercent, passRateOf, type RunDTO } from '@tmt/shared';
import { MoreHorizontal } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { UserAvatar } from '@/features/collab/user-avatar';
import { JudgementBadge } from '@/components/common/badges';
import { StackedProgress } from '@/components/common/stacked-progress';
import { IconButton } from '@/components/common/icon-button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { PlanStatusPill } from '@/features/plans/plan-status-pill';
import { copyText } from '@/lib/clipboard';
import { formatDate } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { notifySuccess } from '@/lib/notify';
import { routes } from '@/lib/routes';
import { runDue } from './due';
import { runPath } from './run-group-layout';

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
        {show('judgement') && <TableHead>{t('Judgement')}</TableHead>}
        <TableHead className="w-12 pr-3">
          <span className="sr-only">{t('Actions')}</span>
        </TableHead>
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
  grouped = false,
  compact = false,
}: {
  projectId: number;
  run: RunDTO;
  show: ShowColumn;
  /** Sits under a group header (a deeper left margin). */
  indent?: boolean;
  /** The group headers already say "Topic › Sub topic", so the row does not repeat it. */
  grouped?: boolean;
  /** Compact rows: one line each (no scenario, plan title, due date or result summary). */
  compact?: boolean;
}) {
  const t = useT();
  const router = useRouter();
  const to = routes.run(projectId, run.id);
  const pad = compact ? 'py-1.5' : 'py-3';
  const due = runDue(run);
  return (
    <TableRow className="cursor-pointer" onClick={() => router.push(to)}>
      <TableCell
        className={`max-w-[240px] ${pad} align-top whitespace-normal ${indent ? 'pl-16' : 'pl-5'}`}
      >
        <Link
          href={to}
          onClick={(e) => e.stopPropagation()}
          className="font-mono text-sm font-semibold text-primary hover:underline"
        >
          {run.code}
        </Link>
        {!grouped && (
          <p className="text-xs [overflow-wrap:anywhere] text-muted-foreground">{runPath(run)}</p>
        )}
        {!compact &&
          run.scenario &&
          run.scenario.toLowerCase() !== run.suite.name.toLowerCase() && (
            <p className="text-xs [overflow-wrap:anywhere] text-muted-foreground">{run.scenario}</p>
          )}
        {run.build && !compact && (
          <p className="text-xs text-muted-foreground">
            {t('Build')}{' '}
            <span className="font-mono font-semibold text-foreground">{run.build.name}</span>
          </p>
        )}
      </TableCell>
      {show('plan') && (
        <TableCell className={`max-w-[260px] ${pad} align-top whitespace-normal`}>
          <Link
            href={routes.plan(projectId, run.planId)}
            onClick={(e) => e.stopPropagation()}
            className="text-sm font-semibold hover:underline"
          >
            {run.planDocNo}
          </Link>
          {!compact && (
            <>
              <p className="line-clamp-1 text-xs text-muted-foreground">{run.planTitle}</p>
              <div className="mt-1">
                <PlanStatusPill status={run.planStatus} />
              </div>
            </>
          )}
        </TableCell>
      )}
      {show('tester') && (
        <TableCell className={`${pad} align-top whitespace-nowrap`}>
          <div className="flex items-center gap-1.5 text-sm">
            {run.tester && <UserAvatar user={run.tester} size={24} />}
            {run.tester?.displayName ?? '—'}
            {compact && (
              <span className="text-xs text-muted-foreground">
                · {run.testedDate ? formatDate(run.testedDate) : t('No date')}
              </span>
            )}
          </div>
          {!compact && (
            <p className="text-xs text-muted-foreground">
              {run.testedDate ? formatDate(run.testedDate) : t('No date')}
            </p>
          )}
          {due && !compact && (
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
        <TableCell className={`min-w-[190px] ${pad} align-top`}>
          <StackedProgress counts={run.counts} showSummary={!compact} />
        </TableCell>
      )}
      {show('passRate') && (
        <TableCell className={`${pad} text-right align-top text-sm font-semibold`}>
          {formatPercent(passRateOf(run.counts), 1)}
        </TableCell>
      )}
      {show('judgement') && (
        <TableCell className={`${pad} align-top`}>
          <JudgementBadge judgement={run.judgement} />
        </TableCell>
      )}
      <TableCell
        className={`${compact ? 'py-0' : 'py-2.5'} pr-3 text-right align-top`}
        onClick={(e) => e.stopPropagation()}
      >
        <RunRowMenu projectId={projectId} run={run} />
      </TableCell>
    </TableRow>
  );
}

/** The "⋯" menu of a run row: open the run, open its plan, copy the link to the run. */
function RunRowMenu({ projectId, run }: { projectId: number; run: RunDTO }) {
  const t = useT();
  const router = useRouter();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <IconButton label={t('Actions for {name}', { name: run.code })}>
          <MoreHorizontal />
        </IconButton>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onSelect={() => router.push(routes.run(projectId, run.id))}>
          {t('Open run')}
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => router.push(routes.plan(projectId, run.planId))}>
          {t('Open plan')}
        </DropdownMenuItem>
        <DropdownMenuItem
          onSelect={async () => {
            const link = `${window.location.origin}${routes.run(projectId, run.id)}`;
            if (await copyText(link)) notifySuccess('Link copied.');
          }}
        >
          {t('Copy link')}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
