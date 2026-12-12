import { describe, expect, it, jest } from '@jest/globals';
import type { DeviceLibrary, EnvEntryDTO } from '@tmt/shared';
import { screen, within } from '@testing-library/react';
import { renderWithProviders } from '@/test/render';
import { PickFromLibraryDialog } from './pick-from-library-dialog';

const type = (id: string, label: string) => ({ id, label, color: null });
const item = (id: string, typeId: string, value: string, parentId: string | null = null) => ({
  id,
  typeId,
  value,
  parentId,
  note: '',
});

/** Android → Phone A → OS 15 | OS 16 → Build b1 | b2; Unit model U1 | U2 at the top. */
const LIB: DeviceLibrary = {
  types: [
    type('p', 'Platform'),
    type('m', 'Mobile'),
    type('o', 'OS ver'),
    type('b', 'Build'),
    type('u', 'Unit model'),
  ],
  items: [
    item('i1', 'p', 'Android'),
    item('i2', 'm', 'Phone A', 'i1'),
    item('i3', 'o', '15', 'i2'),
    item('i4', 'o', '16', 'i2'),
    item('i5', 'b', 'b1', 'i4'),
    item('i6', 'b', 'b2', 'i4'),
    item('i7', 'u', 'U1'),
    item('i8', 'u', 'U2'),
  ],
};

const pairs = (entries: EnvEntryDTO[]) => entries.map((e) => [e.label, e.value]);

function setup(props: Partial<Parameters<typeof PickFromLibraryDialog>[0]> = {}) {
  const onPick = jest.fn<(e: EnvEntryDTO[]) => void>();
  const onPickRows = jest.fn<(r: EnvEntryDTO[][]) => void>();
  const view = renderWithProviders(
    <PickFromLibraryDialog
      library={LIB}
      open
      onClose={jest.fn()}
      onPick={onPick}
      onPickRows={onPickRows}
      {...props}
    />,
  );
  return { ...view, onPick, onPickRows };
}

