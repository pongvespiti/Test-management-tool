import { useLayoutEffect, useState, type RefObject } from 'react';

const isCut = (el: HTMLElement) => el.scrollWidth > el.clientWidth;

/** One observer for every watched text: a long list would otherwise create hundreds. */
const watched = new WeakMap<Element, () => void>();
let observer: ResizeObserver | null = null;

function watch(el: HTMLElement, onResize: () => void): () => void {
  if (typeof ResizeObserver === 'undefined') return () => undefined;
  observer ??= new ResizeObserver((entries) => {
    for (const entry of entries) watched.get(entry.target)?.();
  });
  watched.set(el, onResize);
  observer.observe(el);
  return () => {
    watched.delete(el);
    observer?.unobserve(el);
  };
}

/** Whether a one-line text does not fit its box and ends in "…"; follows the width and the text. */
export function useIsCut(ref: RefObject<HTMLElement | null>, text: string): boolean {
  const [cut, setCut] = useState(false);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setCut(isCut(el));
    measure();
    return watch(el, measure);
  }, [ref, text]);
  return cut;
}
