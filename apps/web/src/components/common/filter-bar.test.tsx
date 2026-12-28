import { describe, expect, it, jest } from '@jest/globals';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FilterBar, type FilterField } from './filter-bar';

function filter(id: string, chip: string | null): FilterField {
  return {
    id,
    label: id,
    chip,
    onRemove: jest.fn(),
    menu: <input aria-label={`pick ${id}`} />,
  };
}

function setup(filters: FilterField[], props: Partial<Parameters<typeof FilterBar>[0]> = {}) {
  const onClearAll = jest.fn();
  render(
    <FilterBar
      search={<input aria-label="search" />}
      filters={filters}
      onClearAll={onClearAll}
      below={<p>8 runs</p>}
      view={<button type="button">View</button>}
      {...props}
    />,
  );
  return { onClearAll, user: userEvent.setup() };
}

describe('FilterBar', () => {
  it('hides "+ Filter" when the filters are only set from outside, chips stay', () => {
    setup([filter('a', 'One')], { addable: false });
    expect(screen.queryByRole('button', { name: 'Filter' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Change filter a' })).toBeInTheDocument();
  });

  it('shows a "Name: value" chip per filter in use on the same line', () => {
    setup([filter('a', 'One'), filter('b', null), filter('c', 'Three')]);
    expect(screen.getByRole('button', { name: 'Change filter a' })).toHaveTextContent('a: One');
    expect(screen.getByRole('button', { name: 'Change filter c' })).toHaveTextContent('c: Three');
    expect(screen.queryByRole('button', { name: 'Change filter b' })).not.toBeInTheDocument();
    expect(screen.getByText('8 runs')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'View' })).toBeInTheDocument();
  });

  it('folds chips beyond maxChips into "+N more", each still removable', async () => {
    const c = filter('c', '3');
    const { user } = setup([filter('a', '1'), filter('b', '2'), c]);
    expect(screen.getAllByRole('button', { name: /^Change filter/ })).toHaveLength(2);
    await user.click(screen.getByRole('button', { name: '1 more filters: c' }));
    expect(screen.getByText('Also filtering by')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Remove filter c' }));
    expect(c.onRemove).toHaveBeenCalledTimes(1);
  });

  it('removes one filter from its chip and all of them with Clear all', async () => {
    const a = filter('a', 'One');
    const { user, onClearAll } = setup([a, filter('b', 'Two')]);
    await user.click(screen.getByRole('button', { name: 'Remove filter a' }));
    expect(a.onRemove).toHaveBeenCalledTimes(1);
    await user.click(screen.getByRole('button', { name: 'Clear all' }));
    expect(onClearAll).toHaveBeenCalledTimes(1);
  });

  it('hides Clear all when no filter is in use', () => {
    setup([filter('a', null)]);
    expect(screen.queryByRole('button', { name: 'Clear all' })).not.toBeInTheDocument();
  });

  it('"+ Filter" lists the filters (searchable, in use marked) and opens the picked menu', async () => {
    const { user } = setup([filter('Plan', 'P1'), filter('Build', null)]);
    await user.click(screen.getByRole('button', { name: 'Filter' }));
    const menu = screen.getByRole('menu', { name: 'Filter by…' });
    expect(within(menu).getByRole('menuitem', { name: /Plan/ })).toHaveTextContent('in use');
    await user.type(screen.getByRole('textbox', { name: 'Filter by…' }), 'bui');
    expect(within(menu).queryByRole('menuitem', { name: /Plan/ })).not.toBeInTheDocument();
    await user.click(within(menu).getByRole('menuitem', { name: 'Build' }));
    expect(screen.getByRole('textbox', { name: 'pick Build' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Build' }));
    expect(screen.getByRole('menu', { name: 'Filter by…' })).toBeInTheDocument();
  });

  it('gives a menu that is a function the way to close, and starts at the list again', async () => {
    const closing: FilterField = {
      ...filter('Build', null),
      menu: (close) => (
        <button type="button" onClick={close}>
          Done
        </button>
      ),
    };
    const { user } = setup([closing]);
    const add = screen.getByRole('button', { name: 'Filter' });
    await user.click(add);
    await user.click(screen.getByRole('menuitem', { name: 'Build' }));
    await user.click(screen.getByRole('button', { name: 'Done' }));
    await waitFor(() => expect(add).toHaveFocus());
    expect(screen.queryByRole('button', { name: 'Done' })).not.toBeInTheDocument();
    await user.click(add);
    expect(screen.getByRole('menuitem', { name: 'Build' })).toBeInTheDocument();
  });

  it('a chip opens its own menu', async () => {
    const { user } = setup([filter('a', 'One')]);
    await user.click(screen.getByRole('button', { name: 'Change filter a' }));
    expect(screen.getByRole('textbox', { name: 'pick a' })).toBeInTheDocument();
  });

  it('puts the chips in a line of their own, and leaves out of the list what is chosen elsewhere', async () => {
    const chosen = { ...filter('Eco', 'Read only'), chipOnly: true };
    const { user } = setup([chosen, filter('b', null)], { chipsBelow: true });
    expect(screen.getByRole('button', { name: 'Change filter Eco' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Filter' }));
    const list = within(await screen.findByRole('dialog'));
    expect(list.getByRole('menuitem', { name: 'b' })).toBeInTheDocument();
    expect(list.queryByRole('menuitem', { name: /^Eco/ })).not.toBeInTheDocument();
  });

  it('keeps the focus when the keyboard opens a filter, goes back and clears all', async () => {
    const { user } = setup([filter('Plan', 'P1'), filter('Build', null)]);
    const add = screen.getByRole('button', { name: 'Filter' });
    await user.click(add);
    screen.getByRole('menuitem', { name: 'Build' }).focus();
    await user.keyboard('{Enter}');
    expect(screen.getByRole('button', { name: 'Build' })).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(screen.getByRole('textbox', { name: 'Filter by…' })).toHaveFocus();
    await user.keyboard('{Escape}');
    screen.getByRole('button', { name: 'Clear all' }).focus();
    await user.keyboard('{Enter}');
    expect(add).toHaveFocus();
  });
});
