'use client';

import { useImperativeHandle, useRef, type RefObject } from 'react';
import { confirmAction } from '@/components/common/confirm-host';
import { useLeaveGuard } from '@/hooks/use-leave-guard';
import { translateNow } from '@/lib/i18n';

/** Where a form tells the dialog around it how closing goes. */
export type CloseRef = RefObject<(() => void) | null>;

/** "Close without saving?": the question before typed work goes; `message` is translated. */
export function askToClose(onClose: () => void, message?: string): void {
  confirmAction({
    title: translateNow('Close without saving?'),
    message: message ?? translateNow('What you typed is not saved and will be lost.'),
    confirmLabel: translateNow('Close without saving'),
    cancelLabel: translateNow('Keep editing'),
    onConfirm: onClose,
  });
}

/**
 * For a place that holds typed work and closes (a dialog, a panel). The returned `requestClose`
 * is for X, Escape, a press outside and Cancel: it asks first when something would be lost. The
 * same question takes the place of Back, and links of the app and a reload ask too.
 * After a successful save call `onClose` itself, not `requestClose`.
 */
export function useCloseGuard({
  changed,
  saving = false,
  message,
  onClose,
  ask,
  closeRef,
}: {
  /** True only while the place is open and closing it would lose work. */
  changed: boolean;
  /** A save is running: asking to close does nothing. */
  saving?: boolean;
  /** Translated: what is lost or happens; default: the typed text is lost. */
  message?: string;
  onClose: () => void;
  /** The place's own question, in place of "Close without saving?". */
  ask?: () => void;
  /** Set by a form whose dialog is drawn elsewhere (`useFormClose`). */
  closeRef?: CloseRef;
}): () => void {
  const lost = message ?? translateNow('What you typed is not saved and will be lost.');
  const requestClose = () => {
    if (saving) return;
    if (!changed) return onClose();
    if (ask) return ask();
    askToClose(onClose, lost);
  };
  useImperativeHandle(closeRef, () => requestClose);
  useLeaveGuard(changed, { message: lost, onBack: requestClose });
  return requestClose;
}

/**
 * For the dialog around such a form: `closeRef` goes to the form, `requestClose` to the dialog.
 * While the form is not there (still loading) the dialog just closes.
 */
export function useFormClose(onClose: () => void) {
  const closeRef = useRef<(() => void) | null>(null);
  return { closeRef, requestClose: () => (closeRef.current ?? onClose)() };
}
