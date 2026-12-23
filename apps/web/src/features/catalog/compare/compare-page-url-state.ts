'use client';

import { useMemo } from 'react';
import { useUrlSearchParams } from '@/hooks/use-url-search-params';
import { useUrlPatch, useUrlTextParam } from '@/hooks/use-url-text-param';
import { idsOf, listParam } from '@/lib/url-lists';
import { catalogFilterOf, catalogFilterParams } from '../catalog-list-model';
import { COMPARE_VIEWS, type CompareFilter } from './compare-units-model';

/** Search, quick view and filters of Compare SW/EEPROM, kept in the address. */
export function useCompareUrlState(knownModels: ReadonlySet<number>) {
  const [params] = useUrlSearchParams();
  const patch = useUrlPatch();
  const search = useUrlTextParam('q');
  const { text } = search;
  const filter = useMemo<CompareFilter>(() => {
    const { markets, ids } = catalogFilterOf(params, []);
    return {
      q: text,
      view: COMPARE_VIEWS.find((v) => v === params.get('view')) ?? 'all',
      // A model that is gone would hide everything without a name that says why.
      models: idsOf(params.get('model')).filter((id) => knownModels.has(id)),
      markets,
      ids,
    };
  }, [params, text, knownModels]);

  return {
    filter,
    setSearch: search.set,
    clearSearch: search.clear,
    setView: (view: CompareFilter['view']) => patch({ view: view === 'all' ? null : view }),
    setModels: (models: readonly number[]) => patch({ model: listParam(models) }),
    setMarkets: (markets: string[]) => patch(catalogFilterParams({ markets })),
    setIds: (ids: string) => patch(catalogFilterParams({ ids })),
    clearFilters: () => {
      search.clear();
      patch({ view: null, model: null, market: null, ids: null });
    },
  };
}

export type CompareUrlState = ReturnType<typeof useCompareUrlState>;
