'use client';

import type { TopicGroupDTO, TopicRunDTO, TopicSuiteDTO } from '@tmt/shared';
import Link from 'next/link';
import { useState, type ReactNode } from 'react';
import { ResultBadge } from '@/components/common/badges';
import { Spinner } from '@/components/common/error-alert';
import { MonoId } from '@/components/common/mono-id';
import { countsSummary, StackedProgress } from '@/components/common/stacked-progress';
import { UserAvatar } from '@/features/collab/user-avatar';
import { effectiveAssignee, groupBySection, PATH_SEP } from '@/features/runs/run-cases';
import { useT } from '@/lib/i18n';
import { useRunCases } from '@/services/runs';
import { formatShortDate, pluralize } from '@/lib/format';
import { routes } from '@/lib/routes';
import { cn } from '@/lib/utils';
import { TopicStatePill } from './topic-state';
import { ExpandToggle } from '@/components/common/expand-toggle';

/**
 * One grid for suite and run rows so their columns line up (board "Team"): name, who, due,
 * results, and the state or action at the right.
 */
const GRID = 'grid items-center gap-x-4 border-t px-4';
/** Team view: name, tester, due, results, state/action. */
const TEAM_COLUMNS = 'grid-cols-[minmax(220px,1fr)_170px_110px_minmax(180px,280px)_120px]';
/** A person's own list has no tester column to fill: the name takes that room. */
const OWN_COLUMNS = 'grid-cols-[minmax(260px,1fr)_90px_110px_minmax(180px,280px)_120px]';
const rowClass = (showTester: boolean) => cn(GRID, showTester ? TEAM_COLUMNS : OWN_COLUMNS);

function Summary({ counts, bar = false }: { counts: TopicRunDTO['counts']; bar?: boolean }) {
  const text = countsSummary(counts);
  const label = (
    <span className="min-w-0 truncate text-[12px] text-muted-foreground" title={text}>
      {text}
    </span>
  );
  if (!bar) return label;
  // A run is one person's work: a small bar lets you see who is behind without reading numbers.
  return (
    <span className="flex min-w-0 items-center gap-2">
      <span className="w-[70px] flex-none">
        <StackedProgress counts={counts} height={6} />
      </span>
      {label}
    </span>
  );
}

function DueText({ date, overdue }: { date: string | null; overdue: boolean }) {
  const t = useT();
  if (!date) return <span className="text-muted-foreground">{t('No due date')}</span>;
  return (
    <span className={cn(overdue && 'font-medium text-destructive')}>
      {t('Due')} {formatShortDate(date)}
    </span>
  );
}

