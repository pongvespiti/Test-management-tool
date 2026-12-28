import { useQuery } from '@tanstack/react-query';
import type {
  CatalogServerFeatureDTO,
  CatalogServerSupportDTO,
  CatalogServerValueDTO,
  CreateServerFeatureInput,
  RetireServerFeatureInput,
  SaveServerValuesInput,
  UpdateServerFeatureInput,
} from '@tmt/shared';
import { useCatalogMutation } from './catalog';
import { api } from './client';
import { qk } from './keys';

/** Server features of the catalog and for which classes and markets they are on. */

const LIST = '/catalog/server-features';
const featurePath = (id: number) => `${LIST}/${id}`;

/** Every feature in order, retired ones included. */
export function useServerFeatures(enabled = true) {
  return useQuery({
    queryKey: qk.catalogServerFeatures,
    queryFn: () => api.get<CatalogServerFeatureDTO[]>(LIST),
    enabled,
  });
}

/**
 * The features in use and the stored values of every model; `@tmt/shared` says what they mean.
 * `fresh` = read again when the place opens, also when an answer of a moment ago is there.
 */
export function useServerSupport({ fresh = false } = {}) {
  return useQuery({
    queryKey: qk.catalogServerSupport,
    queryFn: () => api.get<CatalogServerSupportDTO>('/catalog/server-support'),
    refetchOnMount: fresh ? 'always' : true,
  });
}

/** Values of one feature or several, for any classes: all or nothing. */
export function useSaveServerValues() {
  return useCatalogMutation((body: SaveServerValuesInput) =>
    api.put<CatalogServerValueDTO[]>('/catalog/server-enablements', body),
  );
}

export function useCreateServerFeature() {
  return useCatalogMutation((body: CreateServerFeatureInput) =>
    api.post<CatalogServerFeatureDTO>(LIST, body),
  );
}

export function useUpdateServerFeature() {
  return useCatalogMutation(({ id, body }: { id: number; body: UpdateServerFeatureInput }) =>
    api.patch<CatalogServerFeatureDTO>(featurePath(id), body),
  );
}

export function useRetireServerFeature() {
  return useCatalogMutation(({ id, body }: { id: number; body: RetireServerFeatureInput }) =>
    api.post<CatalogServerFeatureDTO>(`${featurePath(id)}/retire`, body),
  );
}

export function useRestoreServerFeature() {
  return useCatalogMutation((id: number) =>
    api.post<CatalogServerFeatureDTO>(`${featurePath(id)}/restore`),
  );
}

export function useDeleteServerFeature() {
  return useCatalogMutation((id: number) => api.delete<void>(featurePath(id)));
}
