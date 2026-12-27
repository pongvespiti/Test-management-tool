import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { screen } from '@testing-library/react';
import { freezeToday } from '@/features/catalog/test-fixtures';
import { renderWithProviders } from '@/test/render';
import { DateInput } from './date-input';

describe('DateInput', () => {
  beforeEach(() => {
    freezeToday();
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  const years = async (max?: string) => {
    const { user } = renderWithProviders(
      <DateInput value={null} onChange={() => undefined} max={max} />,
    );
    await user.click(screen.getByRole('button', { name: 'Pick a date' }));
    const list = await screen.findByRole('combobox', { name: /year/i });
    return [...list.querySelectorAll('option')].map((o) => o.textContent);
  };

  it('offers the years to come, so a plan made in December can end next year', async () => {
    expect(await years()).toContain('2027');
  });

  it('ends with the last day that can be chosen', async () => {
    expect((await years('2026-12-22')).at(-1)).toBe('2026');
  });
});
