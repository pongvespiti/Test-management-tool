'use client';

import type { CatalogControlPath } from '@tmt/shared';
import { useMemo } from 'react';
import { useUrlSearchParams } from '@/hooks/use-url-search-params';
import { useUrlPatch, useUrlTextParam } from '@/hooks/use-url-text-param';
import { catalogFilterOf, catalogFilterParams } from './catalog-list-model';

/** Filters and view of Function support, kept in the address. */
export function useMatrixUrlState() {
  const [params] = useUrlSearchParams();
  const patch = useUrlPatch();
  const model = useUrlTextParam('q');
  const fn = useUrlTextParam('fq');
  const { markets, ids } = useMemo(() => catalogFilterOf(params, []), [params]);

  return {
    model,
    fn,
    markets,
    ids,
    /** As written in the address; the page knows which groups and paths there are. */
    group: params.get('group'),
    path: params.get('path'),
    setMarkets: (next: string[]) => patch(catalogFilterParams({ markets: next })),
    setIds: (next: string) => patch(catalogFilterParams({ ids: next })),
    setGroup: (next: string | null) => patch({ group: next }),
    setPath: (next: CatalogControlPath) => patch({ path: next }),
    /** Removes every filter; the control path stays. */
    clearFilters: () => {
      model.clear();
      fn.clear();
      patch({ market: null, ids: null, group: null });
    },
  };
}

export type MatrixUrlState = ReturnType<typeof useMatrixUrlState>;
