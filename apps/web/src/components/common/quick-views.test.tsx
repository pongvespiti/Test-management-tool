import { describe, expect, it, jest } from '@jest/globals';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QuickViews } from './quick-views';

describe('QuickViews', () => {
  it('shows each view with its count and marks the active one', async () => {
    const onSelect = jest.fn();
    render(
      <QuickViews
        label="Quick views"
        views={[
          { id: 'all', label: 'All', count: 1200 },
          { id: 'open', label: 'Open', count: 3 },
          { id: 'closed', label: 'Closed' },
        ]}
        active="open"
        onSelect={onSelect}
      />,
    );
    const group = screen.getByRole('group', { name: 'Quick views' });
    expect(group).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'All 1,200' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    expect(screen.getByRole('button', { name: 'Open 3' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Closed' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Closed' }));
    expect(onSelect).toHaveBeenCalledWith('closed');
  });

  it('presses none when the filters match no view', () => {
    render(
      <QuickViews
        label="Quick views"
        views={[{ id: 'all', label: 'All' }]}
        active={null}
        onSelect={() => {}}
      />,
    );
    expect(screen.getByRole('button', { name: 'All' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('fills the label values and colours a warning view while it is not pressed', () => {
    render(
      <QuickViews
        label="Quick views"
        views={[
          { id: 'all', label: 'All' },
          {
            id: 'stuck',
            label: 'Stuck > {n} days',
            labelValues: { n: 3 },
            count: 2,
            tone: 'warning',
          },
        ]}
        active="all"
        onSelect={() => {}}
      />,
    );
    expect(screen.getByRole('button', { name: 'Stuck > 3 days 2' })).toHaveClass('text-warning');
  });
});
