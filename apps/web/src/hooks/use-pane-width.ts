'use client';

import { useEffect, useState } from 'react';
import { storageGet, storageSet } from '@/lib/storage';

/** Width limits (px) and arrow-key step of a pane the user can drag wider or narrower. */
export interface PaneLimits {
  min: number;
  max: number;
  initial: number;
  step: number;
}

export const clampPane = (value: number, { min, max }: PaneLimits) =>
  Math.min(max, Math.max(min, value));

/**
 * Width of a resizable pane, remembered per browser under `storageKey`. It starts at
 * `limits.initial` and is restored after mount (server and client render the same).
 */
export function usePaneWidth(storageKey: string, limits: PaneLimits) {
  const [width, setWidth] = useState(limits.initial);

  useEffect(() => {
    const saved = Number(storageGet(storageKey));
    // eslint-disable-next-line react-hooks/set-state-in-effect -- restore once after mount
    if (Number.isFinite(saved) && saved > 0) setWidth(clampPane(saved, limits));
  }, [storageKey, limits]);

  const change = (next: number) => {
    const value = clampPane(Math.round(next), limits);
    setWidth(value);
    storageSet(storageKey, value === limits.initial ? null : String(value));
  };
  return [width, change] as const;
}
