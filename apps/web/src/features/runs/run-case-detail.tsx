'use client';

import { useRunCase } from '@/services/runs';
import { routes } from '@/lib/routes';
import { useProject } from '@/providers/project-provider';
import { CaseHeader } from './case-header';
import { CaseInfoBar } from './case-info-bar';
import { moreContent } from './case-more-model';
import { CaseMoreRow } from './case-more-row';
import { PreconditionStrip } from './precondition-strip';
import { ReferencePictures } from './reference-pictures';
import type { RunCasePanelProps } from './run-case-panel-props';
import { RunCaseWork } from './run-case-work';
import { TextCaseBlocks } from './text-case-blocks';
import { useReferencePictures } from './use-reference-pictures';

/**
 * The case panel of the normal Test run view (suites that are not GUI tests): header, one-line info
 * box, the "More" row, the precondition (with the reference pictures of the library case), then
 * the work area (steps, five tabs, save bar). Mounted again for each case (`key`
 * in the run page), so "More" starts closed.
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
  const refs = useReferencePictures(rc.testCaseId);
  // Hidden when the case has no pictures. While they load, a placeholder holds the room only when
  // the strip is drawn anyway (a precondition), so cases without pictures do not flash a strip.
  const showRefs = refs.pictures.length > 0 || (refs.loading && !!rc.precondition);

  return (
    <div className="flex flex-col gap-4">
      <CaseHeader rc={rc} run={run} link={link} onClose={onClose} />
      <div className="flex flex-col gap-2">
        <CaseInfoBar rc={rc} run={run} author={author} authorLoading={detail.isPending} />
        <CaseMoreRow content={moreContent(rc, run, author, detail.data?.caseOwner)} />
      </div>
      <PreconditionStrip
        precondition={rc.precondition}
        aside={
          showRefs ? (
            <ReferencePictures pictures={refs.pictures} loading={refs.loading} />
          ) : undefined
        }
      />
      <TextCaseBlocks rc={rc} />
      <RunCaseWork
        rc={rc}
        run={run}
        store={store}
        editable={editable}
        canDefects={canDefects}
        canComment={canComment}
        onNext={onNext}
        formRef={formRef}
        getDraft={getDraft}
        caseAuthorId={author?.id}
      />
    </div>
  );
}
