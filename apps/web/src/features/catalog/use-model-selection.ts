'use client';

import type { CatalogMatrixModelDTO } from '@tmt/shared';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { sessionGet, sessionSet } from '@/lib/storage';
import { idsOf, listParam } from '@/lib/url-lists';
import { useAuth } from '@/providers/auth-provider';

type Ids = ReadonlySet<number>;

/** The ticks of one person; null = nobody is signed in, and nothing is read or kept. */
const readTicks = (userId: number | null): { userId: number | null; ids: Ids } => ({
  userId,
  ids: new Set(userId === null ? [] : idsOf(sessionGet(storageKey(userId)))),
});

const storageKey = (userId: number) => `tmt:matrixSelection:${userId}`;

/**
 * The ticked models, kept by id while filters hide some of them, and per person until the browser
 * tab closes: a reload and Back from Compare functions find them again.
 */
export function useModelSelection(
  all: readonly CatalogMatrixModelDTO[],
  shown: readonly CatalogMatrixModelDTO[],
) {
  const userId = useAuth().me?.user.id ?? null;
  const [ticks, setTicks] = useState(() => readTicks(userId));
  // Somebody else signed in while the page is open: their own ticks, not those of the one before.
  if (ticks.userId !== userId) setTicks(readTicks(userId));
  const { ids } = ticks;
  const setIds = useCallback(
    (change: (current: Ids) => Ids) => setTicks((t) => ({ ...t, ids: change(t.ids) })),
    [],
  );
  useEffect(() => {
    if (ticks.userId !== null) sessionSet(storageKey(ticks.userId), listParam([...ticks.ids]));
  }, [ticks]);
  // A model that is gone (deleted, retired) does not count.
  const selected = useMemo(() => all.filter((m) => ids.has(m.id)), [all, ids]);
  const shownSelected = useMemo(() => shown.filter((m) => ids.has(m.id)).length, [shown, ids]);
  const set = useCallback(
    (changed: readonly number[], on: boolean) => {
      setIds((current) => {
        const next = new Set(current);
        for (const id of changed) {
          if (on) next.add(id);
          else next.delete(id);
        }
        return next;
      });
    },
    [setIds],
  );
  const toggle = useCallback((id: number, on: boolean) => set([id], on), [set]);
  return {
    ids,
    selected,
    hidden: selected.length - shownSelected,
    /** The tick box of the heading: about the models shown, "some" also for hidden ones. */
    state:
      shown.length > 0 && shownSelected === shown.length
        ? (true as const)
        : shownSelected > 0
          ? ('indeterminate' as const)
          : false,
    toggle,
    /** Ticks or unticks the models shown; the others stay as they are. */
    toggleShown: useCallback(
      (on: boolean) =>
        set(
          shown.map((m) => m.id),
          on,
        ),
      [set, shown],
    ),
    clear: useCallback(() => setIds(() => new Set()), [setIds]),
  };
}

export type ModelSelection = ReturnType<typeof useModelSelection>;
