import { describe, expect, it, jest } from '@jest/globals';
import { screen, waitFor, within } from '@testing-library/react';
import type { DeviceLibrary } from '@tmt/shared';
import { makeProject, renderWithProviders } from '@/test/render';
import { mockApi } from '../cases/test-utils';
import { EnvEditor } from './env-editor';
import type { EnvRow } from './env-rows';

/** Builds a library from `[type, value, parent value]` rows (parent = last item with that value). */
function build(rows: [string, string, string?][]): DeviceLibrary {
  const lib: DeviceLibrary = { types: [], items: [] };
  for (const [type, value, parent] of rows) {
    let t = lib.types.find((x) => x.label === type);
    if (!t) lib.types.push((t = { id: `t${lib.types.length + 1}`, label: type, color: null }));
    const p = parent ? [...lib.items].reverse().find((i) => i.value === parent) : undefined;
    lib.items.push({
      id: `i${lib.items.length + 1}`,
      typeId: t.id,
      value,
      parentId: p?.id ?? null,
      note: '',
    });
  }
  return lib;
}

const LIB = build([
  ['Type', 'RA'],
  ['Unit model', 'ACU-01', 'RA'],
  ['SW ID', '1.2.3', 'ACU-01'],
  ['SW OD', '2.0', 'ACU-01'],
  ['Platform', 'Android'],
  ['Mobile', 'Phone A', 'Android'],
  ['OS ver', '15', 'Phone A'],
  ['OS ver', '16', 'Phone A'],
  ['Mobile', 'Phone B', 'Android'],
  ['OS ver', '15', 'Phone B'],
  ['Resolution', '1080 x 2400', 'Phone B'],
  ['Platform', 'iOS'],
  ['Mobile', 'Phone C', 'iOS'],
  ['OS ver', '18', 'Phone C'],
]);

const rows = (platform: string): EnvRow[] => [
  { uid: 'a', label: 'Platform', value: platform },
  { uid: 'b', label: 'OS ver', value: '' },
];

const optionsOf = (input: HTMLElement) =>
  [...(document.getElementById(input.getAttribute('list')!)?.querySelectorAll('option') ?? [])].map(
    (o) => o.getAttribute('value'),
  );

const pairs = (r: EnvRow[]) => r.map((x) => [x.label, x.value]);

describe('EnvEditor suggestions', () => {
  it('suggests types and values of the library, filtered by the other rows', async () => {
    mockApi({ 'GET /projects/3/device-library': LIB });
    renderWithProviders(<EnvEditor value={rows('iOS')} onChange={jest.fn()} />, {
      project: makeProject(),
    });
    const platform = await screen.findByLabelText('Value of Platform');
    await waitFor(() => expect(optionsOf(platform)).toEqual(['Android', 'iOS']));
    expect(optionsOf(screen.getByLabelText('Value of OS ver'))).toEqual(['18']);
    expect(optionsOf(screen.getByLabelText('Environment item 1'))).toContain('Mobile');
  });

  it('offers every OS version while the platform is not chosen', async () => {
    mockApi({ 'GET /projects/3/device-library': LIB });
    renderWithProviders(<EnvEditor value={rows('')} onChange={jest.fn()} />, {
      project: makeProject(),
    });
    await screen.findByLabelText('Value of OS ver');
    await waitFor(() =>
      expect(optionsOf(screen.getByLabelText('Value of OS ver'))).toEqual(['15', '16', '18']),
    );
  });
});

