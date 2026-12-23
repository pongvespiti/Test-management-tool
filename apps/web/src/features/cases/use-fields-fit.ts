'use client';

import { useCallback, useLayoutEffect, useState } from 'react';

/**
 * Room beyond the measured need before the fields go back to columns: a scrollbar of the page that
 * comes with one layout and goes with the other must not flip them back and forth.
 */
const SPARE = 16;

/** What was measured when the field columns did not fit. */
interface Overflow {
  key: string;
  /** Width the table needed with the field columns, in px. */
  needs: number;
}

/**
 * Whether the custom fields of the case table fit as columns. They are tried as columns first; when
 * the table is then wider than its box, they go under the title until the box is wide enough again.
 * `key` names what was measured (columns, cases, language): a new one is tried afresh.
 * Returns the `ref` of the table and whether the fields belong under the title.
 */
export function useFieldsFit(
  hasFields: boolean,
  key: string,
): [attach: (table: HTMLTableElement | null) => void, under: boolean] {
  const [table, setTable] = useState<HTMLTableElement | null>(null);
  const [overflow, setOverflow] = useState<Overflow | null>(null);
  const attach = useCallback((node: HTMLTableElement | null) => setTable(node), []);
  const needs = overflow?.key === key ? overflow.needs : null;

  useLayoutEffect(() => {
    const box = table?.parentElement;
    if (!hasFields || !table || !box) return;
    const measure = () => {
      // The box with its scrollbar, so that the scrollbar coming and going changes nothing.
      const room = box.offsetWidth;
      if (needs === null) {
        if (table.offsetWidth > room + 1) setOverflow({ key, needs: table.offsetWidth });
      } else if (room >= needs + SPARE) setOverflow(null);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(box);
    observer.observe(table);
    return () => observer.disconnect();
  }, [hasFields, key, needs, table]);

  return [attach, hasFields && needs !== null];
}
