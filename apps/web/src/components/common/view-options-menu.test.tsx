import { describe, expect, it, jest } from '@jest/globals';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '@/test/render';
import { ViewOptionsMenu } from './view-options-menu';

const COLUMNS = [
  { id: 'id', label: 'ID', locked: true },
  { id: 'plan', label: 'Plan' },
  { id: 'tester', label: 'Tester' },
];

async function open(pinned: string[], changed: boolean) {
  const onToggle = jest.fn();
  const onReset = jest.fn();
  const { user } = renderWithProviders(
    <ViewOptionsMenu
      columns={COLUMNS}
      hidden={new Set(['tester'])}
      onToggle={jest.fn()}
      onReset={onReset}
      pins={{ columns: COLUMNS, pinned, changed, onToggle }}
    />,
  );
  await user.click(screen.getByRole('button', { name: 'View' }));
  return { user, onToggle, onReset };
}

describe('ViewOptionsMenu with pinned columns', () => {
  it('offers the shown columns to pin, the always shown ones too', async () => {
    const { user, onToggle } = await open(['id'], false);
    expect(screen.getByText('Pinned columns')).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: 'Reset to default' })).toBeInTheDocument();
    // The second ID and Plan are the pins; a hidden column cannot be pinned.
    expect(screen.getAllByRole('menuitemcheckbox', { name: /^ID/ })[1]).toBeChecked();
    expect(screen.getAllByRole('menuitemcheckbox', { name: 'Tester' })).toHaveLength(1);
    await user.click(screen.getAllByRole('menuitemcheckbox', { name: 'Plan' })[1]!);
    expect(onToggle).toHaveBeenCalledWith('plan');
  });

  it('puts changed pins back with Reset', async () => {
    const { user, onReset } = await open([], true);
    await user.click(screen.getByRole('menuitem', { name: 'Reset to default' }));
    expect(onReset).toHaveBeenCalled();
  });
});
