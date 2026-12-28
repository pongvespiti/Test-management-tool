'use client';

import type { TopicGroupDTO, TopicRunDTO, TopicSuiteDTO } from '@tmt/shared';
import Link from 'next/link';
import { useState, type ReactNode } from 'react';
import { CutText } from '@/components/common/cut-text';
import { ExpandToggle } from '@/components/common/expand-toggle';
import { MonoId } from '@/components/common/mono-id';
import { StackedProgress } from '@/components/common/stacked-progress';
import { StatusPill } from '@/components/common/status-pill';
import { UserAvatar } from '@/features/collab/user-avatar';
import { formatNumber, pluralize } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { routes } from '@/lib/routes';
import { RED } from '@/lib/status';
import { cn } from '@/lib/utils';
import { RunSections } from './run-sections';
import { TopicDue, TopicResults, TopicUntested, type TopicPerson } from './topic-cells';
import { TopicStatePill } from './topic-state';

/**
 * One grid for suite and run rows so their columns line up (board "Team"): name, tester, due,
 * results, untested, and at the right the state with the action beside it.
 */
const GRID =
  'grid items-center gap-x-3 border-t px-4 grid-cols-[minmax(190px,1fr)_130px_120px_minmax(130px,280px)_96px_190px]';
/** The topic row ends with the same two columns: untested, and its bar over the last one. */
const UNTESTED_COLUMN = 'w-[96px] flex-none';
const LAST_COLUMN = 'w-[190px] flex-none';

interface RowProps {
  projectId: number;
  userId: number | null;
  person: TopicPerson;
  action?: (run: TopicRunDTO) => ReactNode;
}

function RunRow({ projectId, run, userId, person, action }: RowProps & { run: TopicRunDTO }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const about = [run.scenario, run.build?.name].filter(Boolean).join(' · ');
  return (
    <li>
      <div className={cn(GRID, 'py-2')}>
        <div className="flex min-w-0 items-start gap-1 pl-5">
          <ExpandToggle
            open={open}
            onClick={() => setOpen((v) => !v)}
            label={t(open ? 'Hide sections of {code}' : 'Show sections of {code}', {
              code: run.code,
            })}
            className="mt-px size-5"
          />
          <div className="min-w-0 flex-1">
            <div className="flex min-w-0 items-baseline gap-1 text-[13px]">
              <Link
                href={routes.run(projectId, run.id)}
                className="flex-none font-mono text-[12px] font-medium text-primary hover:underline"
              >
                {run.code}
              </Link>
              {about && <CutText text={about} />}
            </div>
            <p className="truncate font-mono text-[11px] text-muted-foreground">{run.planDocNo}</p>
          </div>
        </div>
        <span className="flex min-w-0 items-center gap-2 text-[13px]">
          {run.tester ? (
            <>
              <UserAvatar user={run.tester} size={22} />
              <CutText text={run.tester.displayName} />
            </>
          ) : (
            <span className="text-muted-foreground">{t('Not assigned')}</span>
          )}
        </span>
        <span className="text-[12px]">
          <TopicDue date={run.dueDate} overdue={run.overdue} />
        </span>
        <TopicResults part={run} person={person} bar />
        <TopicUntested part={run} person={person} />
        <span className="flex items-center justify-between gap-2">
          <TopicStatePill state={run.state} />
          {action?.(run)}
        </span>
      </div>
      {open && (
        <div className="border-t bg-muted/20 px-4 pb-2 pl-14">
          <RunSections projectId={projectId} run={run} userId={userId} person={person} />
        </div>
      )}
    </li>
  );
}

