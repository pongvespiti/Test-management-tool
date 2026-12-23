'use client';

import type { ReactNode } from 'react';
import { usePinnedCells, type PinnedCells } from '@/components/common/pinned-cells';
import type { ViewColumn } from '@/components/common/view-options-menu';
import { Table, TableBody } from '@/components/ui/table';
import { RunsTableHead, type ShowColumn } from './run-table-parts';

/** Columns of the Test runs table; the first always stays. */
export const RUN_COLUMNS: readonly ViewColumn[] = [
  { id: 'test', label: 'Test ID', locked: true },
  { id: 'plan', label: 'Plan' },
  { id: 'tester', label: 'Tester · date' },
  { id: 'results', label: 'Results' },
  { id: 'passRate', label: 'Pass rate' },
  { id: 'judgement', label: 'Judgement' },
];
/** The columns that can be pinned: also the row menu, which is always shown at the right. */
export const RUN_PIN_COLUMNS: readonly ViewColumn[] = [
  ...RUN_COLUMNS,
  { id: 'actions', label: 'Actions', locked: true },
];
export const RUN_DEFAULT_PINS = ['test', 'actions'] as const;
const RIGHT_COLUMNS = ['actions'] as const;

/** Header and scrolling box of the Test runs table, grouped or flat; `children` draws the rows. */
export function RunsTable({
  show,
  pinned,
  children,
}: {
  show: ShowColumn;
  /** Columns that stay in place while the table scrolls sideways. */
  pinned: readonly string[];
  children: (pins: PinnedCells) => ReactNode;
}) {
  const ids = RUN_PIN_COLUMNS.filter((c) => c.locked || show(c.id)).map((c) => c.id);
  const [attach, pins] = usePinnedCells(ids, pinned, RIGHT_COLUMNS);
  return (
    <Table ref={attach} stickyHead>
      <RunsTableHead show={show} pins={pins} />
      <TableBody>{children(pins)}</TableBody>
    </Table>
  );
}
