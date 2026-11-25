import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  DeviceLibraryDTO,
  DeviceLibraryInput,
  MapUnlistedInput,
  RenameEnvInput,
  RenameLibraryResultDTO,
  UnlistedValuesDTO,
  UpdatedRunsDTO,
} from '@tmt/shared';
import { api } from './client';
import { qk } from './keys';

/** The device library: typed items in a tree behind the run environment labels. */
export function useDeviceLibrary(projectId: number | null) {
  return useQuery({
    queryKey: qk.deviceLibrary(projectId ?? 0),
    queryFn: () => api.get<DeviceLibraryDTO>(`/projects/${projectId}/device-library`),
    enabled: projectId !== null,
    staleTime: 60_000,
  });
}

export function useSaveDeviceLibrary(projectId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: DeviceLibraryInput) =>
      api.put<DeviceLibraryDTO>(`/projects/${projectId}/device-library`, body),
    onMutate: (body) => {
      const before = qc.getQueryData<DeviceLibraryDTO>(qk.deviceLibrary(projectId));
      qc.setQueryData(qk.deviceLibrary(projectId), body);
      return { before };
    },
    onError: (_e, _b, context) => {
      if (context?.before) qc.setQueryData(qk.deviceLibrary(projectId), context.before);
    },
    onSuccess: async (data) => {
      qc.setQueryData(qk.deviceLibrary(projectId), data);
      await Promise.all([
        qc.invalidateQueries({ queryKey: qk.unlistedValues(projectId) }),
        // Lab devices show model paths from the library (and lose links to removed items).
        qc.invalidateQueries({ queryKey: qk.devices(projectId) }),
      ]);
    },
  });
}

/** Values used in runs that are not in the library. */
export function useUnlistedValues(projectId: number) {
  return useQuery({
    queryKey: qk.unlistedValues(projectId),
    queryFn: () => api.get<UnlistedValuesDTO>(`/projects/${projectId}/device-library/unlisted`),
  });
}

async function afterRunsChanged(qc: ReturnType<typeof useQueryClient>, projectId: number) {
  await Promise.all([
    qc.invalidateQueries({ queryKey: qk.unlistedValues(projectId) }),
    qc.invalidateQueries({ queryKey: qk.runs(projectId) }),
    qc.invalidateQueries({ queryKey: qk.plans(projectId) }),
  ]);
}

/** Changes a value typed in runs into a listed one. */
export function useMapUnlisted(projectId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: MapUnlistedInput) =>
      api.post<UpdatedRunsDTO>(`/projects/${projectId}/device-library/map`, body),
    onSuccess: () => afterRunsChanged(qc, projectId),
  });
}

/** Respells the environment of every run to the library. */
export function useNormalizeRuns(projectId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () =>
      api.post<UpdatedRunsDTO>(`/projects/${projectId}/device-library/normalize-runs`),
    onSuccess: () => afterRunsChanged(qc, projectId),
  });
}

/** Renames a type or a value in the library, every run, the suite templates and saved views. */
export function useRenameEnv(projectId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: RenameEnvInput) =>
      api.post<RenameLibraryResultDTO>(`/projects/${projectId}/device-library/rename`, body),
    onSuccess: async (data) => {
      qc.setQueryData(qk.deviceLibrary(projectId), data.library);
      await Promise.all([
        afterRunsChanged(qc, projectId),
        qc.invalidateQueries({ queryKey: qk.suites(projectId) }),
        qc.invalidateQueries({ queryKey: qk.reports(projectId) }),
        qc.invalidateQueries({ queryKey: qk.devices(projectId) }),
      ]);
    },
  });
}
