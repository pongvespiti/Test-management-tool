'use client';

import { useCallback, useState } from 'react';
import { sessionGet, sessionSet } from '@/lib/storage';

/**
 * Which groups of the list are open, kept until the browser tab closes. The whole list starts
 * folded (`topics`, `suites`, `done` = what was opened); a filtered list starts open (`closed` =
 * topics that were folded). The two are kept apart so that a view does not change the other.
 */
export interface OpenState {
  topics: string[];
  suites: number[];
  done: number[];
  closed: string[];
}

const EMPTY: OpenState = { topics: [], suites: [], done: [], closed: [] };

function read(key: string): OpenState {
  try {
    return { ...EMPTY, ...(JSON.parse(sessionGet(key) ?? '{}') as Partial<OpenState>) };
  } catch {
    return EMPTY;
  }
}

export function toggled<T>(list: readonly T[], value: T): T[] {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
}

export function useTeamOpen(projectId: number) {
  const key = `tmt:teamOpen:${projectId}`;
  const [open, setOpen] = useState(() => read(key));
  const change = useCallback(
    (next: (prev: OpenState) => Partial<OpenState>) =>
      setOpen((prev) => {
        const out = { ...prev, ...next(prev) };
        sessionSet(key, JSON.stringify(out));
        return out;
      }),
    [key],
  );
  return [open, change] as const;
}
