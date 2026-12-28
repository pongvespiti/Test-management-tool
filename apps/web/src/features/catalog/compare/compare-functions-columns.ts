'use client';

import { defaultRangeExtractor, useVirtualizer } from '@tanstack/react-virtual';
import { useCallback, useRef, useState, type FocusEvent } from 'react';
import { usePinnedCells } from '@/components/common/pinned-cells';
import type { ComparedColumn } from './compare-functions-model';

/** Column ids; the others are the keys of the compared columns. */
export const FUNCTION = 'function';
export const COMPARISON = 'comparison';

/** Widths in px; the compared columns share the room that is left. */
export const FUNCTION_WIDTH = 280;
export const COMPARISON_WIDTH = 200;
const COMPARED_WIDTH = 240;
/** From here on only the columns near the visible part are drawn; so many never fit a screen. */
const MANY = 8;
/** Columns drawn beside the visible ones, so that Tab finds the next heading. */
const OVERSCAN = 2;

/** `aria-colindex` of the first compared column; the function names are column 1. */
const FIRST_INDEX = 2;

/** One `<col>`; `column` null = room for the columns that are not drawn. */
export interface DrawnColumn {
  id: string;
  column: ComparedColumn | null;
  /** Undefined = a share of the room that is left. */
  width?: number;
  /** Place among all columns of the table, counted from 1. */
  index: number;
}

/** The place of a column among those that are compared, from 0. */
export const placeOfColumn = ({ index }: DrawnColumn) => index - FIRST_INDEX;

/**
 * Which compared columns are drawn, and the pins of the table. A group has no limit, and hundreds
 * of columns times all functions would make every switch slow.
 */
export function useCompareColumns(columns: readonly ComparedColumn[]) {
  const table = useRef<HTMLTableElement>(null);
  const many = columns.length > MANY;
  // The column with the focus stays drawn, else scrolling away from its link would lose the focus.
  const [focused, setFocused] = useState<string>();
  const kept = columns.findIndex((c) => c.key === focused);
  // As in the function matrix: nothing of the virtualizer goes to a memoised child.
  // oxlint-disable-next-line react/incompatible-library
  const virtualizer = useVirtualizer({
    enabled: many,
    horizontal: true,
    count: columns.length,
    getScrollElement: () => table.current?.parentElement ?? null,
    estimateSize: () => COMPARED_WIDTH,
    overscan: OVERSCAN,
    paddingStart: FUNCTION_WIDTH,
    paddingEnd: COMPARISON_WIDTH,
    rangeExtractor: (range) => {
      const near = defaultRangeExtractor(range);
      return kept < 0 || near.includes(kept) ? near : [...near, kept].toSorted((a, b) => a - b);
    },
  });
  const items = virtualizer.getVirtualItems();
  const indexes = many ? items.map((item) => item.index) : [...columns.keys()];

  const drawn: DrawnColumn[] = [];
  let next = 0;
  /** Room for the columns from `next` to `end`, which are not drawn. */
  const skipTo = (end: number) => {
    if (end > next)
      drawn.push({
        id: `gap:${next}`,
        column: null,
        width: (end - next) * COMPARED_WIDTH,
        index: next + FIRST_INDEX,
      });
  };
  for (const i of indexes) {
    skipTo(i);
    const column = columns[i]!;
    drawn.push({
      id: column.key,
      column,
      width: many ? COMPARED_WIDTH : undefined,
      index: i + FIRST_INDEX,
    });
    next = i + 1;
  }
  skipTo(columns.length);

  const [attachPins, pins] = usePinnedCells(
    [FUNCTION, ...drawn.map((d) => d.id), COMPARISON],
    [FUNCTION, COMPARISON],
    [COMPARISON],
  );
  const attach = useCallback(
    (node: HTMLTableElement | null) => {
      table.current = node;
      attachPins(node);
    },
    [attachPins],
  );
  const onFocus = useCallback(
    (event: FocusEvent) => {
      const index = event.target.closest('[aria-colindex]')?.getAttribute('aria-colindex');
      setFocused(columns[Number(index) - FIRST_INDEX]?.key);
    },
    [columns],
  );
  return {
    attach,
    /** For the table. */
    onFocus,
    pins,
    drawn,
    /** Number of columns, also those that are not drawn. */
    count: columns.length + 2,
    minWidth: FUNCTION_WIDTH + columns.length * COMPARED_WIDTH + COMPARISON_WIDTH,
  };
}
