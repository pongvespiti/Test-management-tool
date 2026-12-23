'use client';

import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import type { ColumnResize } from '@/components/common/column-resizer';
import { captureRow, restoreRow, type RowAnchor } from '@/components/common/keep-row-in-view';
import { widthLimits } from './case-column-widths';
import type { CaseTableLayout } from './case-columns';

/** Id on the `<col>` of a column, so that a drag finds it. */
export const COL_ATTRIBUTE = 'data-column';

/**
 * Changing the column widths of the case table. While the pointer drags, only the `<col>` changes
 * (no render of all rows); the width is kept at the end. The case under the header stays in view
 * whatever the new widths do to the height of the rows above it.
 */
export function useColumnDrag({ widths, hold, setWidth, stepWidth, settle }: CaseTableLayout) {
  const table = useRef<HTMLTableElement | null>(null);
  const anchor = useRef<RowAnchor | null>(null);
  const active = useRef(false);
  const [dragging, setDragging] = useState<string | null>(null);
  const attach = useCallback((node: HTMLTableElement | null) => {
    table.current = node;
  }, []);

  const keepRow = () => {
    if (table.current) anchor.current ??= captureRow(table.current);
  };
  const restore = () => {
    if (table.current && anchor.current) restoreRow(table.current, anchor.current);
  };
  // After every render of a change: a title shown in full, the fields moved under it or back.
  useLayoutEffect(() => {
    if (!anchor.current) return;
    restore();
    if (!active.current) anchor.current = null;
  });

  const show = (id: string, width: number) => {
    const cols = [...(table.current?.querySelectorAll<HTMLElement>('col') ?? [])];
    const col = cols.find((c) => c.getAttribute(COL_ATTRIBUTE) === id);
    if (col) col.style.width = `${width}px`;
    restore();
  };

  const resize = (id: string): ColumnResize | null => {
    const width = widths?.[id];
    if (width === undefined) return null;
    return {
      width,
      ...widthLimits(id),
      onDrag: (next) => {
        if (!active.current && table.current) {
          active.current = true;
          keepRow();
          // Narrower than its scrolled box, the table would slide away from the pointer.
          table.current.style.minWidth = `${table.current.offsetWidth}px`;
          hold();
          setDragging(id);
        }
        show(id, next);
      },
      onDragEnd: (next) => {
        active.current = false;
        if (table.current) table.current.style.minWidth = '';
        setDragging(null);
        if (next === null) {
          show(id, width);
          settle();
        } else setWidth(id, next);
      },
      onStep: (next) => {
        keepRow();
        stepWidth(id, next);
      },
      onAuto: () => {
        keepRow();
        setWidth(id, null);
      },
      onLeave: settle,
    };
  };

  return { attach, dragging, resize };
}
