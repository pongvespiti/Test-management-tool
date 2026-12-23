'use client';

import { formatPercent, passRateOf, type RunDTO } from '@tmt/shared';
import { MoreHorizontal } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { UserAvatar } from '@/features/collab/user-avatar';
import { JudgementBadge } from '@/components/common/badges';
import type { PinnedCells } from '@/components/common/pinned-cells';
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
import { cn } from '@/lib/utils';
import { runDue } from './due';
import { runPath } from './run-group-layout';

/** Whether a column of the Test runs table is shown (`test` always is). */
export type ShowColumn = (columnId: string) => boolean;

/** Tighter side padding than other tables, so every column fits a 1280 px wide screen. */
export const RUN_CELL = 'px-3';

/** Lets a long judgement pill take two lines, so that the table fits a 1280 px wide screen. */
const WRAPPING_PILL =
  '[&>span]:h-auto [&>span]:min-h-[22px] [&>span]:py-1 [&>span]:leading-tight [&>span]:whitespace-normal';

export function RunsTableHead({ show, pins }: { show: ShowColumn; pins: PinnedCells }) {
  const t = useT();
  return (
    <TableHeader>
      <TableRow className="bg-muted hover:bg-muted">
        <TableHead {...pins.cell('test', cn(RUN_CELL, 'min-w-[170px] pl-5'))}>
          {t('Test ID')}
        </TableHead>
        {show('plan') && (
          <TableHead {...pins.cell('plan', cn(RUN_CELL, 'min-w-[170px]'))}>{t('Plan')}</TableHead>
        )}
        {show('tester') && (
          <TableHead {...pins.cell('tester', cn(RUN_CELL, 'min-w-[145px]'))}>
            {t('Tester · date')}
          </TableHead>
        )}
        {show('results') && (
          <TableHead {...pins.cell('results', cn(RUN_CELL, 'min-w-[140px]'))}>
            {t('Results')}
          </TableHead>
        )}
        {show('passRate') && (
          <TableHead {...pins.cell('passRate', cn(RUN_CELL, 'text-right'))}>
            {t('Pass rate')}
          </TableHead>
        )}
        {show('judgement') && (
          <TableHead {...pins.cell('judgement', cn(RUN_CELL, 'min-w-[104px]'))}>
            {t('Judgement')}
          </TableHead>
        )}
        <TableHead {...pins.cell('actions', cn(RUN_CELL, 'w-12'))}>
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
  pins,
  indent = false,
  grouped = false,
  compact = false,
}: {
  projectId: number;
  run: RunDTO;
  show: ShowColumn;
  pins: PinnedCells;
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
  const cell = cn(RUN_CELL, compact ? 'py-1.5' : 'py-3', 'align-top');
  const due = runDue(run);
  return (
    <TableRow className="cursor-pointer bg-card" onClick={() => router.push(to)}>
      <TableCell
        {...pins.cell(
          'test',
          cn(cell, 'max-w-[240px] whitespace-normal', indent ? 'pl-16' : 'pl-5'),
        )}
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
        <TableCell {...pins.cell('plan', cn(cell, 'max-w-[260px] whitespace-normal'))}>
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
        <TableCell {...pins.cell('tester', cn(cell, 'whitespace-nowrap'))}>
          <div className="flex items-center gap-1.5 text-sm">
            {run.tester && <UserAvatar user={run.tester} size={24} />}
            {/* Two lines for a long name, except in one-line rows. */}
            <span className={compact ? undefined : 'whitespace-normal'}>
              {run.tester?.displayName ?? '—'}
            </span>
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
                  ? 'text-xs font-medium whitespace-normal text-destructive'
                  : 'text-xs whitespace-normal text-muted-foreground'
              }
            >
              {t('Due')} {formatDate(due.date)}
              {due.overdue && ` · ${t('overdue')}`}
            </p>
          )}
        </TableCell>
      )}
      {show('results') && (
        <TableCell {...pins.cell('results', cn(cell, 'min-w-[140px]'))}>
          <StackedProgress counts={run.counts} showSummary={!compact} />
        </TableCell>
      )}
      {show('passRate') && (
        <TableCell {...pins.cell('passRate', cn(cell, 'text-right text-sm font-semibold'))}>
          {formatPercent(passRateOf(run.counts), 1)}
        </TableCell>
      )}
      {show('judgement') && (
        <TableCell {...pins.cell('judgement', cn(cell, WRAPPING_PILL))}>
          <JudgementBadge judgement={run.judgement} />
        </TableCell>
      )}
      <TableCell
        {...pins.cell('actions', cn(cell, 'text-right', compact ? 'py-0' : 'py-2.5'))}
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
