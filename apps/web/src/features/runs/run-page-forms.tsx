'use client';

import type { RunDTO } from '@tmt/shared';
import { useRouter } from 'next/navigation';
import { Spinner } from '@/components/common/error-alert';
import { RunDialog } from '@/features/plans/run-dialog';
import { DuplicateRunForm, EditRunForm, RerunForm } from '@/features/plans/run-forms';
import type { CloseRef } from '@/hooks/use-close-guard';
import { useT } from '@/lib/i18n';
import { routes } from '@/lib/routes';
import { useProject } from '@/providers/project-provider';
import { useRuns } from '@/services/runs';

/** Edit and Re-run of the run page: the same forms as on the plan page. */
export function RunPageForms({
  run,
  open,
  onClose,
}: {
  run: RunDTO;
  /** Which dialog of the page is open (others are not drawn here). */
  open: string | null;
  onClose: () => void;
}) {
  const t = useT();
  const { projectId } = useProject();
  return (
    <>
      <RunDialog
        open={open === 'edit'}
        onClose={onClose}
        title={t('Edit run {code}', { code: run.code })}
      >
        {(closeRef) => (
          <EditRunForm projectId={projectId} run={run} onDone={onClose} closeRef={closeRef} />
        )}
      </RunDialog>
      <RunDialog
        open={open === 'rerun'}
        onClose={onClose}
        title={t('Re-run {code}', { code: run.code })}
        narrow
      >
        {(closeRef) => <RerunOfPage run={run} onClose={onClose} closeRef={closeRef} />}
      </RunDialog>
      <RunDialog
        open={open === 'duplicate'}
        onClose={onClose}
        title={t('Duplicate test run {code}', { code: run.code })}
      >
        {(closeRef) => <DuplicateOfPage run={run} onClose={onClose} closeRef={closeRef} />}
      </RunDialog>
    </>
  );
}

function RerunOfPage({
  run,
  onClose,
  closeRef,
}: {
  run: RunDTO;
  onClose: () => void;
  closeRef: CloseRef;
}) {
  const { projectId } = useProject();
  const router = useRouter();
  // The free run code is suggested from the runs of the plan.
  const runs = useRuns(projectId, run.planId);
  if (runs.isPending) {
    return (
      <div className="flex justify-center py-6">
        <Spinner />
      </div>
    );
  }
  return (
    <RerunForm
      projectId={projectId}
      run={run}
      planRuns={runs.data ?? [run]}
      onDone={onClose}
      closeRef={closeRef}
      onCreated={(created) => router.push(routes.run(projectId, created.id))}
    />
  );
}

function DuplicateOfPage({
  run,
  onClose,
  closeRef,
}: {
  run: RunDTO;
  onClose: () => void;
  closeRef: CloseRef;
}) {
  const { projectId } = useProject();
  // The free run code is suggested from the runs of the plan.
  const runs = useRuns(projectId, run.planId);
  if (runs.isPending) {
    return (
      <div className="flex justify-center py-6">
        <Spinner />
      </div>
    );
  }
  return (
    <DuplicateRunForm
      projectId={projectId}
      run={run}
      planRuns={runs.data ?? [run]}
      onDone={onClose}
      closeRef={closeRef}
    />
  );
}
