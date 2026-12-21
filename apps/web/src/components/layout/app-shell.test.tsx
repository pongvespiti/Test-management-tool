import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, screen } from '@testing-library/react';
import { jsonResponse, renderWithProviders } from '@/test/render';
import { AppShell, MAIN_ID } from './app-shell';

describe('AppShell skip link', () => {
  it('is the first focusable element and moves focus to the main landmark', () => {
    globalThis.fetch = jest.fn(() => Promise.resolve(jsonResponse({}))) as typeof fetch;
    const { container } = renderWithProviders(
      <AppShell>
        <p>page body</p>
      </AppShell>,
    );
    const link = screen.getByRole('link', { name: 'Skip to main content' });
    const focusable = container.querySelectorAll('a[href], button');
    expect(focusable[0]).toBe(link);
    const main = screen.getByRole('main');
    expect(main).toHaveAttribute('id', MAIN_ID);
    expect(main).toHaveAttribute('tabindex', '-1');
    expect(link).toHaveAttribute('href', `#${MAIN_ID}`);
    // Hidden until focused, using theme tokens only.
    expect(link).toHaveClass('sr-only', 'focus:not-sr-only', 'focus:bg-primary');
    fireEvent.click(link);
    expect(main).toHaveFocus();
  });
});
