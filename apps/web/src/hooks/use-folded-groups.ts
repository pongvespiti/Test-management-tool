'use client';

import { useCallback, useState } from 'react';

/** Which groups of a list are folded shut (all start open); the state lives as long as the page. */
export function useFoldedGroups() {
  const [closed, setClosed] = useState<ReadonlySet<string>>(new Set());
  const isOpen = useCallback((key: string) => !closed.has(key), [closed]);
  const toggle = useCallback(
    (key: string) =>
      setClosed((prev) => {
        const next = new Set(prev);
        if (next.has(key)) next.delete(key);
        else next.add(key);
        return next;
      }),
    [],
  );
  return { isOpen, toggle };
}
