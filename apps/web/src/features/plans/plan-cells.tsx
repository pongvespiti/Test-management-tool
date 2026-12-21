'use client';

import { totalOf, type PlanDTO } from '@tmt/shared';
import { JudgementBadge } from '@/components/common/badges';
import { StackedProgress } from '@/components/common/stacked-progress';
import { formatDate, formatDateTime, formatRelative } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { JUDGEMENT_LABELS } from '@/lib/labels';
import { PlanStatusPill } from './plan-status-pill';

/**
 * Results of the plan's run cases as a stacked bar with the share tested and "N of M cases
 * tested" (the per-status counts are in the tooltip), or "No test runs yet".
 */
export function PlanProgress({ plan }: { plan: PlanDTO }) {
  const t = useT();
  if (totalOf(plan.counts) === 0)
    return <span className="text-sm text-muted-foreground">{t('No test runs yet')}</span>;
  return <StackedProgress counts={plan.counts} showPercent showTested />;
}

/** Overall judgement, with the suggested one while none is set. */
export function PlanJudgement({ plan }: { plan: PlanDTO }) {
  const t = useT();
  return (
    <>
      <JudgementBadge judgement={plan.overallJudgement} />
      {!plan.overallJudgement && plan.suggestedJudgement && (
        <p className="mt-1 text-xs whitespace-nowrap text-muted-foreground">
          {t('Suggested:')} {JUDGEMENT_LABELS[plan.suggestedJudgement]}
        </p>
      )}
    </>
  );
}

/** Status pill; a completed plan also shows its date and whether a signed copy is attached. */
export function PlanStatus({ plan }: { plan: PlanDTO }) {
  const t = useT();
  return (
    <>
      <PlanStatusPill status={plan.status} />
      {plan.status === 'completed' && (
        <p className="mt-1 text-xs text-muted-foreground">
          {formatDate(plan.completedAt)}
          {plan.signedCopy ? ` · ${t('signed copy attached')}` : ''}
        </p>
      )}
    </>
  );
}

/** "9 h ago" on one line, with the exact time on hover. */
export function PlanUpdated({ plan }: { plan: PlanDTO }) {
  return (
    <span
      className="whitespace-nowrap text-sm text-muted-foreground"
      title={formatDateTime(plan.updatedAt)}
    >
      {formatRelative(plan.updatedAt)}
    </span>
  );
}
