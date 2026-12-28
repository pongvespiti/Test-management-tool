'use client';

import {
  APP_BOARD_VIEWS,
  type AppBoardFilter,
  type AppBoardView,
  type CatalogMarketStatus,
  type CatalogTraitFilter,
} from '@tmt/shared';
import { useMemo } from 'react';
import { useUrlSearchParams } from '@/hooks/use-url-search-params';
import { useUrlPatch, useUrlTextParam } from '@/hooks/use-url-text-param';
import { catalogFilterOf, catalogFilterParams } from '../../catalog-list-model';

/** Search, quick view and filters of the board, in the address under the names of AC models. */
export function useAppBoardUrlState(statuses: readonly CatalogMarketStatus[]) {
  const [params] = useUrlSearchParams();
  const patch = useUrlPatch();
  const search = useUrlTextParam('q');
  const { text } = search;
  const filter = useMemo<AppBoardFilter>(() => {
    const { markets, marketStatuses, gen } = catalogFilterOf(params, statuses);
    const view = APP_BOARD_VIEWS.find((v) => v === params.get('view')) ?? 'all';
    return { q: text, view, markets, marketStatuses, gen };
  }, [params, statuses, text]);
  return {
    filter,
    setSearch: search.set,
    clearSearch: search.clear,
    setView: (view: AppBoardView) => patch({ view: view === 'all' ? null : view }),
    setFilter: (next: Partial<CatalogTraitFilter>) => patch(catalogFilterParams(next)),
    /** Removes every filter, the quick view and the search. */
    clearFilters: () => {
      search.clear();
      patch({ view: null, market: null, status: null, gen: null });
    },
  };
}

export type AppBoardUrlState = ReturnType<typeof useAppBoardUrlState>;
