/** Case sets: named, reusable selections of the cases of one suite. */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { z } from 'zod';
import type {
  CaseSetDetailDTO,
  CaseSetDTO,
  createCaseSetSchema,
  updateCaseSetSchema,
} from '@tmt/shared';
import { api } from './client';
import { qk } from './keys';

export type CreateCaseSetBody = z.input<typeof createCaseSetSchema>;
export type UpdateCaseSetBody = z.input<typeof updateCaseSetSchema>;

/** Sets of the project, or of one suite (`suiteId`). */
export function useCaseSets(projectId: number, suiteId: number | null = null, enabled = true) {
  return useQuery({
    queryKey: qk.caseSetList(projectId, suiteId),
    queryFn: () =>
      api.get<CaseSetDTO[]>(`/projects/${projectId}/case-sets`, { suiteId: suiteId ?? undefined }),
    enabled,
    staleTime: 15_000,
  });
}

export function useCaseSet(projectId: number, caseSetId: number | null) {
  return useQuery({
    queryKey: qk.caseSet(projectId, caseSetId ?? 0),
    queryFn: () => api.get<CaseSetDetailDTO>(`/projects/${projectId}/case-sets/${caseSetId}`),
    enabled: caseSetId !== null && caseSetId > 0,
  });
}

function useInvalidateCaseSets(projectId: number) {
  const qc = useQueryClient();
  // Lists and details share the `['case-sets', projectId]` prefix.
  return () => void qc.invalidateQueries({ queryKey: qk.caseSets(projectId) });
}

export function useCreateCaseSet(projectId: number) {
  const invalidate = useInvalidateCaseSets(projectId);
  return useMutation({
    mutationFn: (body: CreateCaseSetBody) =>
      api.post<CaseSetDTO>(`/projects/${projectId}/case-sets`, body),
    onSuccess: invalidate,
  });
}

export function useUpdateCaseSet(projectId: number) {
  const invalidate = useInvalidateCaseSets(projectId);
  return useMutation({
    mutationFn: ({ id, ...body }: UpdateCaseSetBody & { id: number }) =>
      api.patch<CaseSetDTO>(`/projects/${projectId}/case-sets/${id}`, body),
    onSuccess: invalidate,
  });
}

/** Adds (`remove: false`) or removes cases of a set. */
export function useChangeCaseSetCases(projectId: number) {
  const invalidate = useInvalidateCaseSets(projectId);
  return useMutation({
    mutationFn: ({ id, caseIds, remove }: { id: number; caseIds: number[]; remove: boolean }) =>
      api.post<CaseSetDTO>(
        `/projects/${projectId}/case-sets/${id}/cases${remove ? '/remove' : ''}`,
        { caseIds },
      ),
    onSuccess: invalidate,
  });
}

export function useDeleteCaseSet(projectId: number) {
  const invalidate = useInvalidateCaseSets(projectId);
  return useMutation({
    mutationFn: (id: number) => api.delete(`/projects/${projectId}/case-sets/${id}`),
    onSuccess: invalidate,
  });
}
