import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { AppVersionDTO, CreateAppVersionInput, UpdateAppVersionInput } from '@tmt/shared';
import { api } from './client';
import { qk } from './keys';

/** App versions: one list for all projects, in version order, retired ones included. */

const versionPath = (versionId: number) => `/app-versions/${versionId}`;

export function useAppVersions(enabled = true) {
  return useQuery({
    queryKey: qk.appVersions,
    queryFn: () => api.get<AppVersionDTO[]>('/app-versions'),
    enabled,
  });
}

/**
 * A change to the versions or to the app support of models: models, history, versions and releases
 * refresh. Also after a failure, which means that what the page shows is old.
 */
export function useAppPlanMutation<TInput, TOutput>(
  mutationFn: (input: TInput) => Promise<TOutput>,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSettled: () =>
      Promise.all(
        [qk.catalog, qk.allReleases].map((queryKey) => queryClient.invalidateQueries({ queryKey })),
      ),
  });
}

export function useCreateAppVersion() {
  return useAppPlanMutation((body: CreateAppVersionInput) =>
    api.post<AppVersionDTO>('/app-versions', body),
  );
}

export function useUpdateAppVersion() {
  return useAppPlanMutation(({ id, body }: { id: number; body: UpdateAppVersionInput }) =>
    api.patch<AppVersionDTO>(versionPath(id), body),
  );
}

export function useRetireAppVersion() {
  return useAppPlanMutation((versionId: number) =>
    api.post<AppVersionDTO>(`${versionPath(versionId)}/retire`),
  );
}

export function useRestoreAppVersion() {
  return useAppPlanMutation((versionId: number) =>
    api.post<AppVersionDTO>(`${versionPath(versionId)}/restore`),
  );
}

export function useDeleteAppVersion() {
  return useAppPlanMutation((versionId: number) => api.delete<void>(versionPath(versionId)));
}
