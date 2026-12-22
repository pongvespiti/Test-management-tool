'use client';

import { useState, type FocusEvent, type KeyboardEvent } from 'react';

/** Rows a Page Up or Page Down skips. */
const PAGE = 10;

const cellOf = (target: EventTarget) => (target as Element).closest<HTMLElement>('[data-row]');

/**
 * A table of controls as one Tab stop: the arrow keys, Home, End and Page Up/Down move between the
 * cells. Each control carries `data-row`, `data-col` and `tabIndex` from `tabIndexOf`. Rows and
 * columns are remembered by id, so filtering keeps the place; a cell that is gone gives the stop to
 * the first row, or to the first column after the fixed one.
 */
export function useGridFocus(rowIds: readonly number[], colIds: readonly number[]) {
  const [active, setActive] = useState<{ row: number; col: number } | null>(null);
  const row = Math.max(0, rowIds.indexOf(active?.row ?? -1));
  const found = colIds.indexOf(active?.col ?? -1);
  const col = found >= 0 ? found : Math.min(1, colIds.length - 1);

  const onFocus = (event: FocusEvent) => {
    const cell = cellOf(event.target);
    if (!cell) return;
    const next = {
      row: rowIds[Number(cell.dataset.row)]!,
      col: colIds[Number(cell.dataset.col)]!,
    };
    setActive(next);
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
        if (event.ctrlKey) r = 0;
        break;
      case 'End':
        c = lastCol;
        if (event.ctrlKey) r = lastRow;
        break;
      case 'PageUp':
        r -= PAGE;
        break;
      case 'PageDown':
        r += PAGE;
        break;
      default:
        return;
    }
    event.preventDefault();
    // The header row is as tall as its longest name, so its height is read, not assumed.
    const table = event.currentTarget;
    const head = table.querySelector('thead');
    if (head && table.parentElement)
      table.parentElement.style.scrollPaddingTop = `${head.offsetHeight}px`;
    const next = event.currentTarget.querySelector<HTMLElement>(
      `[data-row="${Math.min(lastRow, Math.max(0, r))}"][data-col="${Math.min(lastCol, Math.max(0, c))}"]`,
    );
    next?.focus();
    // Clear of the fixed row and column (`scroll-padding` of the box).
    next?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  };

  return {
    onFocus,
    onKeyDown,
    cellProps: (rowIndex: number, colIndex: number) => ({
      'data-row': rowIndex,
      'data-col': colIndex,
      tabIndex: rowIndex === row && colIndex === col ? 0 : -1,
    }),
  };
}
