'use client';

import { useRef, useState } from 'react';

/**
 * Radix returns focus on close only to a `Trigger` element. Our dialogs are mostly controlled
 * (opened from page state, no trigger), so Esc would leave focus on <body>. This remembers the
 * element that had focus when the dialog opened and gives it back when the dialog closes
 * (WCAG 2.4.3), unless the caller already handled `onCloseAutoFocus`.
 */
export function useRestoreFocus(onCloseAutoFocus?: (event: Event) => void) {
  const opener = useRef<HTMLElement | null>(null);
  return {
    remember: (element: HTMLElement | null) => {
      opener.current = element;
    },
    onCloseAutoFocus: (event: Event) => {
      onCloseAutoFocus?.(event);
      const target = opener.current;
      if (event.defaultPrevented || !target?.isConnected || target === document.body) return;
      event.preventDefault();
      target.focus({ preventScroll: true });
    },
  };
}

/** Rendered first inside the dialog content: it mounts on open, before Radix moves focus in. */
export function RememberOpener({ remember }: { remember: (element: HTMLElement | null) => void }) {
  useState(() => {
    const active = typeof document === 'undefined' ? null : document.activeElement;
    remember(active instanceof HTMLElement ? active : null);
    return null;
  });
  return null;
}
