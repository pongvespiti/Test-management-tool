'use client';

import { formatPercent, passRateOf, type RunGroupsDTO, type StatusCounts } from '@tmt/shared';
import { Fragment } from 'react';
import { ExpandToggle } from '@/components/common/expand-toggle';
import type { PinnedCells } from '@/components/common/pinned-cells';
import { StackedProgress } from '@/components/common/stacked-progress';
import { Badge } from '@/components/ui/badge';
import { TableCell, TableRow } from '@/components/ui/table';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import type { RunEntry } from './run-group-layout';
import { RUN_CELL, RunRow, type ShowColumn } from './run-table-parts';
import { RunsTable } from './runs-table';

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
  pinned,
  open,
  onOpenChange,
  compact = false,
}: {
  projectId: number;
  entries: readonly RunEntry[];
  show: ShowColumn;
  /** Columns that stay in place while the table scrolls sideways. */
  pinned: readonly string[];
  /** Compact rows (one line per run). */
  compact?: boolean;
  open: GroupOpenState;
  onOpenChange: (next: GroupOpenState) => void;
}) {
  return (
    <RunsTable show={show} pinned={pinned}>
      {(pins) =>
        entries.map((entry) => {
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
                show={show}
                pins={pins}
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
                show={show}
                pins={pins}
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
                pins={pins}
                indent
                grouped
                compact={compact}
              />
            </Fragment>
          );
        })
      }
    </RunsTable>
  );
}

/**
 * The columns a group name spans (those before the results), cut where pinned columns meet scrolling
 * ones: the name keeps to the pinned part instead of covering the results that scroll under it.
 */
function nameSpans(show: ShowColumn, pins: PinnedCells): string[][] {
  const spans: string[][] = [];
  for (const id of ['test', 'plan', 'tester'].filter((c) => c === 'test' || show(c))) {
    const last = spans.at(-1);
    if (last && pins.isPinned(last[0]!) === pins.isPinned(id)) last.push(id);
    else spans.push([id]);
  }
  return spans;
}

/** Opaque mixes of the muted tint: pinned cells take the row's background over what scrolls by. */
const LEVEL_BG = {
  1: 'bg-[color-mix(in_srgb,var(--muted)_60%,var(--card))] hover:bg-muted',
  2: 'bg-[color-mix(in_srgb,var(--muted)_25%,var(--card))]',
} as const;

function GroupHeaderRow({
  level,
  name,
  count,
  counts,
  cont,
  open,
  show,
  pins,
  onToggle,
}: {
  level: 1 | 2;
  name: string;
  count: number;
  /** Results summed over the whole group; `null` while the group totals load. */
  counts: StatusCounts | null;
  cont: boolean;
  open: boolean;
  show: ShowColumn;
  pins: PinnedCells;
  onToggle: () => void;
}) {
  const t = useT();
  const cell = cn(RUN_CELL, 'py-2.5');
  const [nameSpan = [], ...restSpans] = nameSpans(show, pins);
  return (
    <TableRow className={cn('cursor-pointer', LEVEL_BG[level])} onClick={onToggle}>
      <TableCell
        colSpan={nameSpan.length}
        {...pins.cell('test', cn(cell, level === 1 ? 'pl-3' : 'pl-9'), nameSpan.at(-1))}
      >
        <div className="flex items-center gap-2">
          <ExpandToggle
            open={open}
            label={t(open ? 'Collapse {name}' : 'Expand {name}', { name })}
            onClick={(e) => {
              e.stopPropagation();
              onToggle();
            }}
          />
          <span className={cn('break-words', level === 1 ? 'font-semibold' : 'font-medium')}>
            {name}
          </span>
          {cont && <span className="text-xs text-muted-foreground">{t('(cont.)')}</span>}
          <Badge variant="outline" className="rounded-full bg-background px-2">
            {count}
          </Badge>
        </div>
      </TableCell>
      {restSpans.map((ids) => (
        <TableCell key={ids[0]} colSpan={ids.length} {...pins.cell(ids[0]!, cell, ids.at(-1))} />
      ))}
      {show('results') && (
        <TableCell {...pins.cell('results', cell)}>
          {counts && <StackedProgress counts={counts} />}
        </TableCell>
      )}
      {show('passRate') && (
        <TableCell {...pins.cell('passRate', cn(cell, 'text-right text-sm font-semibold'))}>
          {counts && formatPercent(passRateOf(counts), 1)}
        </TableCell>
      )}
      {show('judgement') && <TableCell {...pins.cell('judgement', cell)} />}
      <TableCell {...pins.cell('actions', cell)} />
    </TableRow>
  );
}
