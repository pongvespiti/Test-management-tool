import { keepPreviousData, useQuery } from '@tanstack/react-query';
import type { TopicsDTO } from '@tmt/shared';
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
