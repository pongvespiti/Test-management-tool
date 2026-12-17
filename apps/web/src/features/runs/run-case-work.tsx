'use client';

import { useImperativeHandle, useRef, useState } from 'react';
import { Tabs, TabsContent } from '@/components/ui/tabs';
import { CommentsPanel } from '../collab/comments-panel';
import { CaseDefects } from './case-defects';
import { CaseEvidence } from './case-evidence';
import { CaseHistory, CaseOtherRuns } from './case-history';
import { CaseTabBar, type CaseTab } from './case-tabs';
import { ResultFields } from './result-fields';
import { ResultReadOnlyFields } from './result-readonly';
import { ResultSaveBar } from './result-save-bar';
import type { RunCaseBodyProps } from './run-case-panel-props';
import { StepsSection } from './steps-section';
import { UnsavedStrip } from './unsaved-strip';
import { useResultForm, type ResultFormHandle } from './use-result-form';

/**
 * Work area of the normal case panel: the steps, then the tabs Result / History / Defects / Other
 * runs / Comments and one save bar under them. The draft, timer and save live in `useResultForm`
 * here, above the tabs, so they survive tab changes; the page's shortcuts reach the form through
 * `formRef` and a result letter or Ctrl+Enter first brings the Result tab back. The Result panel
 * stays mounted, but pasting a screenshot uploads evidence only while that tab is on screen.
 */
export function RunCaseWork({
  rc,
  run,
  store,
  editable,
  canDefects,
  canComment,
  onNext,
  formRef,
  getDraft,
  caseAuthorId,
}: RunCaseBodyProps & {
  /** The library case's creator: their comments get the "Case author" badge. */
  caseAuthorId?: number | null;
}) {
  const [tab, setTab] = useState<CaseTab>('result');
  const formHandle = useRef<ResultFormHandle>(null);
  const form = useResultForm({ rc, runId: run.id, store, editable, onNext }, formHandle);

  useImperativeHandle(formRef, () => ({
    setStatus: (status) => {
      setTab('result');
      formHandle.current?.setStatus(status);
    },
    save: (opts) => {
      setTab('result');
      formHandle.current?.save(opts);
    },
    getDraft: () => (formHandle.current ? formHandle.current.getDraft() : form.draft),
    addWaiting: (seconds) => formHandle.current?.addWaiting(seconds),
  }));

  return (
    <>
      <StepsSection
        rc={rc}
        results={form.draft.stepResults}
        editable={editable}
        onChange={form.setStepResult}
      />

      <Tabs value={tab} onValueChange={(v) => setTab(v as CaseTab)} className="gap-4">
        <CaseTabBar rc={rc} unsaved={editable && form.dirty} />
        {editable && form.dirty && tab !== 'result' && (
          <UnsavedStrip form={form} onGoToResult={() => setTab('result')} />
        )}
        {/* Kept mounted (and hidden by hand: Radix leaves a forced panel visible) so uploads in
            progress survive a tab change. */}
        <TabsContent value="result" forceMount hidden={tab !== 'result'}>
          <div className="flex flex-col gap-4">
            {editable ? <ResultFields form={form} rc={rc} /> : <ResultReadOnlyFields rc={rc} />}
            <CaseEvidence rc={rc} canUpload={editable} tiles pasteToUpload={tab === 'result'} />
          </div>
        </TabsContent>
        <TabsContent value="history">
          <CaseHistory rc={rc} />
        </TabsContent>
        <TabsContent value="defects">
          <CaseDefects rc={rc} run={run} canWrite={canDefects} getDraft={getDraft} />
        </TabsContent>
        <TabsContent value="runs">
          <CaseOtherRuns rc={rc} />
        </TabsContent>
        <TabsContent value="comments">
          <CommentsPanel
            entityType="run_case"
            entityId={rc.id}
            canComment={canComment}
            caseAuthorId={caseAuthorId}
            sendStyle
          />
        </TabsContent>
      </Tabs>

      {editable && <ResultSaveBar form={form} rc={rc} />}
    </>
  );
}
