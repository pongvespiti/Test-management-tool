'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

/** Room the scrollbars take (px); 0 where they lie over the content. */
const scrollbars = (scroller: HTMLElement) => ({
  beside: Math.max(0, scroller.offsetWidth - scroller.clientWidth),
  below: Math.max(0, scroller.offsetHeight - scroller.clientHeight - scroller.clientTop),
});

/**
 * How far the pinned columns of a table reach into its scrolling box right now, so a fade starts
 * beside them, and never on the scrollbar at the right. A pinned column that has not reached its
 * place yet does not count.
 */
function pinnedInset(scroller: HTMLElement, side: 'left' | 'right'): number {
  const box = scroller.getBoundingClientRect();
  const start = side === 'right' ? scrollbars(scroller).beside : 0;
  let inset = start;
  scroller.querySelectorAll<HTMLElement>(`th[data-pin=${side}]`).forEach((th) => {
    const cell = th.getBoundingClientRect();
    const gap = side === 'left' ? cell.left - box.left : box.right - cell.right;
    if (gap <= start + parseFloat(th.style[side]) + 1) inset = Math.max(inset, gap + cell.width);
  });
  return Math.round(inset);
}

const NO_EDGES = { left: false, right: false, leftInset: 0, rightInset: 0, bottom: 0 };
type Edges = typeof NO_EDGES;
const sameEdges = (a: Edges, b: Edges) =>
  a.left === b.left &&
  a.right === b.right &&
  a.leftInset === b.leftInset &&
  a.rightInset === b.rightInset &&
  a.bottom === b.bottom;

/**
 * Wraps a horizontally scrolling area (a `Table`, whose container scrolls, or any child with
 * `data-scroll`) and fades the edge that still has hidden content, so a wide table or tab strip
 * does not look cut off. The fades never take clicks and leave pinned columns (`usePinnedCells`)
 * and the scrollbars clear. `ui/table.tsx` uses it for every table.
 */
export function ScrollEdges({ children, className }: { children: ReactNode; className?: string }) {
  const host = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState(NO_EDGES);
  const refresh = useRef<(() => void) | null>(null);

  useEffect(() => {
    const root = host.current;
    if (!root) return;
    const scroller = root.querySelector<HTMLElement>(
      '[data-slot=scroll-area-viewport],[data-slot=table-container],[data-scroll]',
    );
    if (!scroller) return;
    const update = () => {
      // A scroller that does not clip (the plan table's own ScrollArea scrolls instead) has no edge.
      if (getComputedStyle(scroller).overflowX === 'visible') {
        setEdges((cur) => (sameEdges(cur, NO_EDGES) ? cur : NO_EDGES));
        return;
      }
      const max = scroller.scrollWidth - scroller.clientWidth;
      const next = {
        left: scroller.scrollLeft > 1,
        right: scroller.scrollLeft < max - 1,
        leftInset: pinnedInset(scroller, 'left'),
        rightInset: pinnedInset(scroller, 'right'),
        bottom: scrollbars(scroller).below,
      };
      setEdges((cur) => (sameEdges(cur, next) ? cur : next));
    };
    refresh.current = update;
    update();
    scroller.addEventListener('scroll', update, { passive: true });
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(update);
    observer?.observe(scroller);
    if (scroller.firstElementChild) observer?.observe(scroller.firstElementChild);
    return () => {
      scroller.removeEventListener('scroll', update);
      observer?.disconnect();
    };
  }, []);

  // Pinning a column changes no size, so the observer does not see it.
  useEffect(() => refresh.current?.());

  const fade = 'pointer-events-none absolute top-0 z-10 w-8 transition-opacity duration-150';
  return (
    <div ref={host} className={cn('relative', className)}>
      {children}
      <div
        aria-hidden
        data-testid="scroll-fade-left"
        style={{ left: edges.leftInset, bottom: edges.bottom }}
        className={cn(
          fade,
          'bg-gradient-to-r from-black/10 to-transparent',
          edges.left ? 'opacity-100' : 'opacity-0',
        )}
      />
      <div
        aria-hidden
        data-testid="scroll-fade-right"
        style={{ right: edges.rightInset, bottom: edges.bottom }}
        className={cn(
          fade,
          'bg-gradient-to-l from-black/10 to-transparent',
          edges.right ? 'opacity-100' : 'opacity-0',
        )}
      />
    </div>
  );
}
