'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

/**
 * Wraps a horizontally scrolling area (a `Table`, whose container scrolls, or any child with
 * `data-scroll`) and fades the edge that still has hidden content, so a wide table or tab strip
 * does not look cut off. The fades never take clicks. `ui/table.tsx` uses it for every table.
 */
export function ScrollEdges({ children, className }: { children: ReactNode; className?: string }) {
  const host = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ left: false, right: false });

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
        setEdges((cur) => (cur.left || cur.right ? { left: false, right: false } : cur));
        return;
      }
      const max = scroller.scrollWidth - scroller.clientWidth;
      const next = { left: scroller.scrollLeft > 1, right: scroller.scrollLeft < max - 1 };
      setEdges((cur) => (cur.left === next.left && cur.right === next.right ? cur : next));
    };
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

  const fade = 'pointer-events-none absolute inset-y-0 z-10 w-8 transition-opacity duration-150';
  return (
    <div ref={host} className={cn('relative', className)}>
      {children}
      <div
        aria-hidden
        data-testid="scroll-fade-left"
        className={cn(
          fade,
          'left-0 bg-gradient-to-r from-black/10 to-transparent',
          edges.left ? 'opacity-100' : 'opacity-0',
        )}
      />
      <div
        aria-hidden
        data-testid="scroll-fade-right"
        className={cn(
          fade,
          'right-0 bg-gradient-to-l from-black/10 to-transparent',
          edges.right ? 'opacity-100' : 'opacity-0',
        )}
      />
    </div>
  );
}
