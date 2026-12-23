'use client';

import { useCallback, useLayoutEffect, useState } from 'react';

/**
 * Room beyond the need before the fields go back to columns: a scrollbar of the page that comes
 * with one layout and goes with the other must not flip them back and forth. More than the widest
 * scrollbar: 17 px on some systems, and more of these pixels when the browser is zoomed out.
 */
const SPARE = 40;

/** Whole pixels a table may take in its box, with the box's own scrollbar (0 = not measured). */
export function useTableRoom(): [attach: (table: HTMLTableElement | null) => void, room: number] {
  const [table, setTable] = useState<HTMLTableElement | null>(null);
  const [room, setRoom] = useState(0);
  const attach = useCallback((node: HTMLTableElement | null) => setTable(node), []);

  useLayoutEffect(() => {
    const box = table?.parentElement;
    if (!box) return;
    // Rounded down: a part of a pixel too much would let the box scroll.
    const measure = () => setRoom(Math.floor(box.getBoundingClientRect().width));
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(box);
    return () => observer.disconnect();
  }, [table]);

  return [attach, room];
}

/**
 * Whether the custom fields of the case table belong under the title, because their columns do not
 * fit: `needs` is the room the table takes with the columns (`null` = no fields, or a phone, which
 * scrolls sideways). A new need is decided afresh; for the same one they go back to columns only
 * with room to spare.
 */
export function useFieldsUnder(needs: number | null, room: number): boolean {
  const [last, setLast] = useState({ needs, under: false });
  const was = last.needs === needs && last.under;
  const under = needs !== null && room > 0 && room < needs + (was ? SPARE : 0);
  if (last.needs !== needs || last.under !== under) setLast({ needs, under });
  return under;
}
