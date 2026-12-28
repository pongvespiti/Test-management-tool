import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { RunUnitCheckDTO, RunUnitDTO, RunUnitInput } from '@tmt/shared';
import { useCallback } from 'react';
import { api } from './client';
import { qk } from './keys';

/** The unit a run tested: its class and the SW/EEPROM IDs read from it. */

const pathOf = (projectId: number, runId: number) =>
  `/projects/${projectId}/runs/${runId}/configuration`;

export function useRunUnit(projectId: number, runId: number) {
  return useQuery({
    queryKey: qk.runUnit(projectId, runId),
    queryFn: () => api.get<RunUnitDTO>(pathOf(projectId, runId)),
  });
}

/**
 * Everything that can say something else after the unit was saved: the environment (run, plan,
 * reports, signatures) and the requests of the catalog. Also after a refusal, which means that the
 * page is old.
 */
function useRefreshAfterUnit(projectId: number, runId: number) {
  const qc = useQueryClient();
  return (unit: RunUnitDTO | undefined) => {
    if (unit) qc.setQueryData(qk.runUnit(projectId, runId), unit);
    else void qc.invalidateQueries({ queryKey: qk.runUnit(projectId, runId) });
    void qc.invalidateQueries({ queryKey: qk.catalog });
    void qc.invalidateQueries({ queryKey: qk.runs(projectId) });
    void qc.invalidateQueries({ queryKey: qk.plans(projectId) });
    void qc.invalidateQueries({ queryKey: qk.reports(projectId) });
  };
}

export function useSaveRunUnit(projectId: number, runId: number) {
  const refresh = useRefreshAfterUnit(projectId, runId);
  return useMutation({
    /** `updatedAt`: of the unit the person saw; null = there was none. */
    mutationFn: (body: { unit: RunUnitInput; updatedAt: string | null }) =>
      api.put<RunUnitDTO>(pathOf(projectId, runId), body),
    onSettled: refresh,
  });
}

export function useRemoveRunUnit(projectId: number, runId: number) {
  const refresh = useRefreshAfterUnit(projectId, runId);
  return useMutation({
    mutationFn: (updatedAt: string) =>
      api.delete<RunUnitDTO>(pathOf(projectId, runId), { updatedAt }),
    onSettled: refresh,
  });
}

/** Reads which runs of a plan the question before it is completed has to name, as it is now. */
export function useLoadUnitCheck(projectId: number, planId: number) {
  return useCallback(
    () => api.get<RunUnitCheckDTO>(`/projects/${projectId}/plans/${planId}/unit-check`),
    [projectId, planId],
  );
}
