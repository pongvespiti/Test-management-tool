import { describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogTitle,
} from './alert-dialog';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from './dialog';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from './sheet';

/** A controlled overlay (no Trigger), opened from a plain button like most pages do. */
function Page({ kind }: { kind: 'dialog' | 'sheet' | 'alert' }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)}>Open it</button>
      {kind === 'dialog' && (
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent>
            <DialogTitle>Title</DialogTitle>
            <DialogDescription>Text</DialogDescription>
          </DialogContent>
        </Dialog>
      )}
      {kind === 'sheet' && (
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetContent>
            <SheetTitle>Title</SheetTitle>
            <SheetDescription>Text</SheetDescription>
          </SheetContent>
        </Sheet>
      )}
      {kind === 'alert' && (
        <AlertDialog open={open} onOpenChange={setOpen}>
          <AlertDialogContent>
            <AlertDialogTitle>Title</AlertDialogTitle>
            <p>Text</p>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </>
  );
}

describe('focus return after Esc', () => {
  it.each(['dialog', 'sheet', 'alert'] as const)(
    '%s gives focus back to its opener',
    async (kind) => {
      const user = userEvent.setup();
      render(<Page kind={kind} />);
      const opener = screen.getByRole('button', { name: 'Open it' });
      opener.focus();
      await user.keyboard('{Enter}');
      expect(await screen.findByText('Title')).toBeInTheDocument();
      expect(opener).not.toHaveFocus();
      await user.keyboard('{Escape}');
      expect(screen.queryByText('Title')).not.toBeInTheDocument();
      expect(opener).toHaveFocus();
    },
  );
});
