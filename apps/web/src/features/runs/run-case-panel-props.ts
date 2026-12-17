import type { RunCaseDTO, RunDTO } from '@tmt/shared';
import type { Ref } from 'react';
import type { DraftStore, ResultDraft } from './drafts';
import type { ResultFormHandle } from './result-form';

/** What the Test run page hands to the case panel (normal or GUI-test). */
export interface RunCasePanelProps {
  rc: RunCaseDTO;
  run: RunDTO;
  store: DraftStore;
  /** Tester role and plan not completed. */
  editable: boolean;
  canDefects: boolean;
  canComment: boolean;
  onNext: () => void;
  onClose?: () => void;
  formRef: Ref<ResultFormHandle>;
  /** Reads the form's current draft (for the defect prefill). */
  getDraft: () => ResultDraft | null;
}

/** The part of the panel props the shared body needs. */
export type RunCaseBodyProps = Omit<RunCasePanelProps, 'onClose'>;
