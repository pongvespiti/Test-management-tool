'use client';

import type { PlanDTO, ReportReviewDTO } from '@tmt/shared';
import { CheckCircle2, RotateCcw } from 'lucide-react';
import { StatusPill } from '@/components/common/status-pill';
import { Button } from '@/components/ui/button';
import { useReviewAction } from '@/lib/api/reviews';
import { formatDate, formatDateTime } from '@/lib/format';
import { notifyError, notifySuccess } from '@/lib/notify';
import { useProject } from '@/providers/project-provider';

export const REVIEW_TONES = {
  draft: { fg: '#495057', bg: '#F1F3F5' },
  approved: { fg: '#2B8A3E', bg: '#EBFBEE' },
  changed: { fg: '#B35C00', bg: '#FFF4E6' },
} as const;

/** Draft / Approved / Waiting for review (changed after an approval). */
export function reviewState(r: ReportReviewDTO | undefined): keyof typeof REVIEW_TONES {
  if (r?.status === 'approved') return 'approved';
  return r?.changedAfterApprovalAt ? 'changed' : 'draft';
}

export const REVIEW_LABELS = {
  draft: 'Draft',
  approved: 'Approved',
  changed: 'Waiting for review',
} as const;

export function ReviewPill({ review }: { review: ReportReviewDTO | undefined }) {
  const state = reviewState(review);
  return <StatusPill tone={REVIEW_TONES[state]}>{REVIEW_LABELS[state]}</StatusPill>;
}

/**
 * Review status of one report (a topic of the plan, or the test plan document) with Approve /
 * Approve again / Undo approval for leads and managers. Approval does not lock anything: a later
 * change sends the report back to review and the approver is told.
 */
export function ReviewBar({
  plan,
  topic,
  review,
  name,
}: {
  plan: PlanDTO;
  /** Topic of the report, or `@plan` for the test plan document. */
  topic: string;
  review: ReportReviewDTO | undefined;
  /** How the report is called in messages, e.g. "Unit operation report". */
  name: string;
}) {
  const { projectId, can } = useProject();
  const action = useReviewAction(projectId, plan.id);
  const state = reviewState(review);
  const mayApprove = can('approveReports');

  const run = async (kind: 'approve' | 'unapprove') => {
    try {
      await action.mutateAsync({ action: kind, topic });
      notifySuccess(kind === 'approve' ? `${name} approved.` : `Approval of ${name} undone.`);
    } catch (err) {
      notifyError(err, kind === 'approve' ? 'Could not approve' : 'Could not undo the approval');
    }
  };

  return (
    <div
      role="status"
      aria-label="Review status"
      className="flex flex-col gap-2 rounded-xl border bg-card px-5 py-3 shadow-xs sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex min-w-0 flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <ReviewPill review={review} />
          {state === 'approved' && review?.approvedBy && (
            <span className="text-muted-foreground" title={formatDateTime(review.approvedAt)}>
              by {review.approvedBy.displayName} · {formatDate(review.approvedAt)}
            </span>
          )}
          {state === 'draft' && (
            <span className="text-muted-foreground">
              Not approved yet
              {review && review.openComments > 0 && ` · ${review.openComments} open comments`}
            </span>
          )}
          {state === 'changed' && review?.approvedBy && (
            <span className="text-muted-foreground">
              was approved by {review.approvedBy.displayName} · {formatDate(review.approvedAt)}
            </span>
          )}
        </div>
        {state === 'changed' && (
          <p className="text-sm text-[#7A3E00]">
            Changed after approval on {formatDateTime(review?.changedAfterApprovalAt)}
            {review?.changedBy && ` by ${review.changedBy.displayName}`}
            {review?.changeNote && ` — ${review.changeNote}`}
          </p>
        )}
      </div>
      {mayApprove && (
        <div className="flex shrink-0 gap-2">
          {state === 'approved' ? (
            <Button
              variant="outline"
              size="sm"
              loading={action.isPending}
              onClick={() => void run('unapprove')}
            >
              {!action.isPending && <RotateCcw />}
              Undo approval
            </Button>
          ) : (
            <Button size="sm" loading={action.isPending} onClick={() => void run('approve')}>
              {!action.isPending && <CheckCircle2 />}
              {state === 'changed' ? 'Approve again' : 'Approve'}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
