'use client';

import type { TeamRunDTO } from '@tmt/shared';
import { ErrorAlert } from '@/components/common/error-alert';
import { Button } from '@/components/ui/button';
import { useT } from '@/lib/i18n';
import type { useTeamRuns } from '@/services/team';
import { RunRow } from './run-row';
import { TOUCH } from './team-grid';

export type RunsQuery = ReturnType<typeof useTeamRuns>;
export type AssignHandler = ((run: TeamRunDTO) => void) | undefined;

export const loadedRuns = (query: RunsQuery): TeamRunDTO[] =>
  query.data?.pages.flatMap((p) => p.items) ?? [];

/** Grey bars in place of rows that are loading. */
export function SkeletonRows({ count = 3, label }: { count?: number; label: string }) {
  return (
    <div role="status" aria-label={label}>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="border-t px-4 py-3">
          <div className="h-4 w-2/3 animate-pulse rounded bg-muted-foreground/15" />
        </div>
      ))}
    </div>
  );
}

/** What stands under a list of runs: loading, the failure with "Try again", or "Show more". */
export function RunsStatus({ query }: { query: RunsQuery }) {
  const t = useT();
  if (query.isPending) return <SkeletonRows label={t('Loading')} />;
  if (query.isError) {
    return (
      <div className="border-t p-3">
        <ErrorAlert
          error={query.error}
          onRetry={() => void (query.data ? query.fetchNextPage() : query.refetch())}
        />
      </div>
    );
  }
  if (!query.hasNextPage) return null;
  return (
    <div className="border-t p-2 text-center">
      <Button
        size="sm"
        variant="outline"
        className={TOUCH}
        disabled={query.isFetchingNextPage}
        onClick={() => void query.fetchNextPage()}
      >
        {t('Show more')}
      </Button>
    </div>
  );
}

export function RunRows({
  projectId,
  runs,
  label,
  onAssign,
}: {
  projectId: number;
  runs: readonly TeamRunDTO[];
  /** Accessible name of the list. */
  label: string;
  onAssign: AssignHandler;
}) {
  return (
    <ul aria-label={label}>
      {runs.map((run) => (
        <RunRow key={run.id} projectId={projectId} run={run} onAssign={onAssign} />
      ))}
    </ul>
  );
}