describe('Pick from library', () => {
  it('is hidden when the library is empty', async () => {
    mockApi({ 'GET /projects/3/device-library': { types: [], items: [] } });
    renderWithProviders(<EnvEditor value={rows('')} onChange={jest.fn()} />, {
      project: makeProject(),
    });
    await screen.findByLabelText('Value of OS ver');
    expect(screen.queryByRole('button', { name: 'Pick from library' })).not.toBeInTheDocument();
  });

  it('adds the picked items with their parents and single-valued children', async () => {
    mockApi({ 'GET /projects/3/device-library': LIB });
    const onChange = jest.fn<(r: EnvRow[]) => void>();
    const { user } = renderWithProviders(
      <EnvEditor
        value={[
          { uid: 'a', label: 'Platform', value: 'iOS' },
          { uid: 'c', label: 'App', value: '1.0' },
        ]}
        onChange={onChange}
      />,
      { project: makeProject() },
    );
    await user.click(await screen.findByRole('button', { name: 'Pick from library' }));
    const dialog = await screen.findByRole('dialog', { name: 'Pick from library' });
    await user.click(within(dialog).getByRole('checkbox', { name: 'Mobile Phone B' }));
    await user.click(within(dialog).getByRole('checkbox', { name: 'Unit model ACU-01' }));
    await user.click(within(dialog).getByRole('button', { name: 'Add' }));
    expect(pairs(onChange.mock.calls.at(-1)![0])).toEqual([
      ['Platform', 'Android'],
      ['App', '1.0'],
      ['Mobile', 'Phone B'],
      ['OS ver', '15'],
      ['Resolution', '1080 x 2400'],
      ['Type', 'RA'],
      ['Unit model', 'ACU-01'],
      ['SW ID', '1.2.3'],
      ['SW OD', '2.0'],
    ]);
  });

  it('asks which value when a picked item has several under one type', async () => {
    mockApi({ 'GET /projects/3/device-library': LIB });
    const onChange = jest.fn<(r: EnvRow[]) => void>();
    const { user } = renderWithProviders(<EnvEditor value={[]} onChange={onChange} />, {
      project: makeProject(),
    });
    await user.click(await screen.findByRole('button', { name: 'Pick from library' }));
    const dialog = await screen.findByRole('dialog', { name: 'Pick from library' });
    await user.click(within(dialog).getByRole('checkbox', { name: 'Mobile Phone A' }));
    expect(within(dialog).getByRole('button', { name: 'Add' })).toBeDisabled();
    await user.click(within(dialog).getByRole('radio', { name: 'OS ver 16 for Phone A' }));
    await user.click(within(dialog).getByRole('button', { name: 'Add' }));
    expect(pairs(onChange.mock.calls.at(-1)![0])).toEqual([
      ['Platform', 'Android'],
      ['Mobile', 'Phone A'],
      ['OS ver', '16'],
    ]);
  });

  it('refuses two items of the same type', async () => {
    mockApi({ 'GET /projects/3/device-library': LIB });
    const { user } = renderWithProviders(<EnvEditor value={[]} onChange={jest.fn()} />, {
      project: makeProject(),
    });
    await user.click(await screen.findByRole('button', { name: 'Pick from library' }));
    const dialog = await screen.findByRole('dialog', { name: 'Pick from library' });
    await user.click(within(dialog).getByRole('checkbox', { name: 'Mobile Phone B' }));
    await user.click(within(dialog).getByRole('checkbox', { name: 'Mobile Phone C' }));
    expect(within(dialog).getByText('Pick one Mobile per run')).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Add' })).toBeDisabled();
  });
});

describe('Lab devices in Pick from library', () => {
  it('shows how many lab devices a model has and how many are free', async () => {
    const phoneB = LIB.items.find((i) => i.value === 'Phone B')!.id;
    const dev = (id: number, status: string) => ({
      id,
      kind: 'phone',
      name: `PH-${id}`,
      model: 'Phone B',
      libraryItemId: phoneB,
      modelPath: 'Android › Phone B',
      serial: null,
      osVersion: null,
      status,
      holder: null,
      heldSince: null,
      note: null,
      createdAt: '2026-11-01T00:00:00Z',
      updatedAt: '2026-11-01T00:00:00Z',
    });
    mockApi({
      'GET /projects/3/device-library': LIB,
      'GET /projects/3/devices': [dev(1, 'available'), dev(2, 'in_use')],
    });
    const { user } = renderWithProviders(<EnvEditor value={[]} onChange={jest.fn()} />, {
      project: makeProject(),
    });
    await user.click(await screen.findByRole('button', { name: 'Pick from library' }));
    const dialog = await screen.findByRole('dialog', { name: 'Pick from library' });
    const rowOf = (name: string) => within(dialog).getByRole('checkbox', { name }).closest('li')!;
    await waitFor(() => expect(rowOf('Mobile Phone B')).toHaveTextContent('2 in lab · 1 free'));
    expect(rowOf('Mobile Phone A')).not.toHaveTextContent('in lab');
  });
});
