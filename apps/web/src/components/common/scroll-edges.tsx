'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

/** Room the scrollbars take (px); 0 where they lie over the content. */
const scrollbars = (scroller: HTMLElement) => ({
  beside: Math.max(0, scroller.offsetWidth - scroller.clientWidth),
  below: Math.max(0, scroller.offsetHeight - scroller.clientHeight - scroller.clientTop),
});

/** Heads of pinned table columns, and whole pinned columns of a board. */
const pinnedOn = (side: 'left' | 'right') =>
  `th[data-pin=${side}], [data-board-column][data-pin=${side}]`;

/**
 * How far the pinned columns reach into its scrolling box right now, so a fade starts
 * beside them, and never on the scrollbar at the right. A pinned column that has not reached its
 * place yet does not count.
 */
function pinnedInset(scroller: HTMLElement, side: 'left' | 'right'): number {
  const box = scroller.getBoundingClientRect();
  const start = side === 'right' ? scrollbars(scroller).beside : 0;
  let inset = start;
  scroller.querySelectorAll<HTMLElement>(pinnedOn(side)).forEach((th) => {
    const cell = th.getBoundingClientRect();
    const gap = side === 'left' ? cell.left - box.left : box.right - cell.right;
    if (gap <= start + (parseFloat(th.style[side]) || 0) + 1)
      inset = Math.max(inset, gap + cell.width);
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
 * `data-scroll`) and shades the edge that still has hidden content, so a wide table or tab strip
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

  return (
    <div ref={host} className={cn('relative', className)}>
      {children}
      <Fade side="left" shown={edges.left} inset={edges.leftInset} bottom={edges.bottom} />
      <Fade side="right" shown={edges.right} inset={edges.rightInset} bottom={edges.bottom} />
    </div>
  );
}

/**
 * The shadow at an edge with hidden content, the same as the one of a pinned column in the approved
 * prototype (`6px 0 8px -5px`, 22 % of the text colour). The strip clips a block that lies just
 * outside it, so that only the block's shadow shows.
 */
const SHADOW = {
  left: 'right-full shadow-[6px_0_8px_-5px_color-mix(in_srgb,var(--foreground)_22%,transparent)]',
  right: 'left-full shadow-[-6px_0_8px_-5px_color-mix(in_srgb,var(--foreground)_22%,transparent)]',
} as const;

function Fade({
  side,
  shown,
  inset,
  bottom,
}: {
  side: 'left' | 'right';
  shown: boolean;
  inset: number;
  bottom: number;
}) {
  return (
    <div
      aria-hidden
      data-testid={`scroll-fade-${side}`}
      style={{ [side]: inset, bottom }}
      className={cn(
        'pointer-events-none absolute top-0 z-10 w-2 overflow-hidden transition-opacity duration-150',
        shown ? 'opacity-100' : 'opacity-0',
      )}
    >
      <div className={cn('absolute inset-y-0 w-4', SHADOW[side])} />
    </div>
  );
}
