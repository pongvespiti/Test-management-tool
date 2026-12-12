import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  CreateTestPlanRowInput,
  MoveInput,
  PrintSetup,
  TestPlanDocDTO,
  UpdateTestPlanRowInput,
} from '@tmt/shared';
import { api } from './client';
import { qk } from './keys';

const base = (projectId: number, planId: number) =>
  `/projects/${projectId}/plans/${planId}/test-plan`;

/** A plan's own test plan table (created on first open). */
export function useTestPlan(projectId: number, planId: number | null) {
  return useQuery({
    queryKey: qk.testPlan(projectId, planId ?? 0),
    queryFn: () => api.get<TestPlanDocDTO>(base(projectId, planId!)),
    enabled: planId !== null && planId > 0,
  });
}

export type TestPlanEdit =
  | { kind: 'addTopic'; name: string }
  | { kind: 'renameTopic'; topicId: number; name: string }
  | { kind: 'deleteTopic'; topicId: number }
  | { kind: 'moveTopic'; topicId: number; direction: MoveInput['direction'] }
  | ({ kind: 'addRow' } & CreateTestPlanRowInput)
  | { kind: 'updateRow'; rowId: number; patch: UpdateTestPlanRowInput }
  | { kind: 'deleteRow'; rowId: number }
  | { kind: 'moveRow'; rowId: number; direction: MoveInput['direction'] }
  | { kind: 'copy'; fromPlanId: number }
  | { kind: 'markRow'; rowId: number; on: boolean };

function send(projectId: number, planId: number, e: TestPlanEdit): Promise<TestPlanDocDTO> {
  const b = base(projectId, planId);
  switch (e.kind) {
    case 'addTopic':
      return api.post<TestPlanDocDTO>(`${b}/topics`, { name: e.name });
    case 'renameTopic':
      return api.patch<TestPlanDocDTO>(`${b}/topics/${e.topicId}`, { name: e.name });
    case 'deleteTopic':
      return api.delete<TestPlanDocDTO>(`${b}/topics/${e.topicId}`);
    case 'moveTopic':
      return api.post<TestPlanDocDTO>(`${b}/topics/${e.topicId}/move`, { direction: e.direction });
    case 'addRow':
      return api.post<TestPlanDocDTO>(`${b}/rows`, { topicId: e.topicId, subTopic: e.subTopic });
    case 'updateRow':
      return api.patch<TestPlanDocDTO>(`${b}/rows/${e.rowId}`, e.patch);
    case 'deleteRow':
      return api.delete<TestPlanDocDTO>(`${b}/rows/${e.rowId}`);
    case 'moveRow':
      return api.post<TestPlanDocDTO>(`${b}/rows/${e.rowId}/move`, { direction: e.direction });
    case 'copy':
      return api.post<TestPlanDocDTO>(`${b}/copy`, { fromPlanId: e.fromPlanId });
    case 'markRow':
      return api.post<TestPlanDocDTO>(`${b}/rows/${e.rowId}/mark`, { on: e.on });
  }
}

/** Every edit answers the whole table, which replaces the cached one. */
export function useEditTestPlan(projectId: number, planId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (e: TestPlanEdit) => send(projectId, planId, e),
    onSuccess: (doc) => {
      qc.setQueryData(qk.testPlan(projectId, planId), doc);
      // The review of the test plan may have gone back to Draft.
      void qc.invalidateQueries({ queryKey: qk.planReviews(projectId, planId) });
    },
  });
}

/** Saves the page setup of the printout and Excel export (presentation only). */
export function useSavePrintSetup(projectId: number, planId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (setup: PrintSetup) =>
      api.put<PrintSetup>(`${base(projectId, planId)}/print-setup`, setup),
    onSuccess: (printSetup) =>
      qc.setQueryData<TestPlanDocDTO>(qk.testPlan(projectId, planId), (doc) =>
        doc ? { ...doc, printSetup } : doc,
      ),
  });
}
