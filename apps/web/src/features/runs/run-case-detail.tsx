'use client';

import { useRunCase } from '@/services/runs';
import { routes } from '@/lib/routes';
import { useProject } from '@/providers/project-provider';
import { CaseHeader } from './case-header';
import { CaseInfoBar } from './case-info-bar';
import { moreContent } from './case-more-model';
import { CaseMoreRow } from './case-more-row';
import { PreconditionStrip } from './precondition-strip';
import { RunCaseBody } from './run-case-body';
import type { RunCasePanelProps } from './run-case-panel-props';
import { TextCaseBlocks } from './text-case-blocks';

/**
 * The case panel of the normal Test run view (suites that are not GUI tests): header, one-line info
 * box, the "More" row, the precondition, then the shared body (result entry, evidence, defects,
 * history). Mounted again for each case (`key` in the run page), so "More" starts closed.
 */
export function RunCaseDetail({
  rc,
  run,
  store,
  editable,
  canDefects,
  canComment,
  onNext,
  onClose,
  formRef,
  getDraft,
}: RunCasePanelProps) {
  const { projectId } = useProject();
  const detail = useRunCase(projectId, rc.id);
  const link = `${window.location.origin}${routes.run(projectId, run.id, { case: rc.id })}`;
  const author = detail.data?.caseCreatedBy;

  return (
    <div className="flex flex-col gap-4">
      <CaseHeader rc={rc} run={run} link={link} onClose={onClose} />
      <div className="flex flex-col gap-2">
        <CaseInfoBar rc={rc} run={run} author={author} authorLoading={detail.isPending} />
        <CaseMoreRow content={moreContent(rc, run, author, detail.data?.caseOwner)} />
      </div>
      <PreconditionStrip precondition={rc.precondition} />
      <TextCaseBlocks rc={rc} />
      <RunCaseBody
        rc={rc}
        run={run}
        store={store}
        editable={editable}
        canDefects={canDefects}
        canComment={canComment}
        onNext={onNext}
        formRef={formRef}
        getDraft={getDraft}
      />
    </div>
  );
}
