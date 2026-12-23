'use client';

import type { CatalogMatrixModelDTO } from '@tmt/shared';
import { useCallback, useMemo, useState } from 'react';

/** The ticked models, kept by id while filters hide some of them. */
export function useModelSelection(
  all: readonly CatalogMatrixModelDTO[],
  shown: readonly CatalogMatrixModelDTO[],
) {
  const [ids, setIds] = useState<ReadonlySet<number>>(new Set());
  // A model that is gone (deleted, retired) does not count.
  const selected = useMemo(() => all.filter((m) => ids.has(m.id)), [all, ids]);
  const shownSelected = useMemo(() => shown.filter((m) => ids.has(m.id)).length, [shown, ids]);
  const set = useCallback((changed: readonly number[], on: boolean) => {
    setIds((current) => {
      const next = new Set(current);
      for (const id of changed) {
        if (on) next.add(id);
        else next.delete(id);
      }
      return next;
    });
  }, []);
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
    clear: useCallback(() => setIds(new Set()), []),
  };
}

export type ModelSelection = ReturnType<typeof useModelSelection>;
