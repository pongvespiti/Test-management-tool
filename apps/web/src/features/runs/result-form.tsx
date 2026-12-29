'use client';

import type { RunCaseDTO, RunDTO } from '@tmt/shared';
import type { Ref } from 'react';
import type { DraftStore } from './drafts';
import { InBar } from './frame/bar-context';
import { ResultFields } from './result-fields';
import { ResultReadOnly } from './result-readonly';
import { ResultSaveBar } from './result-save-bar';
import { StepsSection } from './steps-section';
import { useResultForm, type ResultFormHandle } from './use-result-form';

export { buildResultBody } from './result-body';
export type { ResultFormHandle } from './use-result-form';

interface Props {
  rc: RunCaseDTO;
  run: RunDTO;
  store: DraftStore;
  /** May record results (tester and plan not completed). */
  editable: boolean;
  /** Select the next case of the list (Save & next). */
  onNext: () => void;
  ref?: Ref<ResultFormHandle>;
}

/**
 * Result entry of one run case (the layout of GUI-test suites). The draft, timer and save live in
 * `useResultForm`; keyboard shortcuts of the page call the handle.
 */
export function ResultForm({ rc, run, store, editable, onNext, ref }: Props) {
  const form = useResultForm({ rc, runId: run.id, store, editable, onNext }, ref);

  if (!editable) return <ResultReadOnly rc={rc} draft={form.draft} />;

  return (
    <div className="flex flex-col gap-4">
      <StepsSection
        rc={rc}
        results={form.draft.stepResults}
        editable
        onChange={form.setStepResult}
      />
      <ResultFields form={form} rc={rc} />
      <InBar>
        <ResultSaveBar form={form} rc={rc} run={run} />
      </InBar>
    </div>
  );
}
