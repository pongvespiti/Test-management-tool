'use client';

import { useEffect, useState } from 'react';
import { storageGet, storageSet } from '@/lib/storage';

export type ColumnWidths = Readonly<Record<string, number>>;

const NONE: ColumnWidths = {};

/** The usable entries of a saved value: a broken one means "automatic" for that column. */
function readWidths(storageKey: string): ColumnWidths {
  try {
    const saved: unknown = JSON.parse(storageGet(storageKey) ?? 'null');
    if (typeof saved !== 'object' || saved === null || Array.isArray(saved)) return NONE;
    return Object.fromEntries(
      Object.entries(saved).filter(
        (e): e is [string, number] => typeof e[1] === 'number' && Number.isFinite(e[1]) && e[1] > 0,
      ),
    );
  } catch {
    return NONE;
  }
}

/**
 * Column widths (px) a person set in a table, remembered per browser under `storageKey`. A column
 * that is not in `widths` is automatic. Columns the table does not show now keep their width. The
 * table clamps the values itself. Restored after mount, so server and client render the same.
 */
export function useColumnWidths(storageKey: string) {
  const [widths, setWidths] = useState<ColumnWidths>(NONE);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- restore once after mount
    setWidths(readWidths(storageKey));
  }, [storageKey]);

  const save = (next: ColumnWidths) => {
    setWidths(next);
    storageSet(storageKey, Object.keys(next).length > 0 ? JSON.stringify(next) : null);
  };

  return {
    widths,
    changed: Object.keys(widths).length > 0,
    /** `null` puts the column back to automatic. */
    setWidth: (id: string, width: number | null) => {
      const { [id]: _old, ...rest } = widths;
      save(width === null ? rest : { ...rest, [id]: width });
    },
    reset: () => save(NONE),
  };
}
