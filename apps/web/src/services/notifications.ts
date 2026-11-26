import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { NotificationListDTO } from '@tmt/shared';
import { api } from './client';
import { qk } from './keys';
import { useOptions } from './options';

const MS_PER_SECOND = 1000;

/** Project notifications (with lab-wide ones), or only lab-wide ones outside projects (`null`). */
const base = (projectId: number | null) =>
  projectId === null ? '/notifications' : `/projects/${projectId}/notifications`;

/** My notifications in the project; polled so the bell notices new ones. */
export function useNotifications(
  projectId: number | null,
  params: { unread?: boolean; limit?: number } = {},
) {
  const pollSeconds = useOptions().data?.notificationPollSeconds;
  return useQuery({
    queryKey: qk.notificationList(projectId, params),
    queryFn: () =>
      api.get<NotificationListDTO>(base(projectId), {
        unread: params.unread === undefined ? undefined : String(params.unread),
        limit: params.limit,
      }),
    // The server says how often to look; limits come from `GET /options` too, so wait for them.
    enabled: pollSeconds !== undefined && params.limit !== undefined,
    refetchInterval: pollSeconds === undefined ? false : pollSeconds * MS_PER_SECOND,
    placeholderData: keepPreviousData,
  });
}

export function useMarkNotificationRead(projectId: number | null) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.post<void>(`${base(projectId)}/${id}/read`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications'] }),
  });
}

export function useMarkAllNotificationsRead(projectId: number | null) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api.post<void>(`${base(projectId)}/read-all`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications'] }),
  });
}
