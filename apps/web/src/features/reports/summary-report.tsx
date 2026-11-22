'use client';

import { SUMMARY_FUNCTION, SUMMARY_RUN } from '@tmt/shared';
import { ClipboardList } from 'lucide-react';
import { EmptyState } from '@/components/common/empty-state';
import { ErrorAlert, Spinner } from '@/components/common/error-alert';
import { SegmentedControl } from '@/components/common/list-controls';
import { Card } from '@/components/ui/card';
import { TopicSummaryBody } from '@/features/plans/topic-summary-page';
import { useUrlSearchParams } from '@/hooks/use-url-search-params';
import { usePlan } from '@/lib/api/plans';
import { SummaryTab } from './summary-tab';

export type SummaryMode = 'matrix' | 'form';

const MODES = [
  { value: 'matrix', label: 'Any dimensions' },
  { value: 'form', label: 'Team form (A, B, C)' },
] as const;

/** In a plan, the matrix starts as Test ID × function with the worst result per cell. */
const PLAN_DEFAULT_VIEW = {
  rows: [SUMMARY_RUN],
  cols: [SUMMARY_FUNCTION],
  filters: {},
  display: 'result' as const,
};

/**
 * The one summary report: either a matrix of any dimensions nested on rows and columns (unit ×
 * mobile × OS version × firmware …, topic, Test ID, function, build) or the team's form of one
 * topic (groups A, B, C, texts, Excel). Used by Reports and by the Summary tab of a test plan.
 */
export function SummaryReport({
  projectId,
  releaseId,
  planId,
  inPlan = false,
}: {
  projectId: number;
  releaseId: number | null;
  planId: number | null;
  /** Shown inside a test plan: the scope is that plan. */
  inPlan?: boolean;
}) {
  const [params, setParams] = useUrlSearchParams();
  const mode: SummaryMode =
    params.get('mode') === 'form' || (params.has('topic') && !params.has('mode'))
      ? 'form'
      : 'matrix';
  const setMode = (next: SummaryMode) =>
    setParams((prev) => {
      const q = new URLSearchParams(prev);
      q.set('mode', next);
      return q;
    });

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <SegmentedControl
          aria-label="Summary report type"
          value={mode}
          onChange={setMode}
          options={MODES}
          size="default"
        />
        <p className="text-sm text-muted-foreground">
          {mode === 'matrix'
            ? 'Pick any dimensions for the rows and the columns, e.g. Unit × Mobile × OS ver.'
            : "One topic in the team's summary sheet: groups A, B, C, texts and Excel."}
        </p>
      </div>
      {mode === 'matrix' ? (
        <SummaryTab
          projectId={projectId}
          releaseId={releaseId}
          planId={planId}
          defaultView={inPlan ? PLAN_DEFAULT_VIEW : undefined}
        />
      ) : planId === null ? (
        <Card>
          <EmptyState
            icon={<ClipboardList className="size-6" strokeWidth={1.6} />}
            title="Choose a test plan"
            description="The team form summarises one topic of one test plan — pick the plan above."
          />
        </Card>
      ) : (
        <PlanForm projectId={projectId} planId={planId} />
      )}
    </div>
  );
}

function PlanForm({ projectId, planId }: { projectId: number; planId: number }) {
  const plan = usePlan(projectId, planId);
  if (plan.isError) return <ErrorAlert error={plan.error} onRetry={() => void plan.refetch()} />;
  if (!plan.data)
    return (
      <div className="flex justify-center py-10">
        <Spinner />
      </div>
    );
  return <TopicSummaryBody plan={plan.data} />;
}
