'use client';

import { formatPercent, passRateOf, type RunGroupsDTO, type StatusCounts } from '@tmt/shared';
import { Fragment } from 'react';
import { ExpandToggle } from '@/components/common/expand-toggle';
import { StackedProgress } from '@/components/common/stacked-progress';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableRow } from '@/components/ui/table';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import type { RunEntry } from './run-group-layout';
import { RunRow, RunsTableHead, type ShowColumn } from './run-table-parts';

/** Which groups are folded; everything starts open. */
export interface GroupOpenState {
  closedTopics: ReadonlySet<string>;
  closedSuites: ReadonlySet<number>;
}

export const allOpen: GroupOpenState = { closedTopics: new Set(), closedSuites: new Set() };

export function allClosed(groups: RunGroupsDTO): GroupOpenState {
  return {
    closedTopics: new Set(groups.topics.map((g) => g.topic.toLowerCase())),
    closedSuites: new Set(),
  };
}

const toggled = <T,>(set: ReadonlySet<T>, value: T): Set<T> => {
  const next = new Set(set);
  if (!next.delete(value)) next.add(value);
  return next;
};

/**
 * One page of the Test runs table under its Topic → Sub topic headers. A header shows how many
 * runs match the filters in all and their results summed; a group that began on an earlier page
 * says "(cont.)". Folding a group hides its runs on this page.
 */
export function RunGroupsTable({
  projectId,
  entries,
  show,
  open,
  onOpenChange,
  compact = false,
}: {
  projectId: number;
  entries: readonly RunEntry[];
  show: ShowColumn;
  /** Compact rows (one line per run). */
  compact?: boolean;
  open: GroupOpenState;
  onOpenChange: (next: GroupOpenState) => void;
}) {
  // The name cell spans the columns before the result columns.
  const nameSpan = 1 + Number(show('plan')) + Number(show('tester'));
  return (
    <Table className="min-w-[1040px]">
      <RunsTableHead show={show} />
      <TableBody>
        {entries.map((entry) => {
          if (entry.kind === 'topic') {
            return (
              <GroupHeaderRow
                key={`t:${entry.key}`}
                level={1}
                name={entry.name}
                count={entry.count}
                counts={entry.counts}
                cont={entry.cont}
                open={!open.closedTopics.has(entry.key)}
                nameSpan={nameSpan}
                show={show}
                onToggle={() =>
                  onOpenChange({ ...open, closedTopics: toggled(open.closedTopics, entry.key) })
                }
              />
            );
          }
          if (open.closedTopics.has(entry.topicKey)) {
            return null;
          }
          if (entry.kind === 'suite') {
            return (
              <GroupHeaderRow
                key={`s:${entry.suiteId}`}
                level={2}
                name={entry.name}
                count={entry.count}
                counts={entry.counts}
                cont={entry.cont}
                open={!open.closedSuites.has(entry.suiteId)}
                nameSpan={nameSpan}
                show={show}
                onToggle={() =>
                  onOpenChange({ ...open, closedSuites: toggled(open.closedSuites, entry.suiteId) })
                }
              />
            );
          }
          if (open.closedSuites.has(entry.run.suite.id)) return null;
          return (
            <Fragment key={entry.run.id}>
              <RunRow
                projectId={projectId}
                run={entry.run}
                show={show}
                indent
                grouped
                compact={compact}
              />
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
  cont,
  open,
  nameSpan,
  show,
  onToggle,
}: {
  level: 1 | 2;
  name: string;
  count: number;
  /** Results summed over the whole group; `null` while the group totals load. */
  counts: StatusCounts | null;
  cont: boolean;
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
          {cont && <span className="text-xs text-muted-foreground">{t('(cont.)')}</span>}
          <Badge variant="outline" className="rounded-full bg-background px-2">
            {count}
          </Badge>
        </div>
      </TableCell>
      {show('results') && (
        <TableCell className="py-2.5">{counts && <StackedProgress counts={counts} />}</TableCell>
      )}
      {show('passRate') && (
        <TableCell className="py-2.5 text-right text-sm font-semibold">
          {counts && formatPercent(passRateOf(counts), 1)}
        </TableCell>
      )}
      {show('judgement') && <TableCell />}
      <TableCell />
    </TableRow>
  );
}
