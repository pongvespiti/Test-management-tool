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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from './dropdown-menu';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from './sheet';

type Kind = 'dialog' | 'sheet' | 'alert';

/** A controlled overlay (no Trigger), opened from a plain button or a menu like most pages do. */
function Page({ kind, from = 'button' }: { kind: Kind; from?: 'button' | 'menu' }) {
  const [open, setOpen] = useState(false);
  const show = () => setOpen(true);
  return (
    <>
      {from === 'button' && <button onClick={show}>Open it</button>}
      {from === 'menu' && (
        <DropdownMenu>
          <DropdownMenuTrigger>Actions</DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem onSelect={show}>Edit</DropdownMenuItem>
            <DropdownMenuSub>
              <DropdownMenuSubTrigger>More</DropdownMenuSubTrigger>
              <DropdownMenuSubContent>
                <DropdownMenuItem onSelect={show}>Move</DropdownMenuItem>
              </DropdownMenuSubContent>
            </DropdownMenuSub>
          </DropdownMenuContent>
        </DropdownMenu>
      )}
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

  it.each(['dialog', 'sheet', 'alert'] as const)(
    '%s opened from a menu gives focus back to the button of the menu',
    async (kind) => {
      const user = userEvent.setup();
      render(<Page kind={kind} from="menu" />);
      const trigger = screen.getByRole('button', { name: 'Actions' });
      trigger.focus();
      await user.keyboard('{Enter}');
      expect(await screen.findByRole('menuitem', { name: 'Edit' })).toHaveFocus();
      await user.keyboard('{Enter}');
      expect(await screen.findByText('Title')).toBeInTheDocument();
      await user.keyboard('{Escape}');
      expect(screen.queryByText('Title')).not.toBeInTheDocument();
      expect(trigger).toHaveFocus();
    },
  );

  it('goes back to the button of the menu from a submenu too', async () => {
    const user = userEvent.setup();
    render(<Page kind="dialog" from="menu" />);
    const trigger = screen.getByRole('button', { name: 'Actions' });
    trigger.focus();
    await user.keyboard('{Enter}{ArrowDown}{ArrowRight}');
    expect(await screen.findByRole('menuitem', { name: 'Move' })).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(await screen.findByText('Title')).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(trigger).toHaveFocus();
  });
});
