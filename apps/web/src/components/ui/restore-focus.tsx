'use client';

import { useRef, useState } from 'react';

/**
 * Radix returns focus on close only to a `Trigger` element. Our dialogs are mostly controlled
 * (opened from page state, no trigger), so Esc would leave focus on <body>. This remembers the
 * element that had focus when the dialog opened and gives it back when the dialog closes
 * (WCAG 2.4.3), unless the caller already handled `onCloseAutoFocus`. When that element is gone,
 * the focus stays where it is by then, else the <main> of the page gets it.
 */
export function useRestoreFocus(onCloseAutoFocus?: (event: Event) => void) {
  const opener = useRef<HTMLElement | null>(null);
  return {
    remember: (element: HTMLElement | null) => {
      opener.current = element;
    },
    onCloseAutoFocus: (event: Event) => {
      onCloseAutoFocus?.(event);
      const known = opener.current;
      if (event.defaultPrevented || !known || known === document.body) return;
      // A question over a dialog closes after that dialog gave the focus back: leave it there.
      if (!known.isConnected && document.activeElement !== document.body)
        return event.preventDefault();
      // The row that opened the dialog may be gone (deleted, retired): then the page content.
      const target = known.isConnected ? known : document.querySelector('main');
      if (!target) return;
      event.preventDefault();
      target.focus({ preventScroll: true });
    },
  };
}

/**
 * A menu item is gone when the dialog it opened closes, so the button of its menu is remembered
 * instead (Radix names that button in `aria-labelledby`; for a submenu it is again a menu item).
 */
function lastingOpener(element: HTMLElement): HTMLElement {
  const trigger = document.getElementById(
    element.closest('[role="menu"]')?.getAttribute('aria-labelledby') ?? '',
  );
  return trigger ? lastingOpener(trigger) : element;
}

/** Rendered first inside the dialog content: it mounts on open, before Radix moves focus in. */
export function RememberOpener({ remember }: { remember: (element: HTMLElement | null) => void }) {
  useState(() => {
    const active = typeof document === 'undefined' ? null : document.activeElement;
    remember(active instanceof HTMLElement ? lastingOpener(active) : null);
    return null;
  });
  return null;
}
