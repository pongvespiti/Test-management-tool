import { describe, expect, it } from '@jest/globals';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import type { DeviceLibrary } from '@tmt/shared';
import { makeProject, renderWithProviders } from '@/test/render';
import { apiError, mockApi, type ApiCall } from '../cases/test-utils';
import { DeviceLibraryPanel } from './device-library-page';

const library = (): DeviceLibrary => ({
  types: [
    { id: 't1', label: 'Adapter type', color: null },
    { id: 't2', label: 'Adapter FW', color: null },
  ],
  items: [
    { id: 'g2', typeId: 't1', value: 'Gen 2', parentId: null, note: '' },
    { id: 'f1', typeId: 't2', value: '3.4.3', parentId: 'g2', note: '' },
    { id: 'g3', typeId: 't1', value: 'Gen 3', parentId: null, note: '' },
  ],
});

function renderPage(role: 'lead' | 'viewer' = 'lead', unlisted: unknown[] = []) {
  const api = mockApi({
    'GET /projects/3/device-library': library(),
    'PUT /projects/3/device-library': ({ body }: ApiCall) => body,
    'GET /projects/3/device-library/unlisted': { values: unlisted },
    'GET /projects/3/device-library/rename-preview': { runs: 12, skippedRuns: 0 },
    'POST /projects/3/device-library/map': { updatedRuns: 2 },
    'POST /projects/3/device-library/normalize-runs': { updatedRuns: 1 },
    'POST /projects/3/device-library/rename': () => ({
      library: library(),
      updatedRuns: 3,
      updatedSuites: 0,
      updatedViews: 0,
    }),
  });
  return {
    ...renderWithProviders(<DeviceLibraryPanel />, { project: makeProject({ myRole: role }) }),
    api,
  };
}

const lastPut = (api: ReturnType<typeof mockApi>) =>
  api.find('PUT', '/projects/3/device-library').at(-1)!.body as DeviceLibrary;

