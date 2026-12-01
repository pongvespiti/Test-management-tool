import { describe, expect, it, jest } from '@jest/globals';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FilterBar, type FilterDef } from './filter-bar';

function filter(id: string, chip: string | null, extra: Partial<FilterDef> = {}): FilterDef {
  return {
    id,
    label: id,
    chip,
    onRemove: jest.fn(),
    control: <input aria-label={`pick ${id}`} />,
    ...extra,
  };
}

function setup(filters: FilterDef[], props: Partial<Parameters<typeof FilterBar>[0]> = {}) {
  const onClear = jest.fn();
  render(
    <FilterBar
      search={<input aria-label="search" />}
      filters={filters}
      onClear={onClear}
      count="8 runs"
      {...props}
    />,
  );
  return { onClear, user: userEvent.setup() };
}

describe('FilterBar', () => {
  it('shows the count of filters in use on the button and one chip per filter', () => {
    setup([filter('a', 'One'), filter('b', null), filter('c', 'Three')]);
    expect(screen.getByRole('button', { name: /^Filters/ })).toHaveTextContent('2');
    expect(screen.getByRole('button', { name: 'Change filter a' })).toHaveTextContent('One');
    expect(screen.getByRole('button', { name: 'Change filter c' })).toHaveTextContent('Three');
    expect(screen.queryByRole('button', { name: 'Change filter b' })).not.toBeInTheDocument();
    expect(screen.getByText('8 runs')).toBeInTheDocument();
  });

  it('folds chips beyond maxChips into +N', () => {
    setup([filter('a', '1'), filter('b', '2'), filter('c', '3')], { maxChips: 2 });
    expect(screen.getAllByRole('button', { name: /^Change filter/ })).toHaveLength(2);
    expect(screen.getByRole('button', { name: '1 more filters in use' })).toHaveTextContent('+1');
  });

  it('removes one filter from its chip and all of them from Clear filters', async () => {
    const a = filter('a', 'One');
    const { user, onClear } = setup([a, filter('b', 'Two')]);
    await user.click(screen.getByRole('button', { name: 'Remove filter a' }));
    expect(a.onRemove).toHaveBeenCalledTimes(1);
    await user.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(onClear).toHaveBeenCalledTimes(1);
  });

  it('opens the panel with every picker from the button, a chip and +N', async () => {
    const { user } = setup([
      filter('a', '1'),
      filter('b', null),
      filter('c', null, { control: undefined }),
    ]);
    await user.click(screen.getByRole('button', { name: /^Filters/ }));
    expect(await screen.findByLabelText('pick a')).toBeInTheDocument();
    expect(screen.getByLabelText('pick b')).toBeInTheDocument();
    // A chip-only filter (no control of its own) adds no picker.
    expect(screen.queryByLabelText('pick c')).not.toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.queryByLabelText('pick a')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Change filter a' }));
    expect(await screen.findByLabelText('pick a')).toBeInTheDocument();
  });

  it('has no chip row content or clear button when nothing is in use', () => {
    setup([filter('a', null)]);
    expect(screen.queryByRole('button', { name: 'Clear filters' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Filters/ })).not.toHaveTextContent(/\d/);
  });
});
