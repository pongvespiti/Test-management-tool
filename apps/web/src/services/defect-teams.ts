/** Fixing teams: the teams defects are sent to (each with a lead). */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { z } from 'zod';
import type { createDefectTeamSchema, DefectTeamDTO, updateDefectTeamSchema } from '@tmt/shared';
import { api } from './client';
import { qk } from './keys';

export type CreateDefectTeamBody = z.input<typeof createDefectTeamSchema>;
export type UpdateDefectTeamBody = z.input<typeof updateDefectTeamSchema>;

export function useDefectTeams(projectId: number, enabled = true) {
  return useQuery({
    queryKey: qk.defectTeams(projectId),
    queryFn: () => api.get<DefectTeamDTO[]>(`/projects/${projectId}/defect-teams`),
    enabled,
    staleTime: 30_000,
  });
}

function useInvalidateTeams(projectId: number) {
  const qc = useQueryClient();
  return () => {
    void qc.invalidateQueries({ queryKey: qk.defectTeams(projectId) });
    // Defects show the team (and its lead as assignee).
    void qc.invalidateQueries({ queryKey: qk.defects(projectId) });
  };
}

export function useCreateDefectTeam(projectId: number) {
  const invalidate = useInvalidateTeams(projectId);
  return useMutation({
    mutationFn: (body: CreateDefectTeamBody) =>
      api.post<DefectTeamDTO>(`/projects/${projectId}/defect-teams`, body),
    onSuccess: invalidate,
  });
}

export function useUpdateDefectTeam(projectId: number) {
  const invalidate = useInvalidateTeams(projectId);
  return useMutation({
    mutationFn: ({ teamId, ...body }: UpdateDefectTeamBody & { teamId: number }) =>
      api.patch<DefectTeamDTO>(`/projects/${projectId}/defect-teams/${teamId}`, body),
    onSuccess: invalidate,
  });
}

export function useDeleteDefectTeam(projectId: number) {
  const invalidate = useInvalidateTeams(projectId);
  return useMutation({
    mutationFn: (teamId: number) => api.delete(`/projects/${projectId}/defect-teams/${teamId}`),
    onSuccess: invalidate,
  });
}
