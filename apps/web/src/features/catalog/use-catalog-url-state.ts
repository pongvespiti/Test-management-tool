'use client';

import type { CatalogMarketStatus, CatalogModelFilter } from '@tmt/shared';
import { useMemo, useState } from 'react';
import { useDebouncedCallback } from '@/hooks/use-debounce';
import { useUrlSearchParams } from '@/hooks/use-url-search-params';
import {
  catalogFilterOf,
  catalogFilterParams,
  catalogSortOf,
  type CatalogSort,
} from './catalog-list-model';

const TYPING_PAUSE_MS = 300;

/** Filters and sort of the AC model list, kept in the address. */
export function useCatalogUrlState(statuses: readonly CatalogMarketStatus[]) {
  const [params, setParams] = useUrlSearchParams();

  const set = (patch: Record<string, string | null>) =>
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      for (const [key, value] of Object.entries(patch)) {
        if (value) next.set(key, value);
        else next.delete(key);
      }
      return next;
    });

  // The search filters at once; the address follows after a short pause.
  const urlText = params.get('q') ?? '';
  const [text, setText] = useState(urlText);
  const [syncedText, setSyncedText] = useState(urlText);
  if (urlText !== syncedText) {
    setSyncedText(urlText);
    if (text.trim() !== urlText) setText(urlText);
  }
  const commitText = useDebouncedCallback(
    (value: string) => set({ q: value.trim() || null }),
    TYPING_PAUSE_MS,
  );

  const filter = useMemo<CatalogModelFilter>(
    () => ({ ...catalogFilterOf(params, statuses), q: text }),
    [params, statuses, text],
  );
  const sort = useMemo(() => catalogSortOf(params), [params]);

  return {
    filter,
    sort,
    setSearch: (value: string) => {
      setText(value);
      commitText.run(value);
    },
    clearSearch: () => {
      commitText.cancel();
      setText('');
      set({ q: null });
    },
    setFilter: (patch: Partial<Omit<CatalogModelFilter, 'q'>>) => set(catalogFilterParams(patch)),
    setSort: (next: CatalogSort) =>
      set({ sort: next.by, dir: next.dir === 'desc' ? 'desc' : null }),
    /** Removes every filter; the sort stays. */
    clearFilters: () => {
      commitText.cancel();
      setText('');
      set({
        q: null,
        view: null,
        status: null,
        ids: null,
        market: null,
        gen: null,
        retired: null,
      });
    },
  };
}

export type CatalogUrlState = ReturnType<typeof useCatalogUrlState>;
