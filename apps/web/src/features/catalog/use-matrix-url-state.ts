'use client';

import {
  CATALOG_SPEC_VALUES,
  readCatalogValueFilters,
  readCatalogValueSort,
  setCatalogValueFilter,
  writeCatalogValueFilters,
  writeCatalogValueSort,
  type CatalogControlPath,
  type CatalogSpecValue,
  type CatalogValueFilter,
  type CatalogValueSort,
} from '@tmt/shared';
import { useMemo } from 'react';
import { useUrlSearchParams } from '@/hooks/use-url-search-params';
import { useUrlPatch, useUrlTextParam } from '@/hooks/use-url-text-param';
import { catalogFilterOf, catalogFilterParams } from './catalog-list-model';
import { valuesFor } from './matrix-rows';

/** Filters, order and control path of Function support, kept in the address. */
export function useMatrixUrlState() {
  const [params, setParams] = useUrlSearchParams();
  const patch = useUrlPatch();
  const model = useUrlTextParam('q');
  const fn = useUrlTextParam('fq');
  const { markets, ids } = useMemo(() => catalogFilterOf(params, []), [params]);
  const values = useMemo(() => readCatalogValueFilters(params.get('values')), [params]);
  const sort = useMemo(() => readCatalogValueSort(params.get('sort')), [params]);

  const version = Number(params.get('version'));

  return {
    model,
    fn,
    markets,
    ids,
    /** As written in the address; the page knows which groups, paths and functions there are. */
    group: params.get('group'),
    path: params.get('path'),
    values,
    sort,
    /** Id of the app version the server columns look at; the page knows which there are. */
    versionId: Number.isSafeInteger(version) && version > 0 ? version : null,
    setMarkets: (next: string[]) => patch(catalogFilterParams({ markets: next })),
    setIds: (next: string) => patch(catalogFilterParams({ ids: next })),
    setGroup: (next: string | null) => patch({ group: next }),
    setVersion: (next: number | null) => patch({ version: next === null ? null : String(next) }),
    setPath: (next: CatalogControlPath) => patch({ path: next }),
    /** Without values the filter of that function goes. */
    setValues: (next: CatalogValueFilter) =>
      patch({ values: writeCatalogValueFilters(setCatalogValueFilter(values, next)) }),
    /** Reads the address itself: two quick ticks come before the page has drawn the first. */
    toggleValue: (functionId: number, controlPath: CatalogControlPath, value: CatalogSpecValue) =>
      setParams((prev) => {
        const filters = readCatalogValueFilters(prev.get('values'));
        const now = valuesFor(filters, functionId, controlPath);
        const text = writeCatalogValueFilters(
          setCatalogValueFilter(filters, {
            functionId,
            controlPath,
            values: CATALOG_SPEC_VALUES.filter((v) => (v === value) !== now.includes(v)),
          }),
        );
        const next = new URLSearchParams(prev);
        if (text) next.set('values', text);
        else next.delete('values');
        return next;
      }),
    setSort: (next: CatalogValueSort | null) => patch({ sort: writeCatalogValueSort(next) }),
    /** Removes every filter and the order; the control path stays. */
    clearFilters: () => {
      model.clear();
      fn.clear();
      patch({ market: null, ids: null, group: null, values: null, sort: null, version: null });
    },
  };
}

export type MatrixUrlState = ReturnType<typeof useMatrixUrlState>;
