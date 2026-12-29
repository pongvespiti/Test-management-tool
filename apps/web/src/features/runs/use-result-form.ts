'use client';

import {
  ngNeedsText,
  suggestStatusFromSteps,
  type ExecutedStatus,
  type ResultStatus,
  type RunCaseDTO,
  type StepResultDTO,
} from '@tmt/shared';
import {
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type Ref,
} from 'react';
import { confirmAction } from '@/components/common/confirm-host';
import { translateNow } from '@/lib/i18n';
import { notifyError, notifyWarning } from '@/lib/notify';
import { useProject } from '@/providers/project-provider';
import {
  draftFromCase,
  pauseTimer,
  sameDraft,
  settleDraft,
  type DraftStore,
  type ResultDraft,
} from './drafts';
import { buildResultBody } from './result-body';
import type { SetResultBody } from '@/services/runs';
import { useRunTimer, useRunTimerState } from './run-timer';
import { useOutbox, useUnsent } from './unsent/outbox-provider';
import { isUndoing, liveSave, type UnsentResult } from './unsent/unsent-model';

export interface ResultFormHandle {
  /** The run case this form is for (keys are held until the form of the chosen case is here). */
  caseId: number;
  setStatus: (status: ExecutedStatus) => void;
  /**
   * Saves the result (`status`: chosen at the same time); `next` moves on at once (the save
   * completes in the background).
   */
  save: (opts: { next: boolean; status?: ExecutedStatus }) => void;
  /** Current (possibly unsaved) values, e.g. to prefill a defect. */
  getDraft: () => ResultDraft;
  /** Adds away time the tester chose to count as waiting time. */
  addWaiting: (seconds: number) => void;
  /**
   * The Run page offers every key press first; true = the steps table used it (1 / 2 / 3, Shift+1,
   * arrows, Ctrl+Z). Only the normal case panel has it.
   */
  stepKey?: (e: KeyboardEvent) => boolean;
}

export interface UseResultFormOptions {
  rc: RunCaseDTO;
  runId: number;
  store: DraftStore;
  /** May record results (tester and plan not completed). */
  editable: boolean;
  /** Select the next case of the list (Save & next). */
  onNext: () => void;
  /** Saving is refused while an NG step has no note (the Run page's steps table). */
  requireNgNote?: boolean;
  /** Called with the first NG step that has no note when a save was refused. */
  onMissingNote?: (stepIndex: number) => void;
  /** A save was refused because an NG result has no text: bring the field into view. */
  onMissingText?: () => void;
}

/** The case result the draft's step results suggest. */
const suggestionOf = (d: ResultDraft): ExecutedStatus | null =>
  suggestStatusFromSteps(d.stepResults.map((r) => r.status)) as ExecutedStatus | null;

/** Everything a result form shows or does; the panels only draw it. */
export interface ResultFormState {
  /** The tester's edits laid over the saved values. */
  draft: ResultDraft;
  /** The saved values. */
  base: ResultDraft;
  /** The case result the step results suggest (null = none). */
  suggested: ExecutedStatus | null;
  /** The result a save would record: the chosen one, else the suggested one. */
  effective: ResultStatus;
  /** Save and next was pressed with no result: the buttons ask for one. */
  needsResult: boolean;
  /** Rises when a save was refused because an NG result has no text. */
  textAsked: number;
  /** Something other than a running timer differs from the saved values. */
  dirty: boolean;
  saving: boolean;
  /** The result of this case that the server has not answered (or a kept draft), if any. */
  unsent: UnsentResult | null;
  /** Puts the kept draft back into the form. */
  applyKept: () => void;
  /** Deletes the kept draft. */
  dropKept: () => void;
  running: boolean;
  update: (patch: Partial<ResultDraft>) => void;
  setStepResult: (index: number, patch: Partial<StepResultDTO>) => void;
  /** Replaces all step results at once (Mark all OK, Undo). */
  setStepResults: (results: StepResultDTO[]) => void;
  setStatus: (status: ExecutedStatus) => void;
  save: (next: boolean) => void;
  addWaiting: (seconds: number) => void;
  /** Starts or stops this case's timer. */
  toggleTimer: () => void;
  resetTimer: () => void;
  /** Throws the edits away and follows the saved values again. */
  discard: () => void;
  /** Asks, then sets the case back to untested on the server. */
  resetResult: () => void;
}

