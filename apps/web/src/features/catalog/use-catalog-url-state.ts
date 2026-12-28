'use client';

import type { CatalogAppChoice, CatalogMarketStatus, CatalogModelFilter } from '@tmt/shared';
import { useMemo } from 'react';
import { useUrlSearchParams } from '@/hooks/use-url-search-params';
import { useUrlPatch, useUrlTextParam } from '@/hooks/use-url-text-param';
import {
  catalogFilterOf,
  catalogFilterParams,
  catalogSortOf,
  type CatalogSort,
} from './catalog-list-model';

type FilterPatch = Partial<Omit<CatalogModelFilter, 'q'>>;

/** Every filter but the search, as it leaves the address. */
const NO_FILTERS = {
  view: null,
  status: null,
  app: null,
  server: null,
  ids: null,
  market: null,
  gen: null,
  retired: null,
};

/** Filters and sort of the AC model list, kept in the address. */
export function useCatalogUrlState(
  statuses: readonly CatalogMarketStatus[],
  appChoices: readonly CatalogAppChoice[],
  serverFeatures: readonly { id: number }[],
) {
  const [params] = useUrlSearchParams();
  const set = useUrlPatch();
  const search = useUrlTextParam('q');
  const { text } = search;
  const filter = useMemo<CatalogModelFilter>(
    () => ({ ...catalogFilterOf(params, statuses, appChoices, serverFeatures), q: text }),
    [params, statuses, appChoices, serverFeatures, text],
  );
  const sort = useMemo(() => catalogSortOf(params), [params]);

  const showOnly = (patch: FilterPatch) => {
    search.clear();
    set({ ...NO_FILTERS, ...catalogFilterParams(patch) });
  };

  return {
    filter,
    sort,
    setSearch: search.set,
    clearSearch: search.clear,
    setFilter: (patch: FilterPatch) => set(catalogFilterParams(patch)),
    setSort: (next: CatalogSort) =>
      set({ sort: next.by, dir: next.dir === 'desc' ? 'desc' : null }),
    /** Removes every filter; the sort stays. */
    clearFilters: () => showOnly({}),
    /** Takes this filter in the place of all others; the sort stays. */
    showOnly,
  };
}

export type CatalogUrlState = ReturnType<typeof useCatalogUrlState>;
