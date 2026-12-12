import type { ReviewStatus } from '../enums';

/** Status of a review from its signed slots. */
export function statusOfSlots(s: {
  made: boolean;
  checked: boolean;
  approved: boolean;
}): ReviewStatus {
  if (s.approved) return 'approved';
  if (s.checked) return 'checked';
  if (s.made) return 'submitted';
  return 'draft';
}

/** What a printout says: one report's status. */
export function reviewStatusLabel(
  r: { status: ReviewStatus } | null | undefined,
): 'Draft' | 'Approved' {
  return r?.status === 'approved' ? 'Approved' : 'Draft';
}

/**
 * Status of a whole-plan printout: Approved only when every topic report of the plan is approved.
 * `topics` are the plan's topic keys; reviews without a topic in the list are ignored.
 */
export function planReviewStatus(
  reviews: readonly { topic: string; status: ReviewStatus }[],
  topics: readonly string[],
): 'Draft' | 'Approved' {
  if (topics.length === 0) return 'Draft';
  const approved = new Set(
    reviews.filter((r) => r.status === 'approved').map((r) => r.topic.trim().toLowerCase()),
  );
  return topics.every((t) => approved.has(t.trim().toLowerCase())) ? 'Approved' : 'Draft';
}
