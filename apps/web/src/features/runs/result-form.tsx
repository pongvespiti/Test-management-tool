'use client';

import type { RunCaseDTO } from '@tmt/shared';
import type { Ref } from 'react';
import type { DraftStore } from './drafts';
import { ResultFields } from './result-fields';
import { ResultReadOnly } from './result-readonly';
import { ResultSaveBar } from './result-save-bar';
import { StepsSection } from './steps-section';
import { useResultForm, type ResultFormHandle } from './use-result-form';

export { buildResultBody } from './result-body';
export type { ResultFormHandle } from './use-result-form';

interface Props {
  rc: RunCaseDTO;
  runId: number;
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
export function ResultForm({ rc, runId, store, editable, onNext, ref }: Props) {
  const form = useResultForm({ rc, runId, store, editable, onNext }, ref);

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
      <ResultSaveBar form={form} rc={rc} />
    </div>
  );
}
