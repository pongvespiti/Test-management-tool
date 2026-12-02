'use client';

import { formatPercent, passRateOf, type RunGroupsDTO, type StatusCounts } from '@tmt/shared';
import { Fragment, type ReactNode } from 'react';
import { ExpandToggle } from '@/components/common/expand-toggle';
import { StackedProgress } from '@/components/common/stacked-progress';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableRow } from '@/components/ui/table';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { useSuiteRuns, type RunGroupParams } from '@/services/runs';
import { RunRow, RunsTableHead, type ShowColumn } from './run-table-parts';

/** Which groups are open: topics start open, sub topics start closed. */
export interface GroupOpenState {
  closedTopics: ReadonlySet<string>;
  openSuites: ReadonlySet<number>;
}

const topicKey = (topic: string) => topic.toLowerCase();

export function allOpen(groups: RunGroupsDTO): GroupOpenState {
  return {
    closedTopics: new Set(),
    openSuites: new Set(groups.topics.flatMap((g) => g.suites.map((s) => s.suiteId))),
  };
}

export function allClosed(groups: RunGroupsDTO): GroupOpenState {
  return {
    closedTopics: new Set(groups.topics.map((g) => topicKey(g.topic))),
    openSuites: new Set(),
  };
}

const toggled = <T,>(set: ReadonlySet<T>, value: T): Set<T> => {
  const next = new Set(set);
  if (!next.delete(value)) next.add(value);
  return next;
};

/**
 * The Test runs table grouped by Topic → Sub topic: every group header shows how many runs match
 * the filters and their results summed; the runs of a sub topic load when it is opened.
 */
export function RunGroupsTable({
  projectId,
  groups,
  params,
  show,
  open,
  onOpenChange,
}: {
  projectId: number;
  groups: RunGroupsDTO;
  /** The list filters; each sub topic adds its own `suiteId`. */
  params: RunGroupParams;
  show: ShowColumn;
  open: GroupOpenState;
  onOpenChange: (next: GroupOpenState) => void;
}) {
  // The name cell spans the columns before the result columns.
  const nameSpan = 1 + Number(show('plan')) + Number(show('tester'));
  const width =
    nameSpan + Number(show('results')) + Number(show('passRate')) + Number(show('judgement'));
  return (
    <Table className="min-w-[1040px]">
      <RunsTableHead show={show} />
      <TableBody>
        {groups.topics.map((g) => {
          const key = topicKey(g.topic);
          const topicOpen = !open.closedTopics.has(key);
          return (
            <Fragment key={key}>
              <GroupHeaderRow
                level={1}
                name={g.topic}
                count={g.count}
                counts={g.counts}
                open={topicOpen}
                nameSpan={nameSpan}
                show={show}
                onToggle={() =>
                  onOpenChange({ ...open, closedTopics: toggled(open.closedTopics, key) })
                }
              />
              {topicOpen &&
                g.suites.map((s) => {
                  const suiteOpen = open.openSuites.has(s.suiteId);
                  return (
                    <Fragment key={s.suiteId}>
                      <GroupHeaderRow
                        level={2}
                        name={s.name}
                        count={s.count}
                        counts={s.counts}
                        open={suiteOpen}
                        nameSpan={nameSpan}
                        show={show}
                        onToggle={() =>
                          onOpenChange({ ...open, openSuites: toggled(open.openSuites, s.suiteId) })
                        }
                      />
                      {suiteOpen && (
                        <SuiteRuns
                          projectId={projectId}
                          params={{ ...params, suiteId: [s.suiteId] }}
                          colSpan={width}
                          show={show}
                        />
                      )}
                    </Fragment>
                  );
                })}
            </Fragment>
          );
        })}
      </TableBody>
    </Table>
  );
}

function GroupHeaderRow({
  level,
  name,
  count,
  counts,
  open,
  nameSpan,
  show,
  onToggle,
}: {
  level: 1 | 2;
  name: string;
  count: number;
  counts: StatusCounts;
  open: boolean;
  nameSpan: number;
  show: ShowColumn;
  onToggle: () => void;
}) {
  const t = useT();
  return (
    <TableRow
      className={cn('cursor-pointer', level === 1 ? 'bg-muted/60 hover:bg-muted' : 'bg-muted/25')}
      onClick={onToggle}
    >
      <TableCell colSpan={nameSpan} className={cn('py-2.5', level === 1 ? 'pl-3' : 'pl-9')}>
        <div className="flex items-center gap-2">
          <ExpandToggle
            open={open}
            label={t(open ? 'Collapse {name}' : 'Expand {name}', { name })}
            onClick={(e) => {
              e.stopPropagation();
              onToggle();
            }}
          />
          <span className={level === 1 ? 'font-semibold' : 'font-medium'}>{name}</span>
          <Badge variant="outline" className="rounded-full bg-background px-2">
            {count}
          </Badge>
        </div>
      </TableCell>
      {show('results') && (
        <TableCell className="py-2.5">
          <StackedProgress counts={counts} />
        </TableCell>
      )}
      {show('passRate') && (
        <TableCell className="py-2.5 text-right text-sm font-semibold">
          {formatPercent(passRateOf(counts), 1)}
        </TableCell>
      )}
      {show('judgement') && <TableCell />}
    </TableRow>
  );
}

function SuiteRuns({
  projectId,
  params,
  colSpan,
  show,
}: {
  projectId: number;
  params: RunGroupParams;
  /** Width of the message rows (the visible columns). */
  colSpan: number;
  show: ShowColumn;
}) {
  const t = useT();
  const runs = useSuiteRuns(projectId, params, true);
  const message = (text: ReactNode) => (
    <TableRow>
      <TableCell colSpan={colSpan} className="py-3 pl-16 text-sm text-muted-foreground">
        {text}
      </TableCell>
    </TableRow>
  );
  if (runs.isPending) return message(t('Loading test runs…'));
  if (runs.isError) {
    return message(
      <>
        {t('Could not load the test runs.')}{' '}
        <Button size="sm" variant="link" className="h-auto p-0" onClick={() => void runs.refetch()}>
          {t('Try again')}
        </Button>
      </>,
    );
  }
  return (
    <>
      {runs.data.pages
        .flatMap((p) => p.items)
        .map((run) => (
          <RunRow key={run.id} projectId={projectId} run={run} show={show} indent />
        ))}
      {runs.hasNextPage && (
        <TableRow>
          <TableCell colSpan={colSpan} className="py-2 pl-16">
            <Button
              size="sm"
              variant="ghost"
              className="text-primary"
              disabled={runs.isFetchingNextPage}
              onClick={() => void runs.fetchNextPage()}
            >
              {t('Show more runs')}
            </Button>
          </TableCell>
        </TableRow>
      )}
    </>
  );
}
