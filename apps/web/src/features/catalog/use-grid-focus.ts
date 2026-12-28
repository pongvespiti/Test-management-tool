'use client';

import { useLayoutEffect, useRef, useState, type FocusEvent, type KeyboardEvent } from 'react';

const cellOf = (target: EventTarget) => (target as Element).closest<HTMLElement>('[data-row]');

export interface GridPlace {
  row: number;
  col: string;
}

/** Room at the edges of the scroll box that fixed rows and columns take (px). */
export interface GridInset {
  top: number;
  left: number;
}

/**
 * Scrolls the box so that the cell is clear of the fixed rows and columns. A cell that is itself
 * fixed (`data-fixed-row` on its row group, `data-pin` on its column) needs nothing in that
 * direction. `scrollIntoView` cannot tell the two apart.
 */
function reveal(cell: HTMLElement, box: HTMLElement, inset: GridInset) {
  const c = cell.getBoundingClientRect();
  const b = box.getBoundingClientRect();
  if (!cell.closest('[data-fixed-row]')) {
    const above = b.top + inset.top - c.top;
    const below = c.bottom - (b.top + box.clientHeight);
    if (above > 0) box.scrollTop -= above;
    else if (below > 0) box.scrollTop += below;
  }
  if (!cell.closest('[data-pin]')) {
    const before = b.left + inset.left - c.left;
    const after = c.right - (b.left + box.clientWidth);
    if (before > 0) box.scrollLeft -= before;
    else if (after > 0) box.scrollLeft += after;
  }
}

/** Nothing of the cell can be seen: scrolled out of the box, or under its fixed rows and columns. */
export function isScrolledAway(cell: HTMLElement, box: HTMLElement, inset: GridInset): boolean {
  const c = cell.getBoundingClientRect();
  const b = box.getBoundingClientRect();
  const top = cell.closest('[data-fixed-row]') ? 0 : inset.top;
  const left = cell.closest('[data-pin]') ? 0 : inset.left;
  return (
    c.bottom <= b.top + top ||
    c.top >= b.top + box.clientHeight ||
    c.right <= b.left + left ||
    c.left >= b.left + box.clientWidth
  );
}

/**
 * A table of controls as one Tab stop: the arrow keys, Home, End and Page Up/Down move between the
 * cells. Each control carries `data-row` and `data-col` (its place in `rowIds` and `colIds`) and
 * `tabIndex` 0 when it is the active one, else -1. The first row of `rowIds` is the heading row.
 *
 * Rows may be drawn only when they are in view: the caller always draws the active row, so a key
 * press first moves the active cell and the focus follows once its row is there. Rows and columns
 * are remembered by id, so filtering keeps the place; a cell that is gone gives the stop to the
 * first row under the headings, or to the first column after the fixed ones.
 */
export function useGridFocus({
  rowIds,
  colIds,
  start,
  inset,
  page,
  fixedCols = 1,
}: {
  rowIds: readonly number[];
  colIds: readonly string[];
  start: GridPlace | null;
  inset: GridInset;
  /** Rows a Page Up or Page Down skips. */
  page: () => number;
  /** Columns before the ones that scroll; the first Tab stop is after them. */
  fixedCols?: number;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(start);
  const moveFocus = useRef(false);

  const foundRow = rowIds.indexOf(active?.row ?? -1);
  const row = foundRow >= 0 ? foundRow : Math.min(1, rowIds.length - 1);
  const foundCol = colIds.indexOf(active?.col ?? '');
  const col = foundCol >= 0 ? foundCol : Math.min(fixedCols, colIds.length - 1);

  // Without a dependency list: the row of the cell may be drawn a render later.
  useLayoutEffect(() => {
    if (!moveFocus.current) return;
    const cell = box.current?.querySelector<HTMLElement>(`[data-row="${row}"][data-col="${col}"]`);
    if (!cell) return;
    moveFocus.current = false;
    cell.focus({ preventScroll: true });
    reveal(cell, box.current!, inset);
  });

  const onFocus = (event: FocusEvent) => {
    const cell = cellOf(event.target);
    if (!cell) return;
    const next = {
      row: rowIds[Number(cell.dataset.row)]!,
      col: colIds[Number(cell.dataset.col)]!,
    };
    setActive((cur) => (cur?.row === next.row && cur.col === next.col ? cur : next));
    // Reached with Tab. Not with a press: the cell would move away under the pointer.
    if (cell.matches(':focus-visible')) reveal(cell, box.current!, inset);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    const cell = cellOf(event.target);
    if (!cell || event.altKey || event.metaKey || event.shiftKey) return;
    let r = Number(cell.dataset.row);
    let c = Number(cell.dataset.col);
    const lastRow = rowIds.length - 1;
    const lastCol = colIds.length - 1;
    switch (event.key) {
      case 'ArrowUp':
        r -= 1;
        break;
      case 'ArrowDown':
        r += 1;
        break;
      case 'ArrowLeft':
        c -= 1;
        break;
      case 'ArrowRight':
        c += 1;
        break;
      case 'Home':
        c = 0;
        if (event.ctrlKey) {
          r = 0;
          // The headings are always in view; the start of the table is what the keys are for.
          box.current?.scrollTo?.(0, 0);
        }
        break;
      case 'End':
        c = lastCol;
        if (event.ctrlKey) r = lastRow;
        break;
      case 'PageUp':
        // From a model to the headings only with the arrow or Ctrl+Home.
        r = Math.max(Math.min(1, r), r - page());
        break;
      case 'PageDown':
        r += page();
        break;
      default:
        return;
    }
    event.preventDefault();
    moveFocus.current = true;
    // A new object, so that this always renders and the focus is moved.
    setActive({
      row: rowIds[Math.min(lastRow, Math.max(0, r))]!,
      col: colIds[Math.min(lastCol, Math.max(0, c))]!,
    });
  };

  return {
    /** For the scroll box around the table. */
    box,
    row,
    col,
    onFocus,
    onKeyDown,
    /**
     * Puts the focus on the active cell, e.g. after the control that had it is gone, or on the cell
     * of another column in its row.
     */
    focusActive: (colId = colIds[col]!) => {
      moveFocus.current = true;
      setActive({ row: rowIds[row]!, col: colId });
    },
  };
}
