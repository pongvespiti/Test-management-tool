'use client';

import type { ExecutedStatus } from '@tmt/shared';
import { useCallback, useEffect, useEffectEvent, useRef, type RefObject } from 'react';
import { resultFromCode } from '@/components/common/result-buttons';
import { isInDropdown, isInteractive, isModalOpen, isTextEntry } from '../collab/dom';
import type { ResultFormHandle } from './use-result-form';
import { isInUnitBox } from './unit/shortcuts';

/** Keys pressed while the chosen case was not on screen yet: at most one result and one Enter. */
interface HeldKeys {
  caseId: number;
  status?: ExecutedStatus;
  enter?: boolean;
}

/**
 * The keyboard of the run page. All keys are read from the physical key (`event.code`), so they
 * work with a Thai layout; they are off in text fields, menus, dialogs and the unit box.
 */
export function useRunKeys({
  currentRef,
  canExecute,
  move,
  nextUntested,
  onEscape,
  onFocusKey,
  onViewAll,
}: {
  /** The case chosen last (the URL, and so the panel, follows a moment later). */
  currentRef: RefObject<number | null>;
  canExecute: boolean;
  move: (delta: 1 | -1) => boolean;
  /** U: open the next case still to test. */
  nextUntested: () => void;
  /** Esc, after menus, dialogs and the unit editor have had it: true = used. */
  onEscape?: (target: EventTarget | null) => boolean;
  /** F: enter or leave the focus view. */
  onFocusKey?: () => void;
  /** E: all environment values (focus view). */
  onViewAll?: () => void;
}) {
  /** The form of the case on screen. */
  const formRef = useRef<ResultFormHandle | null>(null);
  const held = useRef<HeldKeys | null>(null);
  /** Ref of the form: keys pressed before it was there are applied when it is. */
  const attachForm = useCallback(
    (handle: ResultFormHandle | null) => {
      formRef.current = handle;
      if (!handle || !held.current) return;
      // After the commit, when the form's own values are the ones of its case.
      window.setTimeout(() => {
        const keys = held.current;
        const form = formRef.current;
        if (!keys) return;
        // Another case was chosen meanwhile: keys meant for the one left behind are dropped.
        if (keys.caseId !== currentRef.current) {
          held.current = null;
          return;
        }
        if (form?.caseId !== keys.caseId) return;
        held.current = null;
        if (keys.enter) form.save({ next: true, status: keys.status });
        else if (keys.status) form.setStatus(keys.status);
      }, 0);
    },
    [currentRef],
  );
  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.defaultPrevented || e.isComposing) return;
    if (isModalOpen() || isInDropdown(e.target)) return;
    if (e.key === 'Escape') {
      if (!e.repeat && onEscape?.(e.target)) e.preventDefault();
      return;
    }
    if (isInUnitBox(e.target)) return;
    const plain = !e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey && !isTextEntry(e.target);
    const view = e.code === 'KeyF' ? onFocusKey : e.code === 'KeyE' ? onViewAll : undefined;
    if (plain && view) {
      e.preventDefault();
      if (!e.repeat) view();
      return;
    }
    if (e.target instanceof Element && e.target.closest('[data-run-side]')) return;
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
    if (canExecute && form?.stepKey?.(e)) {
      e.preventDefault();
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'KeyU' && !e.shiftKey) {
      e.preventDefault();
      // An Enter is waiting for this case: moving on now would lose a save that looks done.
      if (e.repeat || (held.current?.enter && held.current.caseId === caseId && !form)) return;
      nextUntested();
      if (held.current && held.current.caseId !== currentRef.current) held.current = null;
      return;
    }
    const down = e.code === 'KeyJ' || e.key === 'ArrowDown';
    const up = e.code === 'KeyK' || e.key === 'ArrowUp';
    // An Enter is waiting for this case: moving on now would lose a save that looks done.
    if ((down || up) && held.current?.enter && held.current.caseId === caseId && !form) {
      e.preventDefault();
      return;
    }
    if (down || up) {
      e.preventDefault();
      move(down ? 1 : -1);
      // Keys held for a case that was left behind are not for the next visit of it.
      if (held.current && held.current.caseId !== currentRef.current) held.current = null;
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
  // A click is a choice made by hand: nothing typed for a case on its way is kept after it.
  useEffect(() => {
    const drop = () => {
      held.current = null;
    };
    window.addEventListener('pointerdown', drop, true);
    return () => window.removeEventListener('pointerdown', drop, true);
  }, []);
  return { formRef, attachForm };
}