/**
 * Draft, timer and save of the result of one run case. The edits live here (kept in `store` while
 * moving between cases and across reloads) until saved; without edits the form follows the saved
 * row (save, bulk update, JUnit import). The page's keyboard shortcuts reach it through `ref`.
 * The draft is written to `store` when the owner unmounts with the timer running, so a panel that
 * shows the result in tabs must keep this hook mounted while the tabs change.
 */
export function useResultForm(
  {
    rc,
    runId,
    store,
    editable,
    onNext,
    requireNgNote = false,
    onMissingNote,
    onMissingText,
  }: UseResultFormOptions,
  ref?: Ref<ResultFormHandle>,
): ResultFormState {
  const { projectId } = useProject();
  const outbox = useOutbox();
  const { entry: unsent, sending: saving } = useUnsent(rc.id);
  // What was saved but not yet answered shows as the case's values, so it is not lost from view.
  const pending =
    unsent && (unsent.state === 'waiting' || unsent.state === 'auth')
      ? liveSave(unsent)?.draft
      : undefined;
  const pendingJson = pending ? JSON.stringify(pending) : null;
  const base = useMemo<ResultDraft>(() => {
    if (!pendingJson) return draftFromCase(rc);
    const { seen: _seen, ...saved } = JSON.parse(pendingJson) as ResultDraft;
    return saved;
  }, [rc, pendingJson]);
  /** The tester's edits; null = follow the saved values. */
  const [edit, setEdit] = useState<ResultDraft | null>(() => store.get(rc.id));
  const draft = edit ?? base;
  const [asked, setAsked] = useState(false);
  /** Counts the saves refused for a missing NG text: each one puts the cursor in the field. */
  const [textAsked, setTextAsked] = useState(0);
  const suggested = suggestionOf(draft);
  const effective = draft.status !== 'untested' ? draft.status : (suggested ?? 'untested');
  const draftRef = useRef(draft);
  const baseRef = useRef(base);
  const rcId = rc.id;
  const stepCount = rc.steps.length;
  const timer = useRunTimer();
  const timerState = useRunTimerState(timer);
  /** The timer was running when the run was paused: it starts again on Resume. */
  const resumeAfterPause = useRef(false);

  useLayoutEffect(() => {
    draftRef.current = draft;
    baseRef.current = base;
  });

  const undoing = isUndoing(unsent);
  const undoingRef = useRef(undoing);
  useLayoutEffect(() => {
    undoingRef.current = undoing;
  });

  useEffect(() => {
    return () => {
      // Leaving the case: stop the timer, keep what was entered as a draft.
      const d = draftRef.current;
      if (d.timerStartedAt !== null) {
        const settled = settleDraft(d, baseRef.current);
        const same = !undoingRef.current && sameDraft(settled, baseRef.current);
        store.set(rcId, same ? null : settled);
      }
    };
  }, [store, rcId]);

  // Opening a case that has no result yet starts its timer (a case with a result does not count:
  // the tester presses Start for it), unless the run is paused.
  useEffect(() => {
    if (!editable || rc.status !== 'untested' || timer?.getState().paused) return;
    setEdit((cur) => {
      const d = cur ?? base;
      return d.timerStartedAt === null ? { ...d, timerStartedAt: Date.now() } : d;
    });
    // Only when the case is opened (a later Pause must stay a pause).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rcId]);

  // Pause / Resume of the whole run (also the auto-pause after idling) stops and restarts the timer.
  useEffect(() => {
    if (timerState.paused) {
      if (draftRef.current.timerStartedAt === null) return;
      resumeAfterPause.current = true;
      const at = timerState.pausedAt ?? Date.now();
      setEdit((cur) => pauseTimer(cur ?? baseRef.current, at));
    } else if (resumeAfterPause.current) {
      resumeAfterPause.current = false;
      setEdit((cur) => {
        const d = cur ?? baseRef.current;
        return d.timerStartedAt === null ? { ...d, timerStartedAt: Date.now() } : d;
      });
    }
  }, [timerState.paused, timerState.pausedAt]);

  const running = draft.timerStartedAt !== null;
  useEffect(() => {
    timer?.setRunning(running);
    return () => timer?.setRunning(false);
  }, [timer, running]);

  // While an undo waits, typed text equal to the result being taken back is still a draft.
  useEffect(() => {
    store.set(rcId, !undoing && sameDraft(draft, base) ? null : draft);
  }, [store, rcId, draft, base, undoing]);

  // Only time was counted so far: follow the row as it is now (a result of somebody else included).
  useEffect(() => {
    setEdit((cur) =>
      cur && cur.seen === undefined
        ? {
            ...base,
            timerStartedAt: cur.timerStartedAt,
            elapsedSec: Math.max(base.elapsedSec, cur.elapsedSec),
            waitingSec: Math.max(base.waitingSec, cur.waitingSec),
          }
        : cur,
    );
  }, [base]);

  // The server refused what was sent: it comes back into the form to be corrected.
  useEffect(() => {
    if (unsent?.state !== 'refused' || !editable) return;
    // A stored null means "saw no result" and must stay null, or a newer result is overwritten.
    const first = unsent.saves[0];
    const restored = { ...unsent.draft, seen: first ? first.seen : rc.lastResultId };
    store.set(rcId, restored);
    setEdit(restored);
    outbox.takeRefused(rcId);
    notifyError(
      new Error(unsent.message),
      translateNow('Could not save {displayId}', { displayId: unsent.displayId }),
    );
  }, [unsent, editable, outbox, rcId, rc.lastResultId, store]);

  // A running timer alone is not an edit; time already counted is.
  const dirty = !sameDraft({ ...draft, timerStartedAt: base.timerStartedAt }, base);
  /** A change of the result itself: remember which result of the case it was made against. */
  const change = (patch: (d: ResultDraft) => Partial<ResultDraft>) =>
    setEdit((cur) => {
      const d = cur ?? base;
      const next: ResultDraft = {
        ...d,
        ...patch(d),
        seen: d.seen !== undefined ? d.seen : rc.lastResultId,
      };
      draftRef.current = next;
      return next;
    });
  const update = (patch: Partial<ResultDraft>) => change(() => patch);
  const setStepResult = (index: number, patch: Partial<StepResultDTO>) =>
    change((d) => ({
      stepResults: d.stepResults.map((s, i) => (i === index ? { ...s, ...patch } : s)),
    }));

  const setStepResults = (stepResults: StepResultDTO[]) => change(() => ({ stepResults }));

  const addWaiting = (seconds: number) => {
    if (!editable || seconds <= 0) return;
    setEdit((cur) => {
      const d = cur ?? baseRef.current;
      return { ...d, waitingSec: d.waitingSec + Math.floor(seconds) };
    });
  };

  const save = (next: boolean, chosen?: ExecutedStatus) => {
    if (!editable) return;
    let d = pauseTimer(draftRef.current);
    if (chosen) {
      d = { ...d, status: chosen, seen: d.seen !== undefined ? d.seen : rc.lastResultId };
    }
    // Nothing chosen: what the steps suggest is what the "and next" button says, so it is what
    // is saved there. A plain Save keeps the case as it is.
    const offered = next && d.status === 'untested' ? suggestionOf(d) : null;
    if (offered) {
      d = { ...d, status: offered, seen: d.seen !== undefined ? d.seen : rc.lastResultId };
    }
    const b = baseRef.current;
    const changed = !sameDraft(d, b);
    if (requireNgNote && changed) {
      const missing = d.stepResults.findIndex((r) => r.status === 'ng' && r.actual.trim() === '');
      if (missing >= 0) {
        notifyWarning(
          translateNow('Step {n} is NG: write what was different first', { n: missing + 1 }),
        );
        onMissingNote?.(missing);
        return;
      }
    }
    // Without a result there is nothing to move on with: say so and stay (J skips).
    if (next && d.status === 'untested') {
      setAsked(true);
      return;
    }
    if (next && !changed) {
      onNext();
      return;
    }
    if (!next && !changed && d.status === 'untested') return;
    if (ngNeedsText(d)) {
      notifyWarning(translateNow('This result is NG: write what was wrong first'));
      setTextAsked((n) => n + 1);
      onMissingText?.();
      return;
    }
    send(d, buildResultBody(d, b, stepCount), !next);
    if (next) onNext();
  };

  /** Hands the result to the queue; the form then follows what was sent. */
  const send = (d: ResultDraft, body: SetResultBody, stay: boolean) => {
    const { seen, ...values } = d;
    const kept = outbox.enqueue({
      projectId,
      runId,
      runCaseId: rcId,
      displayId: rc.displayId,
      stay,
      body,
      draft: values,
      seen: seen !== undefined ? seen : rc.lastResultId,
      previous: rc,
    });
    if (!kept) {
      notifyWarning(
        translateNow(
          'This computer could not keep the result. Do not close this page until it is saved.',
        ),
      );
    }
    // The unmount clean-up must not write the sent values back as a draft.
    draftRef.current = values;
    baseRef.current = values;
    setEdit(null);
    store.set(rcId, null);
  };

  const setStatus = (status: ExecutedStatus) => {
    if (editable) update({ status });
  };

  useImperativeHandle(ref, () => ({
    caseId: rcId,
    setStatus,
    save: ({ next, status }) => save(next, status),
    getDraft: () => draftRef.current,
    addWaiting,
  }));

  const toggleTimer = () => {
    // Start by hand also ends a run-wide pause.
    if (!running) timer?.resume();
    setEdit((cur) => {
      const d = cur ?? base;
      return d.timerStartedAt === null ? { ...d, timerStartedAt: Date.now() } : pauseTimer(d);
    });
  };

  const resetResult = () =>
    confirmAction({
      title: translateNow('Reset {displayId} to untested?', { displayId: rc.displayId }),
      message:
        'The current result, actual result, remark, elapsed time and step results are cleared. Earlier results stay in the history.',
      confirmLabel: 'Reset',
      danger: true,
      onConfirm: () => {
        const stepResults = rc.steps.map(() => ({ status: 'untested' as const, actual: '' }));
        send(
          {
            status: 'untested',
            actualResult: '',
            remark: '',
            elapsedSec: 0,
            waitingSec: 0,
            timerStartedAt: null,
            stepResults,
            seen: rc.lastResultId,
          },
          {
            status: 'untested',
            actualResult: null,
            remark: null,
            elapsedSec: null,
            waitingSec: null,
            ...(stepCount > 0 && { stepResults: null }),
          },
          true,
        );
      },
    });

  const applyKept = () => {
    const kept = unsent?.kept;
    if (!kept) return;
    // The other result is on screen now, so the draft is entered on top of it.
    setEdit({ ...kept, seen: rc.lastResultId });
    outbox.dropKept(rcId);
  };

  return {
    draft,
    base,
    dirty,
    suggested,
    effective,
    needsResult: asked && effective === 'untested',
    textAsked,
    saving,
    unsent,
    applyKept,
    dropKept: () => outbox.dropKept(rcId),
    running,
    update,
    setStepResult,
    setStepResults,
    setStatus,
    save,
    addWaiting,
    toggleTimer,
    resetTimer: () => update({ elapsedSec: 0, waitingSec: 0, timerStartedAt: null }),
    discard: () => setEdit(null),
    resetResult,
  };
}
