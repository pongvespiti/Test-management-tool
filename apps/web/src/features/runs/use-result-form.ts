'use client';

import type { ExecutedStatus, RunCaseDTO, StepResultDTO } from '@tmt/shared';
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
import { useSetResult } from '@/services/runs';
import {
  draftFromCase,
  pauseTimer,
  sameDraft,
  settleDraft,
  type DraftStore,
  type ResultDraft,
} from './drafts';
import { buildResultBody } from './result-body';
import { useRunTimer, useRunTimerState } from './run-timer';

export interface ResultFormHandle {
  setStatus: (status: ExecutedStatus) => void;
  /** Saves the result; `next` moves on at once (the save completes in the background). */
  save: (opts: { next: boolean }) => void;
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
}

/** Everything a result form shows or does; the panels only draw it. */
export interface ResultFormState {
  /** The tester's edits laid over the saved values. */
  draft: ResultDraft;
  /** The saved values. */
  base: ResultDraft;
  /** Something other than a running timer differs from the saved values. */
  dirty: boolean;
  saving: boolean;
  /** `Date.now()` of the last successful save (cleared after a moment). */
  savedAt: number | null;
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
  }: UseResultFormOptions,
  ref?: Ref<ResultFormHandle>,
): ResultFormState {
  const { projectId } = useProject();
  const setResult = useSetResult(projectId);
  const base = useMemo(() => draftFromCase(rc), [rc]);
  /** The tester's edits; null = follow the saved values. */
  const [edit, setEdit] = useState<ResultDraft | null>(() => store.get(rc.id));
  const draft = edit ?? base;
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const draftRef = useRef(draft);
  const baseRef = useRef(base);
  const mounted = useRef(true);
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

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      // Leaving the case: stop the timer, keep what was entered as a draft.
      const d = draftRef.current;
      if (d.timerStartedAt !== null) {
        const settled = settleDraft(d, baseRef.current);
        store.set(rcId, sameDraft(settled, baseRef.current) ? null : settled);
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

  useEffect(() => {
    store.set(rcId, sameDraft(draft, base) ? null : draft);
  }, [store, rcId, draft, base]);

  useEffect(() => {
    if (savedAt === null) return;
    const hide = window.setTimeout(() => setSavedAt(null), 2500);
    return () => window.clearTimeout(hide);
  }, [savedAt]);

  // A running timer alone is not an edit; time already counted is.
  const dirty = !sameDraft({ ...draft, timerStartedAt: base.timerStartedAt }, base);
  const update = (patch: Partial<ResultDraft>) =>
    setEdit((cur) => ({ ...(cur ?? base), ...patch }));
  const setStepResult = (index: number, patch: Partial<StepResultDTO>) =>
    setEdit((cur) => {
      const d = cur ?? base;
      return {
        ...d,
        stepResults: d.stepResults.map((s, i) => (i === index ? { ...s, ...patch } : s)),
      };
    });

  const setStepResults = (stepResults: StepResultDTO[]) =>
    setEdit((cur) => ({ ...(cur ?? base), stepResults }));

  const addWaiting = (seconds: number) => {
    if (!editable || seconds <= 0) return;
    setEdit((cur) => {
      const d = cur ?? baseRef.current;
      return { ...d, waitingSec: d.waitingSec + Math.floor(seconds) };
    });
  };

  const save = (next: boolean) => {
    if (!editable) return;
    const d = pauseTimer(draftRef.current);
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
    // Only time was counted and no result chosen: moving on keeps the time as a draft.
    const onlyTime =
      d.status === 'untested' &&
      sameDraft({ ...d, elapsedSec: b.elapsedSec, waitingSec: b.waitingSec }, b);
    if (next && (!changed || onlyTime)) {
      onNext();
      return;
    }
    if (!next && !changed && d.status === 'untested') return;
    const body = buildResultBody(d, b, stepCount);
    setEdit(d);
    store.set(rcId, changed ? d : null);
    setSaving(true);
    const pending = setResult.mutateAsync({ runId, runCaseId: rcId, ...body });
    if (next) onNext();
    pending
      .then(() => {
        const stored = store.get(rcId);
        if (!stored || sameDraft(stored, d)) store.set(rcId, null);
        if (!mounted.current) return;
        // Saved: follow the server row again unless the tester typed on meanwhile.
        setEdit((cur) => (cur && !sameDraft(cur, d) ? cur : null));
        setSavedAt(Date.now());
      })
      .catch((err) =>
        notifyError(err, translateNow('Could not save {displayId}', { displayId: rc.displayId })),
      )
      .finally(() => {
        if (mounted.current) setSaving(false);
      });
  };

  const setStatus = (status: ExecutedStatus) => {
    if (editable) update({ status });
  };

  useImperativeHandle(ref, () => ({
    setStatus,
    save: ({ next }) => save(next),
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
        setEdit({
          status: 'untested',
          actualResult: '',
          remark: '',
          elapsedSec: 0,
          waitingSec: 0,
          timerStartedAt: null,
          stepResults: rc.steps.map(() => ({ status: 'untested', actual: '' })),
        });
        setSaving(true);
        return setResult
          .mutateAsync({
            runId,
            runCaseId: rcId,
            status: 'untested',
            actualResult: null,
            remark: null,
            elapsedSec: null,
            waitingSec: null,
            ...(stepCount > 0 && { stepResults: null }),
          })
          .then(() => {
            store.set(rcId, null);
            if (mounted.current) setEdit(null);
          })
          .catch((err) =>
            notifyError(
              err,
              translateNow('Could not reset {displayId}', { displayId: rc.displayId }),
            ),
          )
          .finally(() => {
            if (mounted.current) setSaving(false);
          });
      },
    });

  return {
    draft,
    base,
    dirty,
    saving,
    savedAt,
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
