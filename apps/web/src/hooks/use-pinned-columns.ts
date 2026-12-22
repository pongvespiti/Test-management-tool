'use client';

import { useEffect, useState } from 'react';
import { storageGet, storageSet } from '@/lib/storage';

/**
 * Columns the person keeps in place while the table scrolls sideways, remembered per browser under
 * `storageKey`. Nothing saved means `defaults`; an empty list is saved too, so "nothing pinned"
 * stays. Starts with the defaults and is restored after mount, so server and client render the same.
 */
export function usePinnedColumns(storageKey: string, defaults: readonly string[]) {
  const [saved, setSaved] = useState<readonly string[] | null>(null);

  useEffect(() => {
    try {
      const value: unknown = JSON.parse(storageGet(storageKey) ?? 'null');
      if (Array.isArray(value)) {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- restore once after mount
        setSaved(value.filter((v): v is string => typeof v === 'string'));
      }
    } catch {
      /* a broken value just means the defaults */
    }
  }, [storageKey]);

  const pinned = saved ?? defaults;
  return {
    /** In the order they were pinned. */
    pinned,
    changed: saved !== null,
    toggle: (id: string) => {
      const next = pinned.includes(id) ? pinned.filter((p) => p !== id) : [...pinned, id];
      setSaved(next);
      storageSet(storageKey, JSON.stringify(next));
    },
    reset: () => {
      setSaved(null);
      storageSet(storageKey, null);
    },
  };
}
