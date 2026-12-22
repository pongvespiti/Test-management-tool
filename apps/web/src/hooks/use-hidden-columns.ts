'use client';

import { useEffect, useState } from 'react';
import { storageGet, storageSet } from '@/lib/storage';

/**
 * Columns of a table the user chose to hide, remembered per browser under `storageKey`.
 * Hidden state starts empty and is restored after mount, so server and client render the same.
 */
export function useHiddenColumns(storageKey: string) {
  const [hidden, setHidden] = useState<ReadonlySet<string>>(new Set());

  useEffect(() => {
    try {
      const saved: unknown = JSON.parse(storageGet(storageKey) ?? '[]');
      if (Array.isArray(saved)) {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- restore once after mount
        setHidden(new Set(saved.filter((v): v is string => typeof v === 'string')));
      }
    } catch {
      /* a broken value just means nothing is hidden */
    }
  }, [storageKey]);

  const save = (next: ReadonlySet<string>) => {
    setHidden(next);
    storageSet(storageKey, next.size ? JSON.stringify([...next]) : null);
  };

  return {
    hidden,
    toggle: (id: string) => {
      const next = new Set(hidden);
      if (!next.delete(id)) next.add(id);
      save(next);
    },
    /** Several at once, e.g. a whole group. */
    setMany: (ids: readonly string[], hide: boolean) => {
      const next = new Set(hidden);
      for (const id of ids) {
        if (hide) next.add(id);
        else next.delete(id);
      }
      save(next);
    },
    showAll: () => save(new Set()),
  };
}
