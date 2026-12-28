'use client';

import type { ExecutedStatus } from '@tmt/shared';
import { useEffect, useEffectEvent, type RefObject } from 'react';
import { resultFromCode } from '@/components/common/result-buttons';
import { isInDropdown, isInteractive, isModalOpen, isTextEntry } from '../collab/dom';
import type { ResultFormHandle } from './use-result-form';
import { isInUnitBox } from './unit/shortcuts';

/** Keys pressed while the chosen case was not on screen yet: at most one result and one Enter. */
export interface HeldKeys {
  caseId: number;
  status?: ExecutedStatus;
  enter?: boolean;
}

/** Uses the held keys once the form of their case is there (and drops those of another case). */
export function applyHeld(
  held: RefObject<HeldKeys | null>,
  formRef: RefObject<ResultFormHandle | null>,
): void {
  if (!held.current || !formRef.current) return;
  // After the commit, when the form's own values are the ones of its case.
  window.setTimeout(() => {
    const keys = held.current;
    const form = formRef.current;
    if (!keys || form?.caseId !== keys.caseId) return;
    held.current = null;
    if (keys.enter) form.save({ next: true, status: keys.status });
    else if (keys.status) form.setStatus(keys.status);
  }, 0);
}

/**
 * The keyboard of the run page. All keys are read from the physical key (`event.code`), so they
 * work with a Thai layout; they are off in text fields, menus, dialogs and the unit box.
 */
export function useRunKeys({
  formRef,
  held,
  currentRef,
  canExecute,
  move,
}: {
  formRef: RefObject<ResultFormHandle | null>;
  held: RefObject<HeldKeys | null>;
  /** The case chosen last (the URL, and so the panel, follows a moment later). */
  currentRef: RefObject<number | null>;
  canExecute: boolean;
  move: (delta: 1 | -1) => boolean;
}): void {
  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.defaultPrevented || e.isComposing) return;
    if (isModalOpen() || isInDropdown(e.target) || isInUnitBox(e.target)) return;
    const caseId = currentRef.current;
    const form = formRef.current?.caseId === caseId ? formRef.current : null;
    /** Keeps a key for the case that is on its way; a held-down key counts once. */
    const keep = (keys: Omit<HeldKeys, 'caseId'>) => {
      if (caseId === null || e.repeat) return;
      const before = held.current?.caseId === caseId ? held.current : null;
      if (before?.enter) return;
      held.current = { ...before, ...keys, caseId };
    };
    const save = () => {
      e.preventDefault();
      if (!canExecute || e.repeat) return;
      if (form) form.save({ next: true });
      else keep({ enter: true });
    };
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') return save();
    if (isTextEntry(e.target)) return;
    // Steps table keys (1 / 2 / 3, Shift+1, arrows, Ctrl+Z) go first when the case has steps.
    if (form?.stepKey?.(e)) {
      e.preventDefault();
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'KeyJ' || e.key === 'ArrowDown') {
      e.preventDefault();
      move(1);
      return;
    }
    if (e.code === 'KeyK' || e.key === 'ArrowUp') {
      e.preventDefault();
      move(-1);
      return;
    }
    if (e.key === 'Enter') {
      if (!isInteractive(e.target)) save();
      return;
    }
    const status = resultFromCode(e.code);
    if (status && canExecute && !e.shiftKey) {
      e.preventDefault();
      if (e.repeat) return;
      if (form) form.setStatus(status);
      else keep({ status });
    }
  });
  useEffect(() => {
    const handler = (e: KeyboardEvent) => onKey(e);
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);
}
