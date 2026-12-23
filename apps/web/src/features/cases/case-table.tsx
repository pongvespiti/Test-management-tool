'use client';

import type { CaseSort, FieldDef, TestCaseDTO } from '@tmt/shared';
import { useCallback } from 'react';
import { usePinnedCells } from '@/components/common/pinned-cells';
import type { ColumnSort } from '@/components/common/sortable-head';
import { Checkbox } from '@/components/ui/checkbox';
import { Table, TableBody } from '@/components/ui/table';
import { useT } from '@/lib/i18n';
import { SELECT_WIDTH } from './case-column-widths';
import { fieldColumnId, type CaseTableLayout } from './case-columns';
import { CaseTableHead } from './case-table-head';
import { CaseTableRow } from './case-table-row';
import { COL_ATTRIBUTE, useColumnDrag } from './use-column-drag';

export interface TableSelection {
  ids: ReadonlySet<number>;
  toggle: (id: number) => void;
  setAll: (ids: number[], on: boolean) => void;
}

interface CaseTableProps {
  cases: TestCaseDTO[];
  /** Custom fields the suite shows in the list. */
  fields: readonly FieldDef[];
  /** Columns, their widths and where the fields stand (`useCaseColumns`). */
  layout: CaseTableLayout;
  showSection: boolean;
  activeId: number | null;
  onOpen: (testCase: TestCaseDTO) => void;
  /** Present when the user may run bulk actions. */
  selection?: TableSelection;
  /** Current column order (null = library order) and its change handler. */
  sort?: ColumnSort<CaseSort> | null;
  onSort?: (next: ColumnSort<CaseSort>) => void;
}

/** Side padding of the cells (`CELL`), in px. */
const CELL_PADDING = 8;
/** What held field lines leave free at the right: both paddings and a scrollbar. */
const HELD_LINES_END = 40;

/** Case list of the library (one page). Rows open the detail panel (click, Enter or Space). */
export function CaseTable({
  cases,
  fields,
  layout,
  showSection,
  activeId,
  onOpen,
  selection,
  sort = null,
  onSort,
}: CaseTableProps) {
  const t = useT();
  const { attach: attachRoom, room, columnIds, pinned, shown, under, widths } = layout;
  const pageIds = cases.map((c) => c.id);
  const selectedOnPage = selection ? pageIds.filter((id) => selection.ids.has(id)).length : 0;
  const shownFields = fields.filter((f) => shown.includes(fieldColumnId(f.key)));

  // The tick box is a column of its own on the page, pinned with the ID it belongs to.
  const [attachPins, pins] = usePinnedCells(
    selection ? ['select', ...columnIds] : columnIds,
    pinned.includes('id') ? ['select', ...pinned] : pinned,
  );
  const { attach: attachDrag, dragging, resize } = useColumnDrag(layout);
  const setTable = useCallback(
    (node: HTMLTableElement | null) => {
      attachPins(node);
      attachRoom(node);
      attachDrag(node);
    },
    [attachPins, attachRoom, attachDrag],
  );

  // A pinned title keeps the lines of the fields with it, within what is seen of the row.
  const titleLeft = under ? pins.cell('title').style?.left : undefined;
  const heldLines =
    typeof titleLeft === 'number'
      ? { left: titleLeft + CELL_PADDING, width: room - titleLeft - HELD_LINES_END }
      : undefined;

  return (
    <Table ref={setTable} stickyHead keepRowInView className={widths ? 'table-fixed' : undefined}>
      {widths && (
        <colgroup>
          {selection && <col style={{ width: SELECT_WIDTH }} />}
          {columnIds.map((id) => (
            <col key={id} {...{ [COL_ATTRIBUTE]: id }} style={{ width: widths[id] }} />
          ))}
          {/* Takes the room the columns leave, so that they keep their widths. */}
          <col />
        </colgroup>
      )}
      <CaseTableHead
        columnIds={columnIds}
        fields={shownFields}
        pins={pins}
        select={
          selection && (
            <Checkbox
              aria-label={t('Select all cases on this page')}
              checked={
                selectedOnPage === 0
                  ? false
                  : selectedOnPage === pageIds.length
                    ? true
                    : 'indeterminate'
              }
              onCheckedChange={(on) => selection.setAll(pageIds, on === true)}
            />
          )
        }
        sort={sort}
        onSort={onSort}
        resize={resize}
        filler={widths !== null}
      />
      <TableBody>
        {cases.map((c) => (
          <CaseTableRow
            key={c.id}
            testCase={c}
            columnIds={columnIds}
            fields={shownFields}
            under={under}
            typeChip={under && shown.includes('type')}
            pins={pins}
            heldLines={heldLines}
            showSection={showSection}
            fullTitle={dragging === 'title' || layout.isOwn('title')}
            active={c.id === activeId}
            onOpen={() => onOpen(c)}
            selection={
              selection && { on: selection.ids.has(c.id), toggle: () => selection.toggle(c.id) }
            }
            filler={widths !== null}
          />
        ))}
      </TableBody>
    </Table>
  );
}
