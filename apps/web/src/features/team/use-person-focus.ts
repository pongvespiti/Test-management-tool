'use client';

import { useEffect, type RefObject } from 'react';

/**
 * Opening a person replaces the table, and going back replaces the person: whatever had the focus
 * is gone. It goes to "Everybody", or back to the name in the table, not to the top of the page.
 */
export function usePersonFocus(
  listRef: RefObject<HTMLElement | null>,
  { last, opened, table }: { last: number | undefined; opened: number | undefined; table: boolean },
) {
  useEffect(() => {
    if (last === undefined) return;
    const active = document.activeElement;
    if (active && active !== document.body && !active.matches(':disabled')) return;
    const selector = table ? `[data-person="${last}"] button` : opened ? '[data-back]' : null;
    if (selector) listRef.current?.querySelector<HTMLElement>(selector)?.focus();
  }, [listRef, last, opened, table]);
}
