import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  writeCatalogValueFilters,
  writeCatalogValueSort,
  type CatalogBulkSpecResultDTO,
  type CatalogControlPath,
  type CatalogFunctionDTO,
  type CatalogFunctionMatrixDTO,
  type CatalogMatrixModelFilter,
  type CatalogMergePreviewDTO,
  type CatalogModelSpecsDTO,
  type CatalogValueFilter,
  type CatalogValueSort,
  type CreateCatalogFunctionInput,
  type MergeCatalogFunctionInput,
  type UpdateCatalogBulkSpecsInput,
  type UpdateCatalogFunctionInput,
  type UpdateCatalogSpecsInput,
} from '@tmt/shared';
import { useCatalogMutation } from './catalog';
import { api, downloadFile } from './client';
import { exceptUnder, qk } from './keys';

/** Unit functions of the catalog and the declared spec of each model. */

const functionPath = (id: number) => `/catalog/functions/${id}`;
const specsPath = (modelId: number) => `/catalog/models/${modelId}/specs`;

/**
 * Every function, retired ones included. `fresh` reads the list again on opening and whenever the
 * person comes back to the tab: they may have added one in another.
 */
export function useCatalogFunctions({ fresh = false } = {}) {
  return useQuery({
    queryKey: qk.catalogFunctions,
    queryFn: () => api.get<CatalogFunctionDTO[]>('/catalog/functions'),
    ...(fresh && { refetchOnMount: 'always', refetchOnWindowFocus: 'always' }),
  });
}

export function useCatalogModelSpecs(modelId: number) {
  return useQuery({
    queryKey: qk.catalogSpecs(modelId),
    queryFn: () => api.get<CatalogModelSpecsDTO>(specsPath(modelId)),
  });
}

export function useCatalogFunctionMatrix() {
  return useQuery({
    queryKey: qk.catalogFunctionMatrix,
    queryFn: () => api.get<CatalogFunctionMatrixDTO>('/catalog/function-matrix'),
  });
}

/** What Function support shows: filters, order and control path. */
export interface CatalogMatrixView extends CatalogMatrixModelFilter {
  /** Null = every group. */
  groupName: string | null;
  /** Search in the function names. */
  functionQ: string;
  values: readonly CatalogValueFilter[];
  /** Null = by model code. */
  sort: CatalogValueSort | null;
  path: CatalogControlPath;
}

/** Saves the models and functions of the view as a workbook, one sheet per control path. */
export function downloadCatalogFunctionMatrix(view: CatalogMatrixView) {
  return downloadFile(
    '/catalog/function-matrix/export.xlsx',
    {
      q: view.q.trim(),
      markets: view.markets.join(','),
      ids: view.ids,
      group: view.groupName,
      fq: view.functionQ.trim(),
      values: writeCatalogValueFilters(view.values),
      sort: writeCatalogValueSort(view.sort),
      path: view.path,
    },
    'Function support.xlsx',
  );
}

export function useSaveCatalogSpecs(modelId: number) {
  return useCatalogMutation((body: UpdateCatalogSpecsInput) =>
    api.put<CatalogModelSpecsDTO>(specsPath(modelId), body),
  );
}

/** The spec of several models in one save: all cells or none. */
export function useSaveCatalogBulkSpecs() {
  return useCatalogMutation((body: UpdateCatalogBulkSpecsInput) =>
    api.put<CatalogBulkSpecResultDTO>('/catalog/specs', body),
  );
}

export function useCreateCatalogFunction() {
  return useCatalogMutation((body: CreateCatalogFunctionInput) =>
    api.post<CatalogFunctionDTO>('/catalog/functions', body),
  );
}

/** New names, or one step up or down. */
export function useUpdateCatalogFunction() {
  return useCatalogMutation(({ id, body }: { id: number; body: UpdateCatalogFunctionInput }) =>
    api.patch<CatalogFunctionDTO>(functionPath(id), body),
  );
}

export function useRetireCatalogFunction() {
  return useCatalogMutation((id: number) =>
    api.post<CatalogFunctionDTO>(`${functionPath(id)}/retire`),
  );
}

export function useRestoreCatalogFunction() {
  return useCatalogMutation((id: number) =>
    api.post<CatalogFunctionDTO>(`${functionPath(id)}/restore`),
  );
}

export function useDeleteCatalogFunction() {
  return useCatalogMutation((id: number) => api.delete<void>(functionPath(id)));
}

/** What merging the function `fromId` into `targetId` would do; asked anew each time. */
export function useCatalogMergePreview(targetId: number, fromId: number) {
  return useQuery({
    queryKey: qk.catalogMergePreview(targetId, fromId),
    queryFn: () =>
      api.get<CatalogMergePreviewDTO>(`${functionPath(targetId)}/merge-preview`, {
        from: fromId,
      }),
    gcTime: 0,
  });
}

export function useMergeCatalogFunction(targetId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: MergeCatalogFunctionInput) =>
      api.post<CatalogFunctionDTO>(`${functionPath(targetId)}/merge`, body),
    // The duplicate is gone: asking for its preview again would answer 404.
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: qk.catalog,
        predicate: exceptUnder(qk.catalogMergePreviews),
      }),
    // Refused: the values changed meanwhile, the preview included.
    onError: () => queryClient.invalidateQueries({ queryKey: qk.catalog }),
  });
}
