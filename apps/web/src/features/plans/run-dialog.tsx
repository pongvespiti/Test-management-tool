'use client';

import type { ReactNode } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useFormClose, type CloseRef } from '@/hooks/use-close-guard';

/**
 * The window around a run form. Escape, the cross and a click outside go through the form, which
 * asks when something was typed.
 */
export function RunDialog({
  open,
  onClose,
  title,
  narrow = false,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  /** 620px instead of 780px. */
  narrow?: boolean;
  children: (closeRef: CloseRef) => ReactNode;
}) {
  const { closeRef, requestClose } = useFormClose(onClose);
  return (
    <Dialog open={open} onOpenChange={(o) => !o && requestClose()}>
      <DialogContent
        aria-describedby={undefined}
        className={narrow ? 'sm:max-w-[620px]' : 'sm:max-w-[780px]'}
      >
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        {children(closeRef)}
      </DialogContent>
    </Dialog>
  );
}
