'use client';

import type { CatalogMarketStatus, CatalogModelFilter } from '@tmt/shared';
import { useMemo } from 'react';
import { useUrlSearchParams } from '@/hooks/use-url-search-params';
import { useUrlPatch, useUrlTextParam } from '@/hooks/use-url-text-param';
import {
  catalogFilterOf,
  catalogFilterParams,
  catalogSortOf,
  type CatalogSort,
} from './catalog-list-model';

/** Filters and sort of the AC model list, kept in the address. */
export function useCatalogUrlState(statuses: readonly CatalogMarketStatus[]) {
  const [params] = useUrlSearchParams();
  const set = useUrlPatch();
  const search = useUrlTextParam('q');
  const { text } = search;
  const filter = useMemo<CatalogModelFilter>(
    () => ({ ...catalogFilterOf(params, statuses), q: text }),
    [params, statuses, text],
  );
  const sort = useMemo(() => catalogSortOf(params), [params]);

  return {
    filter,
    sort,
    setSearch: search.set,
    clearSearch: search.clear,
    setFilter: (patch: Partial<Omit<CatalogModelFilter, 'q'>>) => set(catalogFilterParams(patch)),
    setSort: (next: CatalogSort) =>
      set({ sort: next.by, dir: next.dir === 'desc' ? 'desc' : null }),
    /** Removes every filter; the sort stays. */
    clearFilters: () => {
      search.clear();
      set({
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
