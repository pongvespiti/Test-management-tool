'use client';

import { Loader2 } from 'lucide-react';
import { useState, useSyncExternalStore, type ReactNode } from 'react';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { translateNow, useT } from '@/lib/i18n';

interface ConfirmRequest {
  title: string;
  message: ReactNode;
  confirmLabel?: string;
  /** Text of the cancel button (default "Cancel"). */
  cancelLabel?: string;
  /** Red confirm button (delete-like actions). */
  danger?: boolean;
  /** Only tells something: one button (default "Close") and no Cancel. */
  notice?: boolean;
  onConfirm?: () => void | Promise<unknown>;
}

let current: ConfirmRequest | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

/**
 * Opens a confirmation dialog; `onConfirm` runs only after the user confirms. Returns what takes
 * this question away again, for a page that may go away under it; a later question stays.
 */
export function confirmAction(request: ConfirmRequest): () => void {
  current = request;
  emit();
  return () => {
    if (current === request) closeConfirm();
  };
}

/** "run R-1" → the kind of thing ("run") in the language in use, then its name as written. */
function nameOfWhat(what: string): string {
  const named = /^(test case|test plan|the view|server feature|\w+) (.+)$/.exec(what);
  return named ? `${translateNow(named[1]!)} ${named[2]}` : translateNow(what);
}

/** Standard "Delete …? This cannot be undone." confirmation. */
export function confirmDelete(
  what: string,
  onConfirm: () => void | Promise<unknown>,
  extra?: ReactNode,
): void {
  confirmAction({
    title: translateNow('Delete {what}?', { what: nameOfWhat(what) }),
    message: (
      <>
        {translateNow('This cannot be undone.')}
        {extra}
      </>
    ),
    confirmLabel: 'Delete',
    danger: true,
    onConfirm,
  });
}

/** Takes the open question away without an answer, for a page that goes away under it. */
export function closeConfirm(): void {
  current = null;
  emit();
}

/** Renders the pending confirmation (mounted once in the app providers). */
export function ConfirmHost() {
  const t = useT();
  const request = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => current,
    () => null,
  );
  const [busy, setBusy] = useState(false);
  return (
    <AlertDialog open={!!request} onOpenChange={(open) => !open && !busy && closeConfirm()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{request && t(request.title)}</AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="text-sm text-muted-foreground">
              {typeof request?.message === 'string' ? t(request.message) : request?.message}
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          {!request?.notice && (
            <AlertDialogCancel disabled={busy}>
              {t(request?.cancelLabel ?? 'Cancel')}
            </AlertDialogCancel>
          )}
          <Button
            variant={request?.danger ? 'destructive' : 'default'}
            disabled={busy}
            onClick={async () => {
              if (!request) return;
              setBusy(true);
              try {
                await request.onConfirm?.();
              } finally {
                setBusy(false);
                // onConfirm may have opened a follow-up confirmation: keep that one open.
                if (current === request) closeConfirm();
              }
            }}
          >
            {busy && <Loader2 className="animate-spin" />}
            {t(request?.confirmLabel ?? (request?.notice ? 'Close' : 'Confirm'))}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
