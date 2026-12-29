'use client';

import { useEffect, useLayoutEffect, type KeyboardEvent, type RefObject } from 'react';

const ROW = '[data-row]';

const rowsIn = (root: HTMLElement | null) => [...(root?.querySelectorAll<HTMLElement>(ROW) ?? [])];

const levelOf = (row: HTMLElement) => Number(row.getAttribute('aria-level'));

const press = (row: HTMLElement, what: 'fold' | 'tick') =>
  row.querySelector<HTMLElement>(`[data-${what}]`)?.click();

export function focusRow(row: HTMLElement | undefined) {
  if (!row) return;
  for (const other of rowsIn(row.closest<HTMLElement>('[role="treegrid"]'))) other.tabIndex = -1;
  row.tabIndex = 0;
  row.focus();
}

/** The first run still without a tester, else the first row (where focus goes after Undo). */
export function focusFreeRow(root: HTMLElement | null) {
  const rows = rowsIn(root);
  const row = rows.find((r) => r.hasAttribute('data-free')) ?? rows[0];
  if (row) focusRow(row);
  else root?.focus();
}

/** Up / Down move, Left / Right fold and open, Space ticks. Keys on a control keep their meaning. */
function moveOn(rows: HTMLElement[], row: HTMLElement, key: string): boolean {
  const i = rows.indexOf(row);
  const expanded = row.getAttribute('aria-expanded');
  if (key === 'ArrowDown') focusRow(rows[i + 1]);
  else if (key === 'ArrowUp') focusRow(rows[i - 1]);
  else if (key === 'ArrowRight') {
    if (expanded === 'false') press(row, 'fold');
    else focusRow(rows[i + 1]);
  } else if (key === 'ArrowLeft') {
    if (expanded === 'true') press(row, 'fold');
    else focusRow(rows.slice(0, i).findLast((r) => levelOf(r) < levelOf(row)));
  } else if (key === ' ') press(row, 'tick');
  else return false;
  return true;
}

/** The keys of the list as a tree grid. One row is in the Tab order. */
export function useTreeKeys(
  ref: RefObject<HTMLElement | null>,
  { onFind, onEscape }: { onFind: () => void; onEscape: () => void },
) {
  useLayoutEffect(() => {
    const rows = rowsIn(ref.current);
    const current = rows.find((r) => r.tabIndex === 0) ?? rows[0];
    for (const row of rows) row.tabIndex = row === current ? 0 : -1;
  });
  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    // Rows that load later must be given their place too.
    const watch = new MutationObserver(() => {
      const rows = rowsIn(root);
      if (!rows.some((r) => r.tabIndex === 0) && rows[0]) rows[0].tabIndex = 0;
    });
    watch.observe(root, { childList: true, subtree: true });
    return () => watch.disconnect();
  }, [ref]);
  return (event: KeyboardEvent<HTMLElement>) => {
    const target = event.target as HTMLElement;
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key === 'Escape') onEscape();
    // The physical key, so that it also works on a Thai keyboard layout.
    else if (event.code === 'KeyG') onFind();
    else if (!target.matches(ROW) || !moveOn(rowsIn(ref.current), target, event.key)) return;
    event.preventDefault();
  };
}