/** Sections of a run with their progress, and the cases of a section (loaded when opened). */
function RunSections({
  projectId,
  run,
  userId,
}: {
  projectId: number;
  run: TopicRunDTO;
  userId: number | null;
}) {
  const t = useT();
  const query = useRunCases(projectId, run.id);
  const [open, setOpen] = useState<Set<string>>(new Set());
  if (query.isPending) {
    return (
      <div className="flex justify-center py-3">
        <Spinner />
      </div>
    );
  }
  if (query.isError)
    return <p className="py-2 text-sm text-destructive">{t('Could not load the cases.')}</p>;
  // A person's list shows their cases only (assigned to them, else the run's tester).
  const cases = (query.data ?? []).filter(
    (rc) => userId === null || effectiveAssignee(rc, { tester: run.tester }).user?.id === userId,
  );
  const groups = groupBySection(cases);
  const toggle = (key: string) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  return (
    <ul
      className="flex flex-col gap-1 py-2"
      aria-label={t('Sections of {code}', { code: run.code })}
    >
      {groups.map((g) => {
        const isOpen = open.has(g.key);
        return (
          <li key={g.key} className="rounded-md border bg-card">
            <div className="flex items-center gap-2 px-2 py-1.5">
              <ExpandToggle
                open={isOpen}
                onClick={() => toggle(g.key)}
                label={t(isOpen ? 'Hide cases of {path}' : 'Show cases of {path}', {
                  path: g.path.join(PATH_SEP) || t('no section'),
                })}
              />
              <span className="min-w-0 flex-1 truncate text-sm font-medium">
                {g.path.join(PATH_SEP) || t('No section')}
              </span>
              <div className="w-[220px] flex-none">
                <StackedProgress counts={g.counts} showSummary />
              </div>
            </div>
            {isOpen && (
              <ul className="divide-y border-t">
                {g.cases.map((rc) => (
                  <li key={rc.id} className="flex items-center gap-3 px-3 py-1.5 text-sm">
                    <MonoId>{rc.displayId}</MonoId>
                    <Link
                      href={routes.run(projectId, run.id, { case: rc.id })}
                      className="min-w-0 flex-1 truncate text-primary hover:underline"
                    >
                      {rc.title}
                    </Link>
                    <ResultBadge status={rc.status} size="sm" />
                  </li>
                ))}
              </ul>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function RunRow({
  projectId,
  run,
  userId,
  showTester,
  action,
}: {
  projectId: number;
  run: TopicRunDTO;
  userId: number | null;
  showTester: boolean;
  action?: (run: TopicRunDTO) => ReactNode;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  return (
    <li>
      <div className={cn(rowClass(showTester), 'py-2')}>
        <div className="flex min-w-0 items-start gap-1 pl-5">
          <ExpandToggle
            open={open}
            onClick={() => setOpen((v) => !v)}
            label={t(open ? 'Hide sections of {code}' : 'Show sections of {code}', {
              code: run.code,
            })}
            className="mt-px size-5"
          />
          <div className="min-w-0">
            <p
              className="truncate text-[13px]"
              title={[run.code, run.scenario, run.build?.name].filter(Boolean).join(' · ')}
            >
              <Link
                href={routes.run(projectId, run.id)}
                className="font-mono text-[12px] font-medium text-primary hover:underline"
              >
                {run.code}
              </Link>{' '}
              {[run.scenario, run.build?.name].filter(Boolean).join(' · ')}
            </p>
            <p className="truncate font-mono text-[11px] text-muted-foreground">{run.planDocNo}</p>
          </div>
        </div>
        <span className="flex min-w-0 items-center gap-2 text-[13px]">
          {showTester &&
            (run.tester ? (
              <>
                <UserAvatar user={run.tester} size={22} />
                <span className="truncate">{run.tester.displayName}</span>
              </>
            ) : (
              <span className="text-muted-foreground">{t('Not assigned')}</span>
            ))}
        </span>
        <span className="text-[12px]">
          <DueText date={run.dueDate} overdue={run.overdue} />
        </span>
        <Summary counts={run.counts} bar />
        <span className="flex justify-end">
          {action?.(run) ?? <TopicStatePill state={run.state} overdue={run.overdue} />}
        </span>
      </div>
      {open && (
        <div className="border-t bg-muted/20 px-4 pb-2 pl-14">
          <RunSections projectId={projectId} run={run} userId={userId} />
        </div>
      )}
    </li>
  );
}

function SuiteBlock({
  projectId,
  suite,
  userId,
  showTester,
  action,
}: {
  projectId: number;
  suite: TopicSuiteDTO;
  userId: number | null;
  showTester: boolean;
  action?: (run: TopicRunDTO) => ReactNode;
}) {
  const t = useT();
  return (
    <>
      <div className={cn(rowClass(showTester), 'bg-muted py-2')}>
        <p className="min-w-0 truncate pl-5 text-[13px] font-semibold">
          {suite.suite.name} <MonoId>{suite.suite.prefix}</MonoId>
        </p>
        <span className="text-[12px] text-muted-foreground">
          {pluralize(suite.runs.length, 'run')}
        </span>
        <span className="text-[12px]">
          <DueText date={suite.dueDate} overdue={suite.overdue} />
        </span>
        <Summary counts={suite.counts} />
        <span className="flex justify-end">
          <TopicStatePill state={suite.state} overdue={suite.overdue} />
        </span>
      </div>
      <ul aria-label={t('Runs of {name}', { name: suite.suite.name })}>
        {suite.runs.map((run) => (
          <RunRow
            key={run.id}
            projectId={projectId}
            run={run}
            userId={userId}
            showTester={showTester}
            action={action}
          />
        ))}
      </ul>
    </>
  );
}

/**
 * Topic → suite → run → section → case as one grouped table (board "Team"): a header row per
 * topic that folds, a row per suite, a row per run, sections and cases when a run is opened.
 * `userId` = a person's own list (their cases only); null = the whole team, which also shows each
 * run's tester.
 */
export function TopicTree({
  projectId,
  topics,
  userId,
  action,
}: {
  projectId: number;
  topics: readonly TopicGroupDTO[];
  userId: number | null;
  /** Control at the right of a run row (e.g. "Assign"); null or none = the run's state. */
  action?: (run: TopicRunDTO) => ReactNode;
}) {
  const t = useT();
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
      <div className="min-w-[860px]">
        {topics.map((group) => {
          const open = !folded.has(group.topic);
          return (
            <section key={group.topic} aria-label={group.topic}>
              <div className="flex items-center gap-3 border-t bg-secondary px-4 py-2">
                <ExpandToggle
                  open={open}
                  onClick={() => toggle(group.topic)}
                  label={t(open ? 'Hide suites of {topic}' : 'Show suites of {topic}', {
                    topic: group.topic,
                  })}
                  className="size-5"
                />
                <h3 className="flex-none text-[13px] font-semibold">{group.topic}</h3>
                <TopicStatePill state={group.state} />
                <span
                  className="min-w-0 flex-1 truncate text-[12px] text-muted-foreground"
                  title={countsSummary(group.counts)}
                >
                  {countsSummary(group.counts)}
                </span>
                <div className="w-[150px] flex-none">
                  <StackedProgress counts={group.counts} height={6} />
                </div>
              </div>
              {open &&
                group.suites.map((suite) => (
                  <SuiteBlock
                    key={suite.suite.id}
                    projectId={projectId}
                    suite={suite}
                    userId={userId}
                    showTester={userId === null}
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
