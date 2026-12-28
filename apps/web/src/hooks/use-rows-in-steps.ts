import { startTransition, useEffect, useState } from 'react';

/** Rows that fill a tall screen. */
export const FIRST_ROWS = 40;

/**
 * The rows of a long list that is drawn whole. When many rows come back (a filter is cleared), the
 * first ones are drawn at once and the rest right after, so the page answers without waiting for
 * all of them. It never draws fewer rows than there were: the page would jump.
 */
export function useRowsInSteps<T>(rows: readonly T[]): readonly T[] {
  // Not `useDeferredValue`: the filters are in the address, and the router changes that in a
  // transition, in which React defers nothing.
  const [before, setBefore] = useState(rows);
  useEffect(() => startTransition(() => setBefore(rows)), [rows]);
  return before === rows ? rows : rows.slice(0, Math.max(FIRST_ROWS, before.length));
}
