'use client';

import { runCanChangeHands, type ResultStatus, type TeamRunDTO } from '@tmt/shared';
import Link from 'next/link';
import { useState } from 'react';
import { CutText } from '@/components/common/cut-text';
import { ExpandToggle } from '@/components/common/expand-toggle';
import {
  countsSummary,
  StackedProgress,
  testedSummary,
} from '@/components/common/stacked-progress';
import { Button } from '@/components/ui/button';
import { UserAvatar } from '@/features/collab/user-avatar';
import { RunSections } from '@/features/topics/run-sections';
import { TopicStatePill } from '@/features/topics/topic-state';
import { formatNumber, formatShortDate } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { routes } from '@/lib/routes';
import { cn } from '@/lib/utils';
import { STATE_CELL, TEAM_GRID, TOUCH, TOUCH_SQUARE } from './team-grid';

/** Executed / total with its bar. */
export function Tested({ counts, total }: { counts: Record<ResultStatus, number>; total: number }) {
  return (
    <span className="flex min-w-0 items-center gap-2 text-[12px] tabular-nums">
      <span className="w-[64px] flex-none">
        <StackedProgress counts={counts} height={6} />
      </span>
      <span className="whitespace-nowrap">
        <b className="font-semibold">{formatNumber(total - counts.untested)}</b> /{' '}
        {formatNumber(total)}
      </span>
    </span>
  );
}

/** The results in words; NG stands out. */
function Results({ counts }: { counts: TeamRunDTO['counts'] }) {
  const rest = { ...counts, ng: 0, untested: 0 };
  const others = Object.values(rest).some((n) => n > 0);
  const text = counts.ng === 0 ? testedSummary(counts) : others ? countsSummary(rest) : '';
  const all = [counts.ng > 0 && `${counts.ng} NG`, text].filter(Boolean).join(' · ');
  return (
    <CutText text={all} className="text-[12px] text-muted-foreground">
      {counts.ng > 0 && <b className="font-semibold text-destructive">{counts.ng} NG</b>}
      {counts.ng > 0 && text && ' · '}
      {text}
    </CutText>
  );
}

/** Due date, with the days late in words. */
function Due({ run }: { run: TeamRunDTO }) {
  const t = useT();
  if (!run.dueDate) return <span className="text-muted-foreground">{t('No due date')}</span>;
  return (
    <span className={cn(run.overdue && 'text-destructive')}>
      <span className="whitespace-nowrap">
        <span className="@xl:hidden">{t('Due')} </span>
        {formatShortDate(run.dueDate)}
      </span>
      {run.overdue && (
        <strong className="block font-semibold">
          {t('{days} days late', { days: formatNumber(run.overdueDays) })}
        </strong>
      )}
    </span>
  );
}

/** "Assign" or "Change", or why there is neither. */
function HandOut({ run, onAssign }: { run: TeamRunDTO; onAssign: (run: TeamRunDTO) => void }) {
  const t = useT();
  // A finished run is not handed out again: its state says enough.
  if (run.state === 'done') return null;
  if (!runCanChangeHands(run)) {
    return <span className="text-[12px] text-muted-foreground">{t('Plan completed')}</span>;
  }
  return (
    <Button
      size="sm"
      variant="outline"
      className={cn('w-fit', TOUCH)}
      aria-label={t(run.tester ? 'Change {code}' : 'Assign {code}', { code: run.code })}
      onClick={() => onAssign(run)}
    >
      {run.tester ? t('Change|button') : t('Assign')}
    </Button>
  );
}

export function RunRow({
  projectId,
  run,
  onAssign,
}: {
  projectId: number;
  run: TeamRunDTO;
  /** Undefined = the person may not assign. */
  onAssign?: (run: TeamRunDTO) => void;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  return (
    <li className="border-t bg-card">
      <div className={TEAM_GRID}>
        <div className="flex w-full min-w-0 items-start gap-1 @xl:w-auto @xl:row-span-2 @3xl:row-span-1 @xl:pl-6">
          <ExpandToggle
            open={open}
            onClick={() => setOpen((v) => !v)}
            label={t(open ? 'Hide sections of {code}' : 'Show sections of {code}', {
              code: run.code,
            })}
            className={cn('mt-px size-5', TOUCH_SQUARE)}
          />
          <div className="min-w-0 flex-1">
            <div className="flex min-w-0 items-baseline gap-1.5 text-[13px]">
              <Link
                href={routes.run(projectId, run.id)}
                className="flex-none font-mono text-[12px] font-medium text-primary hover:underline max-md:inline-flex max-md:min-h-10 max-md:items-center"
              >
                {run.code}
              </Link>
              {run.scenario && <CutText text={run.scenario} />}
            </div>
            <CutText
              text={[
                run.release?.name ?? t('No release'),
                run.build?.name ?? t('No build'),
                run.suite.name,
              ].join(' · ')}
              className="text-[12px] text-muted-foreground"
            />
            <CutText text={run.planDocNo} className="font-mono text-[11px] text-muted-foreground" />
          </div>
        </div>
        <div className="flex min-w-0 flex-col gap-1">
          <span className="flex min-w-0 items-center gap-2 text-[13px]">
            {run.tester ? (
              <>
                <UserAvatar user={run.tester} size={22} />
                <CutText text={run.tester.displayName} />
              </>
            ) : (
              <span className="font-medium text-warning">{t('No tester|team')}</span>
            )}
          </span>
          {onAssign && <HandOut run={run} onAssign={onAssign} />}
        </div>
        <span className="text-[12px]">
          <Due run={run} />
        </span>
        <span className="flex min-w-0 flex-col gap-0.5">
          <Tested counts={run.counts} total={run.total} />
          <Results counts={run.counts} />
        </span>
        <span className={STATE_CELL}>
          <TopicStatePill state={run.state} />
        </span>
      </div>
      {open && (
        <div className="border-t bg-muted/20 px-4 pb-2 @xl:pl-14">
          <RunSections projectId={projectId} run={run} userId={null} person={null} />
        </div>
      )}
    </li>
  );
}