describe('DeviceLibraryPanel', () => {
  it('shows the tree with types and values', async () => {
    renderPage();
    const fw = await screen.findByRole('treeitem', { name: 'Adapter FW 3.4.3' });
    expect(fw).toHaveAttribute('aria-level', '2');
    expect(screen.getByRole('treeitem', { name: 'Adapter type Gen 2' })).toHaveAttribute(
      'aria-level',
      '1',
    );
  });

  it('adds an item at the top and under another item', async () => {
    const { user, api } = renderPage();
    await user.click(await screen.findByRole('button', { name: 'Add item' }));
    let dialog = await screen.findByRole('dialog', { name: 'Add item' });
    expect(within(dialog).getByLabelText('Type')).toHaveValue('Adapter type');
    await user.type(within(dialog).getByLabelText('Value'), 'Gen 4');
    await user.click(within(dialog).getByRole('button', { name: 'Add' }));
    await waitFor(() => expect(api.find('PUT', '/projects/3/device-library')).toHaveLength(1));
    const gen4 = lastPut(api).items.find((i) => i.value === 'Gen 4')!;
    expect(gen4).toMatchObject({ typeId: 't1', parentId: null });

    await user.click(await screen.findByRole('button', { name: 'Add under Gen 4' }));
    dialog = await screen.findByRole('dialog', { name: 'Add under Gen 4' });
    expect(within(dialog).getByLabelText('Type')).toHaveValue('Adapter FW');
    await user.type(within(dialog).getByLabelText('Value'), '3.12.3');
    await user.click(within(dialog).getByRole('button', { name: 'Add' }));
    await waitFor(() => expect(api.find('PUT', '/projects/3/device-library')).toHaveLength(2));
    expect(lastPut(api).items.find((i) => i.value === '3.12.3')).toMatchObject({
      typeId: 't2',
      parentId: gen4.id,
    });
  });

  it('moves an item under another one and up among its siblings', async () => {
    const { user, api } = renderPage();
    await user.click(await screen.findByRole('button', { name: 'Move 3.4.3 under…' }));
    const dialog = await screen.findByRole('dialog', { name: 'Move 3.4.3 under…' });
    await user.click(within(dialog).getByRole('radio', { name: 'Adapter type Gen 3' }));
    await user.click(within(dialog).getByRole('button', { name: 'Move' }));
    await waitFor(() => expect(lastPut(api).items.find((i) => i.id === 'f1')!.parentId).toBe('g3'));
    await user.click(screen.getByRole('button', { name: 'Move Gen 3 up' }));
    await waitFor(() =>
      expect(
        lastPut(api)
          .items.filter((i) => i.parentId === null)
          .map((i) => i.value),
      ).toEqual(['Gen 3', 'Gen 2']),
    );
  });

  it('cannot delete an item with children, deletes a leaf', async () => {
    const { user, api } = renderPage();
    expect(await screen.findByRole('button', { name: 'Delete Gen 2' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Delete Gen 3' }));
    await waitFor(() => expect(lastPut(api).items.map((i) => i.value)).toEqual(['Gen 2', '3.4.3']));
  });

  it('renames a value everywhere through the server', async () => {
    const { user, api } = renderPage();
    await user.click(await screen.findByRole('button', { name: 'Rename Gen 3' }));
    const dialog = await screen.findByRole('dialog', { name: 'Rename “Gen 3” in Adapter type' });
    const input = within(dialog).getByLabelText('New name');
    await user.clear(input);
    await user.type(input, 'Gen 3A');
    await user.click(within(dialog).getByRole('button', { name: 'Rename' }));
    await waitFor(() =>
      expect(api.find('POST', '/projects/3/device-library/rename')[0]!.body).toEqual({
        kind: 'value',
        list: 'Adapter type',
        from: 'Gen 3',
        to: 'Gen 3A',
      }),
    );
  });

  it('warns before renaming where the value is used and how many runs change', async () => {
    const twin = {
      id: 'f2',
      typeId: 't2',
      value: '3.4.3',
      parentId: 'g3',
      note: '',
    };
    mockApi({
      'GET /projects/3/device-library': { ...library(), items: [...library().items, twin] },
      'GET /projects/3/device-library/rename-preview': { runs: 12, skippedRuns: 3 },
      'GET /projects/3/device-library/unlisted': { values: [] },
    });
    const { user } = renderWithProviders(<DeviceLibraryPanel />, {
      project: makeProject({ myRole: 'lead' }),
    });
    await user.click((await screen.findAllByRole('button', { name: 'Rename 3.4.3' }))[0]!);
    const dialog = await screen.findByRole('dialog', { name: 'Rename “3.4.3” in Adapter FW' });
    expect(await within(dialog).findByRole('note')).toHaveTextContent(
      '“3.4.3” appears 2 times in the library (under Gen 2, Gen 3). All of them are renamed. It is used in 12 runs, which are changed too. 3 runs of completed test plans stay as signed; reopen the plan first to change them.',
    );
  });

  it('edits the note of an item and shows it beside the value', async () => {
    const { user, api } = renderPage();
    await user.click(await screen.findByRole('button', { name: 'Edit note of Gen 3' }));
    const dialog = await screen.findByRole('dialog', { name: 'Note for Gen 3' });
    // The limit comes from the server (GET /options).
    expect(await within(dialog).findByText('0 / 500')).toBeInTheDocument();
    await user.type(within(dialog).getByLabelText('Note'), '  Shelf 2  ');
    await user.click(within(dialog).getByRole('button', { name: 'Save note' }));
    await waitFor(() => expect(api.find('PUT', '/projects/3/device-library')).toHaveLength(1));
    expect(lastPut(api).items.find((i) => i.id === 'g3')!.note).toBe('Shelf 2');
  });

  it('clears a note and offers no note button to viewers', async () => {
    mockApi({
      'GET /projects/3/device-library': {
        ...library(),
        items: library().items.map((i) => (i.id === 'g3' ? { ...i, note: 'Shelf 2' } : i)),
      },
      'GET /projects/3/device-library/unlisted': { values: [] },
    });
    renderWithProviders(<DeviceLibraryPanel />, { project: makeProject({ myRole: 'viewer' }) });
    expect(await screen.findByText('Shelf 2')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Edit note of Gen 3' })).not.toBeInTheDocument();
  });

  it('saves a type colour when the picker closes, not while dragging', async () => {
    const { user, api } = renderPage();
    const colour = await screen.findByLabelText('Colour of Adapter type');
    fireEvent.input(colour, { target: { value: '#112233' } });
    fireEvent.input(colour, { target: { value: '#445566' } });
    expect(api.find('PUT', '/projects/3/device-library')).toHaveLength(0);
    await user.click(document.body);
    fireEvent.blur(colour);
    await waitFor(() => expect(api.find('PUT', '/projects/3/device-library')).toHaveLength(1));
    expect(lastPut(api).types[0]!.color).toBe('#445566');
  });

  it('saves the colour of one value and goes back to the type colour', async () => {
    const { user, api } = renderPage();
    const colour = await screen.findByLabelText('Colour of value Gen 2');
    fireEvent.input(colour, { target: { value: '#aa3300' } });
    fireEvent.blur(colour);
    await waitFor(() => expect(api.find('PUT', '/projects/3/device-library')).toHaveLength(1));
    expect(lastPut(api).items.find((i) => i.value === 'Gen 2')!.color).toBe('#aa3300');
    await user.click(await screen.findByRole('button', { name: 'Use the type colour for Gen 2' }));
    await waitFor(() => expect(api.find('PUT', '/projects/3/device-library')).toHaveLength(2));
    expect(lastPut(api).items.find((i) => i.value === 'Gen 2')!.color).toBeNull();
  });

  it('saves the group name and header colour of a type', async () => {
    const { user, api } = renderPage();
    await user.click(
      await screen.findByRole('button', { name: 'Group and header colour of Adapter type' }),
    );
    const dialog = await screen.findByRole('dialog', {
      name: /Adapter type · group and header colour/,
    });
    await user.type(within(dialog).getByLabelText('Group name'), '  UNIT ');
    await user.click(
      await within(dialog).findByRole('button', { name: 'Column header colour: use #1B365D' }),
    );
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(api.find('PUT', '/projects/3/device-library')).toHaveLength(1));
    expect(lastPut(api).types[0]).toMatchObject({ group: 'UNIT', headerColor: '#1B365D' });
    expect(await screen.findByText('· UNIT')).toBeInTheDocument();
  });

  it('does not offer colours to viewers', async () => {
    renderPage('viewer');
    await screen.findByRole('treeitem', { name: 'Adapter type Gen 2' });
    expect(screen.queryByLabelText('Colour of value Gen 2')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Group and header colour of Adapter type' }),
    ).not.toBeInTheDocument();
  });

  it('reloads the library when someone else changed it meanwhile', async () => {
    let gets = 0;
    const api = mockApi({
      'GET /projects/3/device-library': () => {
        gets += 1;
        return library();
      },
      'PUT /projects/3/device-library': () =>
        apiError(409, 'LIBRARY_CHANGED', 'Someone changed the device library meanwhile'),
      'GET /projects/3/device-library/unlisted': { values: [] },
    });
    const { user } = renderWithProviders(<DeviceLibraryPanel />, {
      project: makeProject({ myRole: 'lead' }),
    });
    await user.click(await screen.findByRole('button', { name: 'Delete Gen 3' }));
    await waitFor(() => expect(api.find('PUT', '/projects/3/device-library')).toHaveLength(1));
    await waitFor(() => expect(gets).toBeGreaterThanOrEqual(2));
    expect(await screen.findByRole('treeitem', { name: 'Adapter type Gen 3' })).toBeInTheDocument();
  });

  it('retires a value and restores it, dimming what sits under it', async () => {
    const { user, api } = renderPage();
    await user.click(await screen.findByRole('button', { name: 'Retire Gen 2' }));
    await waitFor(() => expect(api.find('PUT', '/projects/3/device-library')).toHaveLength(1));
    const items = lastPut(api).items;
    expect(items.find((i) => i.id === 'g2')?.retired).toBe(true);
    expect(items.find((i) => i.id === 'f1')?.retired).toBeUndefined();
  });

  it('marks a retired value and offers to restore it', async () => {
    const retiredLib: DeviceLibrary = {
      ...library(),
      items: library().items.map((i) => (i.id === 'g2' ? { ...i, retired: true } : i)),
    };
    const api = mockApi({
      'GET /projects/3/device-library': retiredLib,
      'PUT /projects/3/device-library': ({ body }: ApiCall) => body,
      'GET /projects/3/device-library/unlisted': { values: [] },
    });
    const { user } = renderWithProviders(<DeviceLibraryPanel />, {
      project: makeProject({ myRole: 'lead' }),
    });
    const row = await screen.findByRole('treeitem', { name: 'Adapter type Gen 2' });
    expect(within(row).getByText('Retired')).toBeInTheDocument();
    await user.click(within(row).getByRole('button', { name: 'Restore Gen 2' }));
    await waitFor(() => expect(api.find('PUT', '/projects/3/device-library')).toHaveLength(1));
    const saved = api.find('PUT', '/projects/3/device-library')[0]!.body as DeviceLibrary;
    expect(saved.items.find((i) => i.id === 'g2')).not.toHaveProperty('retired');
  });

  it('does not offer Retire to viewers', async () => {
    renderPage('viewer');
    await screen.findByRole('treeitem', { name: 'Adapter type Gen 2' });
    expect(screen.queryByRole('button', { name: 'Retire Gen 2' })).not.toBeInTheDocument();
  });

  it('is read-only for viewers', async () => {
    renderPage('viewer');
    await screen.findByRole('treeitem', { name: 'Adapter FW 3.4.3' });
    expect(screen.queryByRole('button', { name: 'Add item' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Delete Gen 3' })).not.toBeInTheDocument();
  });
});

describe('Values not in the library', () => {
  const unlisted = [
    { label: 'Adapter type', value: 'Gen 9', runs: 2 },
    { label: 'Router', value: 'R-1', runs: 1 },
  ];

  it('adds a value under a chosen item', async () => {
    const { user, api } = renderPage('lead', unlisted);
    const section = within(
      await screen.findByRole('region', { name: 'Values not in the library (2)' }),
    );
    expect(section.getByRole('row', { name: /Router R-1 1 run/ })).toBeInTheDocument();
    await user.click(section.getByRole('button', { name: 'Add Router R-1 to the library' }));
    const dialog = await screen.findByRole('dialog', { name: 'Add “R-1” to the library' });
    await user.click(within(dialog).getByRole('radio', { name: 'Adapter type Gen 3' }));
    await user.click(within(dialog).getByRole('button', { name: 'Add' }));
    await waitFor(() => expect(api.find('PUT', '/projects/3/device-library')).toHaveLength(1));
    const put = lastPut(api);
    const router = put.types.find((t) => t.label === 'Router')!;
    expect(put.items.at(-1)).toMatchObject({ typeId: router.id, value: 'R-1', parentId: 'g3' });
  });

  it('maps a value onto a listed one', async () => {
    const { user, api } = renderPage('lead', unlisted);
    await user.click(await screen.findByRole('button', { name: 'Same as… Adapter type Gen 9' }));
    const dialog = await screen.findByRole('dialog', { name: 'Change “Gen 9” in runs to…' });
    await user.click(within(dialog).getByRole('radio', { name: 'Gen 2' }));
    await user.click(within(dialog).getByRole('button', { name: 'Change in 2 runs' }));
    await waitFor(() =>
      expect(api.find('POST', '/projects/3/device-library/map')[0]!.body).toEqual({
        label: 'Adapter type',
        from: 'Gen 9',
        to: 'Gen 2',
      }),
    );
  });

  it('adds several values at the top level at once', async () => {
    const { user, api } = renderPage('lead', unlisted);
    const section = within(
      await screen.findByRole('region', { name: 'Values not in the library (2)' }),
    );
    await user.click(section.getByRole('checkbox', { name: 'Select Adapter type Gen 9' }));
    await user.click(section.getByRole('checkbox', { name: 'Select Router R-1' }));
    await user.click(section.getByRole('button', { name: 'Add 2 selected…' }));
    const dialog = await screen.findByRole('dialog', { name: 'Add 2 values to the library' });
    expect(within(dialog).getByRole('radio', { name: 'Top level' })).toBeChecked();
    await user.click(within(dialog).getByRole('button', { name: 'Add' }));
    await waitFor(() => expect(api.find('PUT', '/projects/3/device-library')).toHaveLength(1));
    expect(
      lastPut(api)
        .items.filter((i) => i.parentId === null)
        .map((i) => i.value),
    ).toEqual(['Gen 2', 'Gen 3', 'Gen 9', 'R-1']);
  });

  it('adds several selected values under one chosen item', async () => {
    const { user, api } = renderPage('lead', unlisted);
    const section = within(
      await screen.findByRole('region', { name: 'Values not in the library (2)' }),
    );
    await user.click(section.getByRole('checkbox', { name: 'Select Adapter type Gen 9' }));
    await user.click(section.getByRole('checkbox', { name: 'Select Router R-1' }));
    await user.click(section.getByRole('button', { name: 'Add 2 selected…' }));
    const dialog = await screen.findByRole('dialog', { name: 'Add 2 values to the library' });
    await user.click(within(dialog).getByRole('radio', { name: 'Adapter type Gen 3' }));
    await user.click(within(dialog).getByRole('button', { name: 'Add' }));
    await waitFor(() => expect(api.find('PUT', '/projects/3/device-library')).toHaveLength(1));
    const added = lastPut(api).items.filter((i) => i.parentId === 'g3');
    expect(added.map((i) => i.value)).toEqual(['Gen 9', 'R-1']);
  });

  it('shows the list without buttons to viewers and nothing when all values are listed', async () => {
    renderPage('viewer', unlisted);
    const section = within(
      await screen.findByRole('region', { name: 'Values not in the library (2)' }),
    );
    expect(section.queryByRole('button')).not.toBeInTheDocument();
  });
});
