'use client';

import {
  formatPercent,
  progressOf,
  totalOf,
  type DashboardDueRunDTO,
  type DashboardTopicDTO,
} from '@tmt/shared';
import { CalendarCheck, Layers } from 'lucide-react';
import Link from 'next/link';
import { EmptyState } from '@/components/common/empty-state';
import { MonoId } from '@/components/common/mono-id';
import { StackedProgress } from '@/components/common/stacked-progress';
import { StatusPill } from '@/components/common/status-pill';
import { SectionCard } from '@/features/reports/report-ui';
import { TopicStatePill } from '@/features/topics/topic-state';
import { formatDate, pluralize } from '@/lib/format';
import { useT, translateNow } from '@/lib/i18n';
import { routes } from '@/lib/routes';
import { GRAY, ORANGE, RED } from '@/lib/status';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { cn } from '@/lib/utils';

const LINK = 'text-sm font-semibold text-primary hover:underline';
const HEAD = 'h-auto py-2.5 text-xs text-muted-foreground';

/** "Overdue by 2 days", "Due today", "Due in 1 day". */
export function dueLabel(daysLeft: number): string {
  if (daysLeft < 0) return translateNow('Overdue by {days}', { days: pluralize(-daysLeft, 'day') });
  if (daysLeft === 0) return translateNow('Due today');
  return translateNow('Due in {days}', { days: pluralize(daysLeft, 'day') });
}

/** Progress of each test topic of the release: results bar, state and the next due date. */
export function TopicsCard({
  projectId,
  releaseId,
  topics,
  canSeeTeam,
}: {
  projectId: number;
  releaseId: number | null;
  topics: DashboardTopicDTO[];
  /** Managers and leads get a link to the Team page, where topics are handed out. */
  canSeeTeam: boolean;
}) {
  const t = useT();
  return (
    <SectionCard
      title={t('Progress by test topic')}
      subtitle={t('Runs of the plans in scope grouped by the topic of their suite')}
      actions={
        canSeeTeam && (
          <Link href={routes.team(projectId, { release: releaseId })} className={LINK}>
            {t('Team')}
          </Link>
        )
      }
      flush
      className="h-full"
    >
      {topics.length === 0 ? (
        <EmptyState
          compact
          icon={<Layers className="size-6" strokeWidth={1.6} />}
          title={t('No test runs yet')}
          description={t(
            'Each run belongs to a suite; suites with the same topic are counted together.',
          )}
        />
      ) : (
        <Table className="min-w-[520px]">
          <TableHeader>
            <TableRow className="border-y border-divider bg-muted/50 text-xs text-muted-foreground hover:bg-muted/50">
              <TableHead scope="col" className={cn(HEAD, 'px-5')}>
                {t('Topic')}
              </TableHead>
              <TableHead scope="col" className={cn(HEAD, 'px-3')}>
                {t('Progress')}
              </TableHead>
              <TableHead scope="col" className={cn(HEAD, 'px-3')}>
                {t('State')}
              </TableHead>
              <TableHead scope="col" className={cn(HEAD, 'px-5 pl-3')}>
                {t('Next due')}
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {topics.map((topic) => (
              <TableRow
                key={topic.topic}
                className="border-divider last:border-b-0 hover:bg-transparent"
              >
                <TableHead scope="row" className="h-auto px-5 py-3 align-top font-normal">
                  <span className="block font-semibold">{topic.topic}</span>
                  <span className="text-xs text-muted-foreground">
                    {pluralize(topic.suites, 'suite')} · {pluralize(topic.runs, 'run')}
                  </span>
                </TableHead>
                <TableCell className="min-w-[180px] px-3 py-3 align-top">
                  <div className="flex items-center gap-2">
                    <div className="flex-1">
                      <StackedProgress counts={topic.counts} height={8} />
                    </div>
                    <span className="w-10 text-right text-[13px] font-semibold">
                      {totalOf(topic.counts) === 0 ? '—' : formatPercent(progressOf(topic.counts))}
                    </span>
                  </div>
                </TableCell>
                <TableCell className="px-3 py-3 align-top">
                  <TopicStatePill state={topic.state} overdue={topic.overdue} />
                </TableCell>
                <TableCell className="px-5 py-3 pl-3 align-top whitespace-nowrap">
                  {formatDate(topic.dueDate)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </SectionCard>
  );
}

/** Runs of open plans past their due date or due within two days, overdue first. */
export function DueRunsCard({
  projectId,
  total,
  items,
}: {
  projectId: number;
  total: number;
  items: DashboardDueRunDTO[];
}) {
  const t = useT();
  return (
    <SectionCard
      title={t('Due soon & overdue runs')}
      subtitle={t('Open runs due within 2 days or already late')}
      flush
      className="h-full"
    >
      {items.length === 0 ? (
        <EmptyState
          compact
          icon={<CalendarCheck className="size-6" strokeWidth={1.6} />}
          title={t('Nothing is due')}
          description={t(
            'Runs with a due date show up here 2 days before it, and stay while they are late.',
          )}
        />
      ) : (
        <ul className="m-0 list-none p-0">
          {items.map((r) => (
            <li
              key={r.id}
              className="flex flex-wrap items-start gap-3 border-t border-divider px-5 py-3 first:border-t-0"
            >
              <div className="min-w-0 flex-[1_1_200px]">
                <Link
                  href={routes.run(projectId, r.id)}
                  className="text-sm font-semibold text-foreground hover:underline"
                >
                  <MonoId>{r.code}</MonoId> {r.topic}
                </Link>
                <p className="text-xs text-muted-foreground">
                  {[
                    r.planDocNo,
                    r.scenario,
                    r.tester ? r.tester.displayName : 'No tester',
                    `${formatPercent(progressOf(r.counts))} done`,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              </div>
              <span className="flex flex-none flex-col items-end gap-0.5">
                <StatusPill tone={r.daysLeft < 0 ? RED : r.daysLeft === 0 ? ORANGE : GRAY}>
                  {dueLabel(r.daysLeft)}
                </StatusPill>
                <span className="text-xs text-muted-foreground">{formatDate(r.dueDate)}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
      {total > items.length && (
        <p className="border-t border-divider px-5 py-3 text-sm text-muted-foreground">
          {t('Showing {count} of {total} runs (most overdue first).', {
            count: items.length,
            total,
          })}
        </p>
      )}
    </SectionCard>
  );
}
