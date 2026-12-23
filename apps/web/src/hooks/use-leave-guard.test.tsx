import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { act, screen, waitFor } from '@testing-library/react';
import { StrictMode } from 'react';
import { closeConfirm } from '@/components/common/confirm-host';
import { mockNavigation } from '@/test/navigation';
import { renderWithProviders } from '@/test/render';
import { useLeaveGuard } from './use-leave-guard';

function Page({ active = true, onBack }: { active?: boolean; onBack?: () => void }) {
  useLeaveGuard(active, { message: 'Work is lost.', onBack });
  return null;
}
const open = (page = <Page />) => renderWithProviders(<StrictMode>{page}</StrictMode>);
const question = () => screen.queryByRole('alertdialog');
const button = (name: string) => screen.findByRole('button', { name });

// The question is kept outside React and would open again in the next test.
afterEach(() => act(closeConfirm));

describe('useLeaveGuard on Back', () => {
  it('asks every time until the person leaves', async () => {
    const browser = mockNavigation();
    const { user } = open();
    for (let i = 0; i < 2; i++) {
      act(() => browser.back());
      expect(await screen.findByText('Work is lost.')).toBeInTheDocument();
      await user.click(await button('Stay on page'));
      await waitFor(() => expect(question()).not.toBeInTheDocument());
    }
    expect(browser.left).toBe(0);
    act(() => browser.back());
    await user.click(await button('Leave page'));
    expect(browser.left).toBe(1);
    // Still on a guarded page: the answer was for that one step.
    act(() => browser.back());
    expect(browser.left).toBe(1);
  });

  it('asks again when another navigation came before the agreed one', async () => {
    const browser = mockNavigation();
    const { user } = open();
    browser.overtaken = true;
    act(() => browser.back());
    await user.click(await button('Leave page'));
    await waitFor(() => expect(question()).not.toBeInTheDocument());
    act(() => browser.back());
    expect(await screen.findByRole('alertdialog')).toBeInTheDocument();
    expect(browser.left).toBe(0);
  });

  it('does what the place wants instead of asking', () => {
    const browser = mockNavigation();
    const onBack = jest.fn();
    open(<Page onBack={onBack} />);
    act(() => browser.back());
    expect(onBack).toHaveBeenCalledTimes(1);
    expect(question()).not.toBeInTheDocument();
    expect(browser.left).toBe(0);
  });

  it('lets Back through when nothing is unsaved, and to another document', () => {
    const browser = mockNavigation();
    const { rerender } = open();
    act(() => browser.back({ sameDocument: false }));
    expect(browser.left).toBe(1);
    rerender(
      <StrictMode>
        <Page active={false} />
      </StrictMode>,
    );
    act(() => browser.back());
    expect(browser.left).toBe(2);
    expect(question()).not.toBeInTheDocument();
  });

  it('takes the question away when the browser lets a second Back through', async () => {
    const browser = mockNavigation();
    open();
    act(() => browser.back());
    expect(await screen.findByRole('alertdialog')).toBeInTheDocument();
    act(() => browser.back({ cancelable: false }));
    expect(browser.left).toBe(1);
    await waitFor(() => expect(question()).not.toBeInTheDocument());
  });

  it('works in a browser without the Navigation API as before', () => {
    expect(() => open()).not.toThrow();
  });
});
