/** Time logged on a run outside its cases (set-up, other work). */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { z } from 'zod';
import type { createTimeEntrySchema, TimeEntryDTO } from '@tmt/shared';
import { api } from './client';
import { qk } from './keys';

export type LogTimeBody = z.input<typeof createTimeEntrySchema>;

export function useRunTimeEntries(projectId: number, runId: number, enabled = true) {
  return useQuery({
    queryKey: qk.timeEntries(projectId, runId),
    queryFn: () => api.get<TimeEntryDTO[]>(`/projects/${projectId}/runs/${runId}/time-entries`),
    enabled,
  });
}

/** Entries change the totals of the run, its plan and My work. */
function useInvalidateTime(projectId: number) {
  const qc = useQueryClient();
  return () => {
    void qc.invalidateQueries({ queryKey: ['time-entries', projectId] });
    void qc.invalidateQueries({ queryKey: qk.runs(projectId) });
    void qc.invalidateQueries({ queryKey: qk.plans(projectId) });
    void qc.invalidateQueries({ queryKey: ['my-work', projectId] });
  };
}

export function useLogTime(projectId: number) {
  const invalidate = useInvalidateTime(projectId);
  return useMutation({
    mutationFn: ({ runId, ...body }: LogTimeBody & { runId: number }) =>
      api.post<TimeEntryDTO>(`/projects/${projectId}/runs/${runId}/time-entries`, body),
    onSuccess: invalidate,
  });
}

export function useDeleteTimeEntry(projectId: number) {
  const invalidate = useInvalidateTime(projectId);
  return useMutation({
    mutationFn: ({ runId, entryId }: { runId: number; entryId: number }) =>
      api.delete(`/projects/${projectId}/runs/${runId}/time-entries/${entryId}`),
    onSuccess: invalidate,
  });
}
