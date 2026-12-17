'use client';

import type { RunCaseDTO, RunDTO } from '@tmt/shared';
import { useProject } from '@/providers/project-provider';
import { useRunCase } from '@/services/runs';
import type { ResultDraft } from './drafts';
import { RunCaseDefects } from './run-case-defects';

/** The Defects tab: defects linked to the run case with Create / Link actions. */
export function CaseDefects({
  rc,
  run,
  canWrite,
  getDraft,
}: {
  rc: RunCaseDTO;
  run: RunDTO;
  canWrite: boolean;
  getDraft: () => ResultDraft | null;
}) {
  const { projectId } = useProject();
  const detail = useRunCase(projectId, rc.id);
  return (
    <RunCaseDefects
      rc={rc}
      run={run}
      defects={detail.data?.defects}
      loading={detail.isPending}
      canWrite={canWrite}
      getDraft={getDraft}
    />
  );
}
