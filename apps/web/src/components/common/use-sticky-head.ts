'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { captureRow, restoreRow, scrollToFirstColumn, type RowAnchor } from './keep-row-in-view';

/**
 * How a table keeps its header: `page` = the table fits, its box does not clip and the header
 * sticks under the app header (61 px) while the page scrolls; `box` = the table is wider than its
 * box, which then scrolls both ways within the screen's height with the header at its top.
 */
export type StickyHeadMode = 'page' | 'box';

/** The line under the header is its own, since a row's border does not travel with it. */
const HEAD =
  "lg:[&_thead]:sticky lg:[&_thead]:z-[2] lg:[&_thead]:after:pointer-events-none lg:[&_thead]:after:absolute lg:[&_thead]:after:inset-x-0 lg:[&_thead]:after:bottom-0 lg:[&_thead]:after:z-[2] lg:[&_thead]:after:h-px lg:[&_thead]:after:bg-border lg:[&_thead]:after:content-['']";

/** Classes of the table's box. Below `lg` nothing changes. */
export const STICKY_HEAD: Record<StickyHeadMode, string> = {
  page: `${HEAD} lg:overflow-visible lg:[&_thead]:top-[61px]`,
  box: `${HEAD} lg:max-h-[max(360px,calc(100dvh-170px))] lg:overflow-auto lg:[&_thead]:top-0`,
};

/** Scrolls back a focused row or control that the browser left under the header. */
function revealBelowHead(table: HTMLTableElement, target: HTMLElement) {
  const head = table.tHead;
  const box = table.parentElement;
  if (!head || !box || head.contains(target) || !target.matches(':focus-visible')) return;
  // The browser's own scroll to the focused element comes after the focus event.
  requestAnimationFrame(() => {
    const hidden = head.getBoundingClientRect().bottom - target.getBoundingClientRect().top;
    if (hidden <= 0) return;
    if (box.scrollHeight > box.clientHeight + 1 && box.scrollTop > 0) box.scrollTop -= hidden;
    else window.scrollBy(0, -hidden);
  });
}

/**
 * Keeps a table's header in view. Returns the `ref` of the `<table>` and which way its box must be
 * styled (`null` when off). The choice compares the table with the box including a scrollbar, so
 * that it cannot flip back and forth. With `keepRow` a flip leaves the same row under the header,
 * for a table whose own width changes while it is read (dragged columns).
 */
export function useStickyHead(
  on: boolean,
  keepRow = false,
): [attach: (table: HTMLTableElement | null) => void, mode: StickyHeadMode | null] {
  const [table, setTable] = useState<HTMLTableElement | null>(null);
  const [mode, setMode] = useState<StickyHeadMode>('page');
  const shown = useRef<StickyHeadMode>('page');
  const anchor = useRef<RowAnchor | null>(null);
  // A table without a sticky header keeps no element, so it never renders again for this.
  const attach = useCallback((node: HTMLTableElement | null) => setTable(on ? node : null), [on]);

  useLayoutEffect(() => {
    const box = table?.parentElement;
    if (!on || !table || !box) return;
    const measure = () => {
      const next = table.offsetWidth > box.offsetWidth + 1 ? 'box' : 'page';
      if (next === shown.current) return;
      shown.current = next;
      if (keepRow) anchor.current = captureRow(table);
      setMode(next);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(box);
    observer.observe(table);
    return () => observer.disconnect();
  }, [on, keepRow, table]);

  useLayoutEffect(() => {
    if (table && mode === 'box') scrollToFirstColumn(table);
    if (table && anchor.current) restoreRow(table, anchor.current);
    anchor.current = null;
  }, [mode, table]);

  useEffect(() => {
    if (!on || !table) return;
    const onFocus = (e: FocusEvent) => {
      if (e.target instanceof HTMLElement) revealBelowHead(table, e.target);
    };
    table.addEventListener('focusin', onFocus);
    return () => table.removeEventListener('focusin', onFocus);
  }, [on, table]);

  return [attach, on ? mode : null];
}
