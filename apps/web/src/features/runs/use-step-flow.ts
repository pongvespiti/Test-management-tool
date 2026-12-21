'use client';

import type { StepResultDTO } from '@tmt/shared';
import { useEffect, useRef, useState, type RefObject } from 'react';
import {
  isJudged,
  isMarkAllKey,
  markUntestedOk,
  missingNote,
  nextUntested,
  stepStatusFromCode,
  type StepStatus,
} from './step-flow';

export interface StepFlowOptions {
  results: StepResultDTO[];
  editable: boolean;
  setStepResult: (index: number, patch: Partial<StepResultDTO>) => void;
  setStepResults: (results: StepResultDTO[]) => void;
  /** The element that holds the steps table (to find a note box or a row). */
  containerRef: RefObject<HTMLElement | null>;
  /** 0-based step to start on and scroll to (a link from a defect); null = the first untested. */
  initialStep?: number | null;
}

/**
 * What the tester does in the steps table: which step is current, judging a step (and moving on
 * to the next one without a result), Mark all OK with its Undo, and the keys that drive them.
 * The results themselves stay in the result form's draft.
 */
export function useStepFlow({
  results,
  editable,
  setStepResult,
  setStepResults,
  containerRef,
  initialStep = null,
}: StepFlowOptions) {
  const count = results.length;
  const linked =
    initialStep !== null && initialStep >= 0 && initialStep < count ? initialStep : null;
  const [current, setCurrent] = useState<number | null>(() => linked ?? nextUntested(results, -1));
  /** Step results from before the last Mark all OK; null once anything else changes them. */
  const [undoTo, setUndoTo] = useState<StepResultDTO[] | null>(null);
  /** A save was refused because an NG step has no note: show the required message. */
  const [attempted, setAttempted] = useState(false);

  // The first run scrolls only when a link named the step (to the middle, so the step and its
  // neighbours show); otherwise the page stays where it is. Later changes keep the step in view.
  const first = useRef(true);
  useEffect(() => {
    const row = () => containerRef.current?.querySelector(`[data-step-row="${current}"]`);
    if (first.current) {
      first.current = false;
      if (linked !== null) row()?.scrollIntoView?.({ block: 'center' });
      return;
    }
    if (current === null) return;
    row()?.scrollIntoView?.({ block: 'nearest' });
  }, [current, containerRef, linked]);

  const focusNote = (index: number) =>
    window.setTimeout(() => {
      const box = containerRef.current?.querySelector<HTMLTextAreaElement>(
        `[data-step-note="${index}"]`,
      );
      box?.focus();
      box?.scrollIntoView?.({ block: 'nearest' });
    }, 0);

  /** Sets a step's result and makes the next step without one current. */
  const judge = (index: number, status: StepStatus, toggle: boolean) => {
    const was = results[index]?.status;
    const next = toggle && was === status ? 'untested' : status;
    setStepResult(index, { status: next });
    setUndoTo(null);
    if (next === 'untested') {
      setCurrent(index);
      return;
    }
    const updated = results.map((r, i) => (i === index ? { ...r, status: next } : r));
    setCurrent(nextUntested(updated, index));
    if (next === 'ng') focusNote(index);
  };

  const markAllOk = () => {
    if (!results.some((r) => !isJudged(r))) return;
    setUndoTo(results);
    setStepResults(markUntestedOk(results));
    setCurrent(null);
  };

  const undo = () => {
    if (!undoTo) return;
    setStepResults(undoTo);
    setCurrent(nextUntested(undoTo, -1));
    setUndoTo(null);
  };

  /** Editing a note changes the results, so an earlier Undo would overwrite the typed text. */
  const setNote = (index: number, actual: string) => {
    setStepResult(index, { actual });
    setUndoTo(null);
  };

  const move = (delta: 1 | -1) => {
    if (count === 0) return;
    if (current === null) setCurrent(delta > 0 ? 0 : count - 1);
    else setCurrent(Math.min(count - 1, Math.max(0, current + delta)));
  };

  /** Enter in a note box: leave the box and go to the next step (an NG step needs its note first). */
  const finishNote = (index: number) => {
    if (missingNote(results[index])) {
      setAttempted(true);
      return;
    }
    (document.activeElement as HTMLElement | null)?.blur();
    const next = nextUntested(results, index);
    if (next !== null) setCurrent(next);
  };

  /** A save was refused: bring the tester to the NG step without a note. */
  const showMissingNote = (index: number) => {
    setAttempted(true);
    setCurrent(index);
    focusNote(index);
  };

  /** Keys of the Run page that belong to the steps; true = used. Not called while typing. */
  const handleKey = (e: KeyboardEvent): boolean => {
    if (!editable || count === 0) return false;
    // Holding a key must not judge every step in turn.
    if (e.repeat && (e.code === 'Digit1' || e.code === 'Digit2' || e.code === 'Digit3'))
      return true;
    if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.code === 'KeyZ') {
      if (!undoTo) return false;
      undo();
      return true;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return false;
    if (isMarkAllKey(e)) {
      markAllOk();
      return true;
    }
    if (e.shiftKey) return false;
    const status = stepStatusFromCode(e.code);
    if (status) {
      if (current === null) return false;
      judge(current, status, false);
      return true;
    }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      move(e.key === 'ArrowDown' ? 1 : -1);
      return true;
    }
    return false;
  };

  return {
    current,
    setCurrent,
    judge,
    setNote,
    markAllOk,
    undo,
    canUndo: undoTo !== null,
    finishNote,
    showMissingNote,
    attempted,
    handleKey,
  };
}
