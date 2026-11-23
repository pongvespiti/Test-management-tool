import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import type { CommentDTO, ReportReviewDTO } from '@tmt/shared';
import { api, buildUrl } from './client';
import { qk } from './keys';

/** Review status of every test report of a plan and of its test plan document (`@plan`). */
export function usePlanReviews(projectId: number, planId: number) {
  return useQuery({
    queryKey: qk.planReviews(projectId, planId),
    queryFn: () => api.get<ReportReviewDTO[]>(`/projects/${projectId}/plans/${planId}/reviews`),
  });
}

/** Reviews, the report pages (status) and the test plan form of the plan. */
export function invalidateReviews(qc: QueryClient, projectId: number, planId?: number) {
  return qc.invalidateQueries({
    queryKey: planId === undefined ? ['plans', projectId] : qk.plan(projectId, planId),
  });
}

export type ReviewAction = 'submit' | 'check' | 'approve' | 'reset' | 'ensure';

/**
 * Make (submit), Check, Approve (admins with `forUserId`), clear all signatures (reset), or create
 * the review row (ensure; comments hang on its id).
 */
export function useReviewAction(projectId: number, planId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      action,
      topic,
      forUserId,
    }: {
      action: ReviewAction;
      topic: string;
      forUserId?: number;
    }) =>
      api.post<ReportReviewDTO>(
        `/projects/${projectId}/plans/${planId}/reviews${action === 'ensure' ? '' : `/${action}`}`,
        forUserId === undefined ? { topic } : { topic, forUserId },
      ),
    onSuccess: () => invalidateReviews(qc, projectId, planId),
  });
}

/** Marks a test report comment thread fixed, or opens it again. */
export function useResolveComment(projectId: number, planId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ commentId, resolved }: { commentId: number; resolved: boolean }) =>
      api.post<CommentDTO>(
        `/projects/${projectId}/comments/${commentId}/${resolved ? 'resolve' : 'reopen'}`,
      ),
    onSuccess: (c) => {
      void qc.invalidateQueries({ queryKey: qk.comments(projectId, c.entityType, c.entityId) });
      void invalidateReviews(qc, projectId, planId);
    },
  });
}

/** Picture signed into a box of a review. */
export function signatureUrl(
  projectId: number,
  planId: number,
  reviewId: number,
  slot: 'made' | 'checked' | 'approved',
  at: string,
): string {
  return buildUrl(`/projects/${projectId}/plans/${planId}/reviews/${reviewId}/signature/${slot}`, {
    at,
  });
}
