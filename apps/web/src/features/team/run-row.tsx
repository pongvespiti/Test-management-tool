'use client';

import { runCanChangeHands, type ResultStatus, type TeamRunDTO } from '@tmt/shared';
import { Undo2 } from 'lucide-react';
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
import { Checkbox } from '@/components/ui/checkbox';
import { UserAvatar } from '@/features/collab/user-avatar';
import { RunSections } from '@/features/topics/run-sections';
import { TopicStatePill } from '@/features/topics/topic-state';
import { formatNumber, formatShortDate } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { routes } from '@/lib/routes';
import { cn } from '@/lib/utils';
import { useHand } from './hand-context';
import { canTick } from './picks';
import { STATE_CELL, TEAM_GRID, TICK, TOUCH, TOUCH_SQUARE } from './team-grid';
import type { Mark } from './use-handouts';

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

/** Why a run was left alone, in words. */
export const OUTCOMES: Record<Mark['outcome'], { label: string }> = {
  given: { label: 'Just assigned' },
  tester_gone: { label: 'The former tester left the project: no tester now' },
  not_found: { label: 'This run no longer exists' },
  plan_locked: { label: 'The plan has been completed' },
  done: { label: 'Every case already has a result' },
  changed_by_other: { label: 'Somebody else changed it first' },
};

/** "Assign" or "Change", or why there is neither. */
function HandOut({ run }: { run: TeamRunDTO }) {
  const t = useT();
  const { assignRow } = useHand();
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
      onClick={() => assignRow(run)}
    >
      {run.tester ? t('Change|button') : t('Assign')}
    </Button>
  );
}

/** The tester's name opens the person. */
function Tester({ run }: { run: TeamRunDTO }) {
  const t = useT();
  const { openPerson } = useHand();
  if (!run.tester) {
    return <span className="font-medium text-warning">{t('No tester|team')}</span>;
  }
  const { id, displayName } = run.tester;
  return (
    <>
      <UserAvatar user={run.tester} size={22} />
      <button
        type="button"
        className={cn(
          'min-w-0 rounded text-left outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring',
          TOUCH,
        )}
        aria-label={t('Open the runs of {name}', { name: displayName })}
        onClick={() => openPerson(id)}
      >
        <CutText text={displayName} />
      </button>
    </>
  );
}

export function RunRow({ projectId, run }: { projectId: number; run: TeamRunDTO }) {
  const t = useT();
  const { canAssign, ticks, handouts, tickRow } = useHand();
  const [open, setOpen] = useState(false);
  const mark = handouts.marks.get(run.id);
  const given = mark !== undefined && (mark.outcome === 'given' || mark.outcome === 'tester_gone');
  const ticked = ticks.ticked.has(run.id);
  const tickable = canAssign && canTick(run);
  return (
    <li
      role="row"
      aria-level={3}
      aria-expanded={open}
      aria-selected={ticked}
      data-row
      data-free={!run.tester && tickable ? true : undefined}
      className={cn(
        'border-t bg-card outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset',
        ticked && 'bg-accent',
        mark && (given ? 'bg-success/10' : 'bg-warning/10'),
      )}
    >
      <div role="gridcell" className={TEAM_GRID}>
        <div className="flex w-full min-w-0 items-start gap-1 @xl:w-auto @xl:row-span-2 @3xl:row-span-1 @xl:pl-2">
          {canAssign && (
            <span className="flex w-5 flex-none justify-center">
              {tickable && (
                <Checkbox
                  data-tick
                  data-tick-run={run.id}
                  className={TICK}
                  checked={ticked}
                  onClick={(e) => {
                    e.preventDefault();
                    tickRow(run, !ticked, e.shiftKey);
                  }}
                  aria-label={t('Tick {code} of {doc}', { code: run.code, doc: run.planDocNo })}
                  title={t('Space ticks, G goes to Find person')}
                />
              )}
            </span>
          )}
          <ExpandToggle
            data-fold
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
        <div className="flex min-w-0 flex-col items-start gap-1">
          <span className="flex min-w-0 max-w-full items-center gap-2 text-[13px]">
            <Tester run={run} />
          </span>
          {mark && (
            <span className={cn('text-[12px] font-semibold', !given && 'text-warning')}>
              {t(OUTCOMES[mark.outcome].label)}
            </span>
          )}
          {mark?.undo ? (
            <Button
              size="sm"
              variant="outline"
              className={cn('w-fit', TOUCH)}
              disabled={handouts.progress !== null}
              aria-label={t('Undo {code}', { code: run.code })}
              onClick={() => void handouts.undo([run.id])}
            >
              <Undo2 aria-hidden />
              {t('Undo|result')}
            </Button>
          ) : (
            canAssign && <HandOut run={run} />
          )}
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
        <div role="gridcell" className="border-t bg-muted/20 px-4 pb-2 @xl:pl-14">
          <RunSections projectId={projectId} run={run} userId={null} person={null} />
        </div>
      )}
    </li>
  );
}
