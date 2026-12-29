'use client';

import { useEffect } from 'react';

/** While the page covers the app's header and menu, the keyboard cannot reach them. */
export function useCoverApp(covered: boolean): void {
  useEffect(() => {
    if (!covered) return;
    const chrome = [...document.querySelectorAll('[data-app-chrome]')];
    for (const el of chrome) el.setAttribute('inert', '');
    return () => {
      for (const el of chrome) el.removeAttribute('inert');
    };
  }, [covered]);
}
