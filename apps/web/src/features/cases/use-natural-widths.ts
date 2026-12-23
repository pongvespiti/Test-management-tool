'use client';

import { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import type { ColumnWidths } from '@/hooks/use-column-widths';

/** Marks what a column must have room for on one line: `data-natural="<column id>"`. */
export const NATURAL_ATTRIBUTE = 'data-natural';

const NONE: ColumnWidths = {};

function widest(table: HTMLTableElement): ColumnWidths {
  const widths: Record<string, number> = {};
  table.querySelectorAll<HTMLElement>(`[${NATURAL_ATTRIBUTE}]`).forEach((el) => {
    const id = el.getAttribute(NATURAL_ATTRIBUTE)!;
    widths[id] = Math.max(widths[id] ?? 0, Math.ceil(el.getBoundingClientRect().width));
  });
  return widths;
}

/**
 * Widest ID, type, status and time on the page (px), read after every render of the list. They do
 * not break into lines (the time only with the fields under the title), so they measure the same
 * whatever width their column has now.
 */
export function useNaturalWidths(): [
  attach: (table: HTMLTableElement | null) => void,
  widths: ColumnWidths,
] {
  const [table, setTable] = useState<HTMLTableElement | null>(null);
  const [widths, setWidths] = useState(NONE);
  const attach = useCallback((node: HTMLTableElement | null) => setTable(node), []);
  const measure = useCallback(() => {
    if (!table?.isConnected) return;
    const next = widest(table);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- measures the DOM; equal widths end it
    setWidths((cur) => {
      // What is not drawn now keeps its width: the type has no column with the fields under the
      // title, and forgetting it there would send them back and forth without end.
      const all = { ...cur, ...next };
      const same = Object.keys(all).every((id) => all[id] === cur[id]);
      return same ? cur : all;
    });
  }, [table]);

  useLayoutEffect(measure);
  // The first view may still be drawn in a fallback font.
  useEffect(() => void (document.fonts as FontFaceSet | undefined)?.ready.then(measure), [measure]);

  return [attach, widths];
}
