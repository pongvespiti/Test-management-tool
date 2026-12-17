'use client';

import { useLayoutEffect, useState, type RefObject } from 'react';

/** Width (px) of the element in `ref`, kept up to date while it is resized; 0 until measured. */
export function useElementWidth(ref: RefObject<HTMLElement | null>): number {
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    // The observer reports once when it starts, then on every size change.
    const observer = new ResizeObserver(() => setWidth(el.clientWidth));
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref]);
  return width;
}