function SuiteBlock({ suite, ...row }: RowProps & { suite: TopicSuiteDTO }) {
  const t = useT();
  const { name, prefix } = suite.suite;
  return (
    <>
      <div className={cn(GRID, 'bg-muted py-2')}>
        <div className="flex min-w-0 items-baseline gap-1.5 pl-5 text-[13px] font-semibold">
          <CutText text={name} />
          <MonoId>{prefix}</MonoId>
        </div>
        <span className="text-[12px] text-muted-foreground">
          {pluralize(suite.runs.length, 'run')}
        </span>
        <span className="text-[12px]">
          <TopicDue date={suite.dueDate} overdue={suite.overdue} />
        </span>
        <TopicResults part={suite} person={row.person} />
        <TopicUntested part={suite} person={row.person} />
        <span className="flex">
          <TopicStatePill state={suite.state} />
        </span>
      </div>
      <ul aria-label={t('Runs of {name}', { name })}>
        {suite.runs.map((run) => (
          <RunRow key={run.id} run={run} {...row} />
        ))}
      </ul>
    </>
  );
}

/** The fold button, the topic, its state, how many of the runs listed are late, and the counts. */
function TopicHeader({
  group,
  person,
  open,
  onToggle,
}: {
  group: TopicGroupDTO;
  person: TopicPerson;
  open: boolean;
  onToggle: () => void;
}) {
  const t = useT();
  const overdue = group.suites.flatMap((s) => s.runs).filter((r) => r.overdue).length;
  return (
    <div className="flex items-center gap-3 border-t bg-secondary px-4 py-2">
      <ExpandToggle
        open={open}
        onClick={onToggle}
        label={t(open ? 'Hide suites of {topic}' : 'Show suites of {topic}', {
          topic: group.topic,
        })}
        className="size-5"
      />
      <h3 className="min-w-0 text-[13px] font-semibold">{group.topic}</h3>
      <TopicStatePill state={group.state} />
      {overdue > 0 && (
        <StatusPill tone={RED}>{t('{count} overdue', { count: formatNumber(overdue) })}</StatusPill>
      )}
      <TopicResults part={group} person={person} className="min-w-[110px] flex-1" />
      <TopicUntested part={group} person={person} className={UNTESTED_COLUMN} />
      {/* Two bars look the same to a screen reader; the lines before them say it in words. */}
      <div
        aria-hidden={person !== null || undefined}
        className={cn(LAST_COLUMN, 'flex flex-col gap-3')}
      >
        <StackedProgress counts={group.counts} height={6} />
        {person !== null && <StackedProgress counts={group.runCounts} height={6} />}
      </div>
    </div>
  );
}

/**
 * Topic → suite → run → section → case as one grouped table (board "Team"): a header row per
 * topic that folds, a row per suite, a row per run, sections and cases when a run is opened.
 * `userId` = a person's list: the runs they have a part in, with the counts of their own cases beside
 * those of the whole run; null = the whole team.
 */
export function TopicTree({
  projectId,
  topics,
  userId,
  own = false,
  action,
}: {
  projectId: number;
  topics: readonly TopicGroupDTO[];
  userId: number | null;
  /** The person is the signed-in user (wording only). */
  own?: boolean;
  /** Control beside the state of a run (e.g. "Assign"). */
  action?: (run: TopicRunDTO) => ReactNode;
}) {
  const person = userId === null ? null : own ? 'you' : 'they';
  const [folded, setFolded] = useState<Set<string>>(new Set());
  const toggle = (topic: string) =>
    setFolded((prev) => {
      const next = new Set(prev);
      if (next.has(topic)) next.delete(topic);
      else next.add(topic);
      return next;
    });
  return (
    <div className="overflow-x-auto">
      <div className="min-w-[948px]">
        {topics.map((group) => {
          const open = !folded.has(group.topic);
          return (
            <section key={group.topic} aria-label={group.topic}>
              <TopicHeader
                group={group}
                person={person}
                open={open}
                onToggle={() => toggle(group.topic)}
              />
              {open &&
                group.suites.map((suite) => (
                  <SuiteBlock
                    key={suite.suite.id}
                    projectId={projectId}
                    suite={suite}
                    userId={userId}
                    person={person}
                    action={action}
                  />
                ))}
            </section>
          );
        })}
      </div>
    </div>
  );
}
