/** For tests of "ask before leaving when typed work would be lost". */
import { afterEach, expect } from '@jest/globals';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';
import { closeConfirm } from '@/components/common/confirm-host';

// The question is kept outside React and would open again in the next test.
afterEach(() => act(closeConfirm));

export const question = () => screen.queryByRole('alertdialog');

/** Answers the open question and waits until it is gone. */
export async function answer(user: UserEvent, name: string): Promise<void> {
  await user.click(await screen.findByRole('button', { name }));
  await waitFor(() => expect(question()).not.toBeInTheDocument());
}

/** A press on the dimmed page around the dialog on top. */
export async function pressOutside(user: UserEvent): Promise<void> {
  const overlays = document.querySelectorAll<HTMLElement>('[data-slot="dialog-overlay"]');
  await user.click(overlays[overlays.length - 1]!);
}

/** A plain click on a link of the app, wherever it stands on the page. */
export function clickAppLink(href = '/projects/3/runs'): void {
  const link = document.body.appendChild(document.createElement('a'));
  link.href = href;
  fireEvent.click(link);
  link.remove();
}
