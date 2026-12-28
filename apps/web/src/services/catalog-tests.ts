import { keepPreviousData, useQuery } from '@tanstack/react-query';
import type {
  CatalogCompareDTO,
  CatalogModelRunDTO,
  ListCatalogModelRunsQuery,
  Paged,
} from '@tmt/shared';
import { api } from './client';
import { qk } from './keys';

/**
 * What runs tested on the units of the catalog. Results and completed plans change it without a
 * change of the catalog, so it is read again whenever its place opens.
 */

export type CatalogModelRunsParams = Partial<ListCatalogModelRunsQuery>;

/** The earlier tests of every class in use, and the IDs that wait for approval. */
export function useCatalogCompare() {
  return useQuery({
    queryKey: qk.catalogCompare,
    queryFn: () => api.get<CatalogCompareDTO>('/catalog/compare'),
    refetchOnMount: 'always',
  });
}

/** A page of the runs that name a class of the model. Undefined `params` = not known yet. */
export function useCatalogModelRuns(modelId: number, params: CatalogModelRunsParams | undefined) {
  return useQuery({
    queryKey: qk.catalogModelRuns(modelId, params ?? {}),
    queryFn: () =>
      api.get<Paged<CatalogModelRunDTO>>(`/catalog/models/${modelId}/runs`, { ...params }),
    placeholderData: keepPreviousData,
    enabled: params !== undefined,
    refetchOnMount: 'always',
  });
}
