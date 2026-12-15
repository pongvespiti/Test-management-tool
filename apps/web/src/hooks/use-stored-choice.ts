'use client';

import { useEffect, useState } from 'react';
import { storageGet, storageSet } from '@/lib/storage';

/**
 * One choice out of `values`, remembered per browser under `storageKey`. It starts as `fallback`
 * and is restored after mount (server and client render the same); a stored value that is not in
 * `values` any more is ignored. Choosing the fallback clears the stored value.
 */
export function useStoredChoice<T extends string>(
  storageKey: string,
  values: readonly T[],
  fallback: T,
) {
  const [choice, setChoice] = useState<T>(fallback);

  useEffect(() => {
    const saved = storageGet(storageKey);
    const found = values.find((v) => v === saved);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- restore once after mount
    if (found) setChoice(found);
  }, [storageKey, values]);

  return [
    choice,
    (next: T) => {
      setChoice(next);
      storageSet(storageKey, next === fallback ? null : next);
    },
  ] as const;
}