describe('PickFromLibraryDialog', () => {
  it('asks the next question under a chosen value, as deep as the library goes', async () => {
    const { user, onPickRows } = setup();
    const dialog = await screen.findByRole('dialog', { name: 'Pick from library' });
    await user.click(within(dialog).getByRole('checkbox', { name: 'Mobile Phone A' }));
    expect(within(dialog).queryByRole('radio', { name: /Build/ })).not.toBeInTheDocument();

    await user.click(within(dialog).getByRole('radio', { name: 'OS ver 16 for Phone A' }));
    expect(within(dialog).getByRole('button', { name: 'Add' })).toBeDisabled();
    await user.click(within(dialog).getByRole('radio', { name: 'Build b2 for 16' }));
    await user.click(within(dialog).getByRole('button', { name: 'Add' }));

    expect(pairs(onPickRows.mock.calls[0]![0][0]!)).toEqual([
      ['Platform', 'Android'],
      ['Mobile', 'Phone A'],
      ['OS ver', '16'],
      ['Build', 'b2'],
    ]);
  });

  it('drops the deeper question when the value above it changes', async () => {
    const { user } = setup();
    const dialog = await screen.findByRole('dialog', { name: 'Pick from library' });
    await user.click(within(dialog).getByRole('checkbox', { name: 'Mobile Phone A' }));
    await user.click(within(dialog).getByRole('radio', { name: 'OS ver 16 for Phone A' }));
    expect(within(dialog).getByRole('radio', { name: 'Build b1 for 16' })).toBeInTheDocument();
    await user.click(within(dialog).getByRole('radio', { name: 'OS ver 15 for Phone A' }));
    expect(within(dialog).queryByRole('radio', { name: /Build/ })).not.toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Add' })).toBeEnabled();
  });

  it('refuses to add more rows than the table has room for', async () => {
    const { user, onPickRows } = setup({ room: 1 });
    const dialog = await screen.findByRole('dialog', { name: 'Pick from library' });
    await user.click(within(dialog).getByRole('checkbox', { name: 'Unit model U1' }));
    expect(within(dialog).getByRole('button', { name: 'Add' })).toBeEnabled();
    await user.click(within(dialog).getByRole('checkbox', { name: 'Unit model U2' }));
    expect(within(dialog).getByRole('alert')).toHaveTextContent(
      'This adds 2 rows but only 1 more fit',
    );
    expect(within(dialog).getByRole('button', { name: 'Add' })).toBeDisabled();
    expect(onPickRows).not.toHaveBeenCalled();
  });

  it('counts combinations, not ticked items, against the room', async () => {
    const { user } = setup({ room: 1 });
    const dialog = await screen.findByRole('dialog', { name: 'Pick from library' });
    await user.click(within(dialog).getByRole('checkbox', { name: 'Mobile Phone A' }));
    await user.click(within(dialog).getByRole('radio', { name: 'OS ver 15 for Phone A' }));
    await user.click(within(dialog).getByRole('checkbox', { name: 'Unit model U1' }));
    await user.click(within(dialog).getByRole('checkbox', { name: 'Unit model U2' }));
    // Two units × one phone = 2 rows (in "one row per item" it would be 3).
    expect(within(dialog).getByRole('alert')).toHaveTextContent('adds 2 rows but only 1 more fit');
  });

  it('counts only new labels for an environment list', async () => {
    const { user, onPick } = setup({
      onPickRows: undefined,
      room: 0,
      current: [{ label: 'Unit model', value: 'U0' }],
    });
    const dialog = await screen.findByRole('dialog', { name: 'Pick from library' });
    // Same label as a row already there: replaces the value, adds no row.
    await user.click(within(dialog).getByRole('checkbox', { name: 'Unit model U1' }));
    await user.click(within(dialog).getByRole('button', { name: 'Add' }));
    expect(pairs(onPick.mock.calls[0]![0])).toEqual([['Unit model', 'U1']]);
  });

  it('blocks an environment pick that needs a new row when none is left', async () => {
    const { user, onPick } = setup({
      onPickRows: undefined,
      room: 0,
      current: [{ label: 'Platform', value: 'iOS' }],
    });
    const dialog = await screen.findByRole('dialog', { name: 'Pick from library' });
    await user.click(within(dialog).getByRole('checkbox', { name: 'Unit model U1' }));
    expect(within(dialog).getByRole('alert')).toHaveTextContent('adds 1 rows but only 0 more fit');
    expect(within(dialog).getByRole('button', { name: 'Add' })).toBeDisabled();
    expect(onPick).not.toHaveBeenCalled();
  });

  it('does not list retired values, nor ask about them under a value that is picked', async () => {
    const retired: DeviceLibrary = {
      ...LIB,
      items: LIB.items.map((i) => (['i4', 'i8'].includes(i.id) ? { ...i, retired: true } : i)),
    };
    const { user, onPickRows } = setup({ library: retired });
    const dialog = await screen.findByRole('dialog', { name: 'Pick from library' });
    expect(
      within(dialog).queryByRole('checkbox', { name: 'Unit model U2' }),
    ).not.toBeInTheDocument();
    expect(within(dialog).queryByRole('checkbox', { name: 'OS ver 16' })).not.toBeInTheDocument();
    expect(within(dialog).queryByRole('checkbox', { name: 'Build b1' })).not.toBeInTheDocument();
    await user.click(within(dialog).getByRole('checkbox', { name: 'Mobile Phone A' }));
    expect(within(dialog).queryByRole('radio', { name: /OS ver/ })).not.toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Add' }));
    expect(pairs(onPickRows.mock.calls[0]![0][0]!)).toEqual([
      ['Platform', 'Android'],
      ['Mobile', 'Phone A'],
      ['OS ver', '15'],
    ]);
  });
});
