'use client';

import { cn } from '@/lib/utils';
import { useImperativeHandle, useLayoutEffect, useRef, useState } from 'react';
import { Tabs, TabsContent } from '@/components/ui/tabs';
import { CommentsPanel } from '../collab/comments-panel';
import { CaseDefects } from './case-defects';
import { CaseEvidence } from './case-evidence';
import { useStepEvidence } from './use-step-evidence';
import { CaseHistory, CaseOtherRuns } from './case-history';
import { InBar } from './frame/bar-context';
import { CaseTabBar, type CaseTab } from './case-tabs';
import { ResultFields } from './result-fields';
import { ResultReadOnlyFields } from './result-readonly';
import { ResultSaveBar } from './result-save-bar';
import type { RunCaseBodyProps } from './run-case-panel-props';
import { CreateDefectDialog, type NewDefectStart } from './create-defect-dialog';
import { stepDefectPrefill } from './defect-prefill';
import { StepsTable } from './steps-table';
import { UnsavedStrip } from './unsaved-strip';
import { useResultForm, type ResultFormHandle } from './use-result-form';
import { useRunUrlState } from './use-run-url-state';
import { useStepFlow } from './use-step-flow';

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
  const [logging, setLogging] = useState<NewDefectStart | null>(null);
  const formHandle = useRef<ResultFormHandle>(null);
  const stepsRef = useRef<HTMLElement>(null);
  const flowRef = useRef<ReturnType<typeof useStepFlow>>(null);
  const form = useResultForm(
    {
      rc,
      runId: run.id,
      store,
      editable,
      onNext,
      requireNgNote: true,
      onMissingNote: (index) => flowRef.current?.showMissingNote(index),
      onMissingText: () => setTab('result'),
    },
    formHandle,
  );
  const { step: linkedStep, focus } = useRunUrlState();
  // Focus view, case 1000 px or wider: the tabs stand beside the steps.
  const beside = focus && rc.steps.length > 0;
  const flow = useStepFlow({
    initialStep: linkedStep,
    results: form.draft.stepResults,
    editable,
    setStepResult: form.setStepResult,
    setStepResults: form.setStepResults,
    containerRef: stepsRef,
  });
  useLayoutEffect(() => {
    flowRef.current = flow;
  });
  const stepEvidence = useStepEvidence(rc.id, editable);
  const results = form.draft.stepResults;
  const suggestion = form.suggested !== form.draft.status ? form.suggested : null;
  const goToResult = () => {
    setTab('result');
    document.getElementById(`actual-${rc.id}`)?.scrollIntoView?.({ block: 'center' });
  };

  useImperativeHandle(formRef, () => ({
    caseId: rc.id,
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
    stepKey: (e) => flow.handleKey(e),
  }));

  return (
    <>
      {/* Always the same two boxes: a change of view must not mount the tabs again. */}
      <div
        className={cn(
          'flex flex-col gap-4',
          beside &&
            '@[1000px]/case:grid @[1000px]/case:grid-cols-[minmax(0,1.7fr)_minmax(320px,1fr)] @[1000px]/case:items-start',
        )}
      >
        {rc.steps.length > 0 && (
          <StepsTable
            steps={rc.steps}
            results={results}
            editable={editable}
            flow={flow}
            suggestion={suggestion}
            containerRef={stepsRef}
            evidence={stepEvidence}
            onNote={(i, actual) => flow.setNote(i, actual)}
            onLogDefect={
              editable && canDefects
                ? (i) =>
                    setLogging({
                      prefill: stepDefectPrefill(rc, run, getDraft(), i),
                      stepIndex: i,
                    })
                : undefined
            }
            onGoToResult={goToResult}
          />
        )}

        <Tabs value={tab} onValueChange={(v) => setTab(v as CaseTab)} className="min-w-0 gap-4">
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
      </div>

      {editable && (
        <InBar>
          <ResultSaveBar form={form} rc={rc} run={run} />
        </InBar>
      )}
      <CreateDefectDialog rc={rc} run={run} start={logging} onClose={() => setLogging(null)} />
    </>
  );
}
