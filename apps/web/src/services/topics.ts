import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { AssignRunInput, AssignRunResultDTO, TopicsDTO } from '@tmt/shared';
import { api } from './client';
import { qk } from './keys';

/**
 * Progress by topic and suite in a release. `userId` null = the whole team (managers and leads);
 * a number = that person's own cases. `releaseId` null = the newest active release.
 */
export function useTopics(
  projectId: number,
  releaseId: number | null,
  userId: number | null,
  /** Show one topic and / or one sub-topic (suite) only. */
  filter: { topic?: string | null; suiteId?: number | null } = {},
  enabled = true,
) {
  const topic = filter.topic ?? null;
  const suiteId = filter.suiteId ?? null;
  return useQuery({
    queryKey: qk.topics(projectId, releaseId, userId, topic, suiteId),
    queryFn: () =>
      api.get<TopicsDTO>(`/projects/${projectId}/topics`, {
        releaseId: releaseId ?? undefined,
        userId: userId ?? undefined,
        topic: topic ?? undefined,
        suiteId: suiteId ?? undefined,
      }),
    enabled,
    placeholderData: keepPreviousData,
    staleTime: 0,
    refetchOnMount: 'always',
  });
}

/** Gives one run to a person (or takes it back) and may move its due date (managers and leads). */
export function useAssignRun(projectId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: AssignRunInput) =>
      api.post<AssignRunResultDTO>(`/projects/${projectId}/topics/assign-run`, body),
    onSuccess: async (result) => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['topics', projectId] }),
        qc.invalidateQueries({ queryKey: qk.team(projectId) }),
        qc.invalidateQueries({ queryKey: ['dashboard', projectId] }),
        qc.invalidateQueries({ queryKey: ['my-work', projectId] }),
        qc.invalidateQueries({ queryKey: qk.run(projectId, result.runId) }),
        qc.invalidateQueries({ queryKey: qk.plans(projectId) }),
        qc.invalidateQueries({ queryKey: qk.runs(projectId) }),
        qc.invalidateQueries({ queryKey: qk.reports(projectId) }),
      ]);
    },
  });
}
