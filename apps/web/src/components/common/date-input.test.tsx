import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { mockApi, testOptions } from '@/features/cases/test-utils';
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

  const withLimit = (dateYearsAhead: number) => {
    const options = testOptions();
    return mockApi({
      'GET /options': { ...options, limits: { ...options.limits, dateYearsAhead } },
    });
  };

  const years = async (max?: string) => {
    const { user } = renderWithProviders(
      <DateInput value={null} onChange={() => undefined} max={max} />,
    );
    await user.click(screen.getByRole('button', { name: 'Pick a date' }));
    const list = await screen.findByRole('combobox', { name: /year/i });
    return [...list.querySelectorAll('option')].map((o) => o.textContent);
  };

  it('offers the years to come, so a plan made in December can end next year', async () => {
    mockApi({});
    expect(await years()).toContain('2027');
  });

  it('goes as many years ahead as the server says, and reads that only when it is opened', async () => {
    const api = withLimit(3);
    const { user } = renderWithProviders(<DateInput value={null} onChange={() => undefined} />);
    expect(api.find('GET', '/options')).toHaveLength(0);
    await user.click(screen.getByRole('button', { name: 'Pick a date' }));
    const list = await screen.findByRole('combobox', { name: /year/i });
    expect(list.querySelector('option:last-child')).toHaveTextContent('2029');
  });

  it('still reaches a chosen day that is further away than the limit', async () => {
    withLimit(1);
    const { user } = renderWithProviders(
      <DateInput value="2031-05-04" onChange={() => undefined} clearable={false} />,
    );
    await user.click(screen.getByRole('button', { name: /2031/ }));
    const list = await screen.findByRole('combobox', { name: /year/i });
    expect(list).toHaveValue('2031');
  });

  it('works without the limit and without a query client: the arrows have no end', async () => {
    const onChange = jest.fn();
    render(<DateInput value="2026-12-22" onChange={onChange} clearable={false} />);
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: /2026/ }));
    expect(screen.queryByRole('combobox', { name: /year/i })).toBeNull();
    await user.click(screen.getByRole('button', { name: /next month/i }));
    await waitFor(() => expect(screen.getByText(/January 2027/)).toBeInTheDocument());
    await user.click(screen.getByRole('button', { name: /January 15/ }));
    expect(onChange).toHaveBeenCalledWith('2027-01-15');
  });

  it('ends with the last day that can be chosen', async () => {
    expect((await years('2026-12-22')).at(-1)).toBe('2026');
  });
});
