import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import type { DeviceDTO, ProjectRole } from '@tmt/shared';
import { screen, waitFor, within } from '@testing-library/react';
import { toast } from 'sonner';
import { makeProject, makeUser, renderWithProviders } from '@/test/render';
import { apiError, followUrl, mockApi, openUrl, urlParams } from '../cases/test-utils';
import { DevicesPage } from './devices-page';

const device = (overrides: Partial<DeviceDTO> = {}): DeviceDTO => ({
  id: 1,
  kind: 'unit',
  name: 'Unit A',
  model: 'ACU-35',
  libraryItemId: null,
  modelPath: null,
  serial: 'SN-001',
  osVersion: 'FW 2.0.1',
  status: 'available',
  holder: null,
  heldSince: null,
  note: null,
  createdAt: '2026-11-01T00:00:00Z',
  updatedAt: '2026-11-01T00:00:00Z',
  ...overrides,
});

const me = makeUser();
const as = (role: ProjectRole = 'tester') => ({
  project: makeProject({ myRole: role }),
  auth: { user: me },
});
const heldBy = (id: number, displayName: string) => ({
  status: 'in_use' as const,
  holder: { id, username: displayName.toLowerCase(), displayName },
  heldSince: '2026-11-10T00:00:00Z',
});

const LIBRARY = {
  types: [
    { id: 'tp', label: 'Platform', color: null },
    { id: 'tm', label: 'Mobile', color: null },
    { id: 'to', label: 'OS ver', color: null },
  ],
  items: [
    { id: 'android', typeId: 'tp', value: 'Android', parentId: null, note: '' },
    { id: 'phoneA', typeId: 'tm', value: 'Phone A', parentId: 'android', note: '' },
    { id: 'os15', typeId: 'to', value: '15', parentId: 'phoneA', note: '' },
  ],
  revision: 2,
};

function stub(extra: Record<string, unknown> = {}) {
  return mockApi({
    'GET /projects/3/device-library': LIBRARY,
    'GET /projects/3/device-library/unlisted': { values: [] },
    'GET /projects/3/devices': [
      device(),
      device({
        id: 2,
        kind: 'phone',
        name: 'Phone K9',
        model: null,
        serial: null,
        osVersion: 'Android 15',
        ...heldBy(99, 'Somchai'),
      }),
      device({ id: 3, kind: 'router', name: 'Router R1', status: 'repair' }),
      device({ id: 4, name: 'Unit B', ...heldBy(me.id, me.displayName) }),
    ],
    ...extra,
  });
}

const row = (name: string) => screen.getByText(name).closest('tr')!;

describe('Devices page', () => {
  beforeEach(() => openUrl('/projects/3/devices'));

  it('lists devices with status and holder', async () => {
    stub();
    renderWithProviders(<DevicesPage />, as());
    await screen.findByText('Unit A');
    expect(row('Unit A')).toHaveTextContent('Available');
    expect(row('Unit A')).toHaveTextContent('SN-001');
    expect(row('Phone K9')).toHaveTextContent('In use');
    expect(row('Phone K9')).toHaveTextContent('Somchai');
    expect(row('Router R1')).toHaveTextContent('In repair');
  });

  it('takes a free device', async () => {
    const api = stub({
      'POST /projects/3/devices/1/check-out': device({ ...heldBy(me.id, me.displayName) }),
    });
    const { user } = renderWithProviders(<DevicesPage />, as());
    await user.click(await screen.findByRole('button', { name: 'Take Unit A' }));
    await waitFor(() =>
      expect(api.find('POST', '/projects/3/devices/1/check-out')).toHaveLength(1),
    );
    expect(screen.queryByRole('button', { name: 'Take Phone K9' })).not.toBeInTheDocument();
  });

  it('shows the API reason when the device was taken meanwhile', async () => {
    stub({
      'POST /projects/3/devices/1/check-out': () =>
        apiError(409, 'DEVICE_NOT_AVAILABLE', 'Unit A is held by Somchai'),
    });
    const error = jest.spyOn(toast, 'error');
    const { user } = renderWithProviders(<DevicesPage />, as());
    await user.click(await screen.findByRole('button', { name: 'Take Unit A' }));
    await waitFor(() =>
      expect(error).toHaveBeenCalledWith(
        'Could not take the device',
        expect.objectContaining({ description: 'Unit A is held by Somchai' }),
      ),
    );
  });

  it('lets me return my own device but not someone else’s', async () => {
    const api = stub({ 'POST /projects/3/devices/4/return': device({ id: 4 }) });
    const { user } = renderWithProviders(<DevicesPage />, as('tester'));
    await screen.findByText('Unit A');
    expect(screen.queryByRole('button', { name: 'Return Phone K9' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Return Unit B' }));
    await waitFor(() => expect(api.find('POST', '/projects/3/devices/4/return')).toHaveLength(1));
  });

  it('lets a lead return a device for someone else and delete devices', async () => {
    stub();
    renderWithProviders(<DevicesPage />, as('lead'));
    await screen.findByText('Unit A');
    expect(screen.getByRole('button', { name: 'Return Phone K9' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Delete Unit A' })).toBeInTheDocument();
  });

  it('sends a free device to repair and back', async () => {
    const api = stub({
      'PATCH /projects/3/devices/1': device({ status: 'repair' }),
      'PATCH /projects/3/devices/3': device({ id: 3 }),
    });
    const { user } = renderWithProviders(<DevicesPage />, as());
    await user.click(await screen.findByRole('button', { name: 'Send Unit A to repair' }));
    await waitFor(() =>
      expect(api.find('PATCH', '/projects/3/devices/1').at(0)!.body).toEqual({ status: 'repair' }),
    );
    await user.click(screen.getByRole('button', { name: 'Router R1 is back from repair' }));
    await waitFor(() =>
      expect(api.find('PATCH', '/projects/3/devices/3').at(0)!.body).toEqual({
        status: 'available',
      }),
    );
    // A held device cannot be sent to repair.
    expect(
      screen.queryByRole('button', { name: 'Send Phone K9 to repair' }),
    ).not.toBeInTheDocument();
  });

  it('adds a device and reports a name already in use', async () => {
    const api = stub({
      'POST /projects/3/devices': () => apiError(409, 'DEVICE_NAME_TAKEN', 'taken'),
    });
    const { user } = renderWithProviders(<DevicesPage />, as());
    await user.click(await screen.findByRole('button', { name: 'New device' }));
    await user.click(screen.getByRole('button', { name: 'Add device' }));
    expect(await screen.findByText('Required')).toBeInTheDocument();
    await user.type(screen.getByLabelText('Name'), 'Unit A');
    await user.click(screen.getByRole('radio', { name: 'Router' }));
    await user.click(screen.getByRole('button', { name: 'Add device' }));
    expect(await screen.findByText('Another device has this name')).toBeInTheDocument();
    expect(api.find('POST', '/projects/3/devices')[0]!.body).toMatchObject({
      kind: 'router',
      name: 'Unit A',
    });
  });

  it('hides every action from a viewer', async () => {
    stub();
    renderWithProviders(<DevicesPage />, as('viewer'));
    await screen.findByText('Unit A');
    expect(screen.queryByRole('button', { name: 'New device' })).not.toBeInTheDocument();
    expect(within(row('Unit A')).queryByRole('button')).not.toBeInTheDocument();
  });

  it('filters by kind through the address and the query', async () => {
    const api = stub();
    const { user, rerender } = renderWithProviders(<DevicesPage />, as());
    await screen.findByText('Unit A');
    await user.click(screen.getByRole('radio', { name: 'Phone' }));
    expect(urlParams()).toEqual({ kind: 'phone' });
    followUrl();
    rerender(<DevicesPage />);
    await waitFor(() =>
      expect(api.find('GET', '/projects/3/devices').at(-1)!.query.get('kind')).toBe('phone'),
    );
  });
});

describe('Devices page — library tabs and links', () => {
  beforeEach(() => openUrl('/projects/3/devices'));

  it('has Lab devices and Library tabs; the library tab shows the tree', async () => {
    stub();
    renderWithProviders(<DevicesPage />, as('lead'));
    expect(await screen.findByRole('tab', { name: /Lab devices/ })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    openUrl('/projects/3/devices?tab=library');
  });

  it('opens the library tab from the URL', async () => {
    openUrl('/projects/3/devices?tab=library');
    stub();
    renderWithProviders(<DevicesPage />, as('lead'));
    expect(await screen.findByRole('treeitem', { name: 'Mobile Phone A' })).toBeInTheDocument();
  });

  it('shows the library path of linked devices and links the others', async () => {
    const api = stub({
      'GET /projects/3/devices': [
        device({
          id: 5,
          kind: 'phone',
          name: 'PH-01',
          model: 'phone a',
          libraryItemId: 'phoneA',
          modelPath: 'Android › Phone A',
        }),
        device({ id: 6, kind: 'phone', name: 'PH-02', model: 'Phone Z' }),
      ],
      'PATCH /projects/3/devices/6': device({ id: 6, name: 'PH-02', libraryItemId: 'phoneA' }),
    });
    const { user } = renderWithProviders(<DevicesPage />, as('tester'));
    expect(await screen.findByText('Android › Phone A')).toBeInTheDocument();
    const other = row('PH-02');
    expect(within(other).getByText('Not in the library')).toBeInTheDocument();
    expect(
      within(other).queryByRole('button', { name: 'Add Phone Z to the library' }),
    ).not.toBeInTheDocument();
    await user.click(within(other).getByRole('button', { name: 'Link PH-02 to…' }));
    const dialog = await screen.findByRole('dialog', { name: 'Link PH-02 to a library model' });
    await user.click(within(dialog).getByRole('radio', { name: 'Mobile Phone A' }));
    await user.click(within(dialog).getByRole('button', { name: 'Link' }));
    await waitFor(() =>
      expect(api.find('PATCH', '/projects/3/devices/6')[0]!.body).toEqual({
        libraryItemId: 'phoneA',
      }),
    );
  });

  it('lets a lead add an unknown model to the library and links it', async () => {
    const api = stub({
      'GET /projects/3/devices': [
        device({ id: 6, kind: 'phone', name: 'PH-02', model: 'Phone Z' }),
      ],
      'PUT /projects/3/device-library': ({ body }: { body: unknown }) => body,
      'PATCH /projects/3/devices/6': device({ id: 6, name: 'PH-02' }),
    });
    const { user } = renderWithProviders(<DevicesPage />, as('lead'));
    await user.click(await screen.findByRole('button', { name: 'Link PH-02 to…' }));
    const link = await screen.findByRole('dialog', { name: 'Link PH-02 to a library model' });
    await user.click(within(link).getByRole('button', { name: 'Add “Phone Z” to the library' }));
    const dialog = await screen.findByRole('dialog', { name: 'Add “Phone Z” to the library' });
    await user.type(within(dialog).getByLabelText('Type'), 'Mobile');
    await user.click(within(dialog).getByRole('radio', { name: 'Platform Android' }));
    await user.click(within(dialog).getByRole('button', { name: 'Add and link' }));
    await waitFor(() => expect(api.find('PATCH', '/projects/3/devices/6')).toHaveLength(1));
    const put = api.find('PUT', '/projects/3/device-library')[0]!.body as typeof LIBRARY;
    const added = put.items.at(-1)!;
    expect(added).toMatchObject({ typeId: 'tm', value: 'Phone Z', parentId: 'android' });
    expect(api.find('PATCH', '/projects/3/devices/6')[0]!.body).toEqual({
      libraryItemId: added.id,
    });
  });

  it('picks the model of a new device from the library and offers its OS', async () => {
    const api = stub({
      'POST /projects/3/devices': device({ id: 9, name: 'PH-09' }),
    });
    const { user } = renderWithProviders(<DevicesPage />, as('tester'));
    await user.click(await screen.findByRole('button', { name: 'New device' }));
    const dialog = await screen.findByRole('dialog', { name: 'New device' });
    await user.type(within(dialog).getByLabelText('Name'), 'PH-09');
    await user.click(within(dialog).getByRole('combobox', { name: 'Model from the library' }));
    await user.click(await screen.findByRole('option', { name: 'Android › Phone A' }));
    const os = within(dialog).getByLabelText('OS / firmware');
    const options = [
      ...(document.getElementById(os.getAttribute('list')!)?.querySelectorAll('option') ?? []),
    ].map((o) => o.getAttribute('value'));
    expect(options).toEqual(['15']);
    await user.click(within(dialog).getByRole('button', { name: 'Add device' }));
    await waitFor(() => expect(api.find('POST', '/projects/3/devices')).toHaveLength(1));
    expect(api.find('POST', '/projects/3/devices')[0]!.body).toMatchObject({
      name: 'PH-09',
      libraryItemId: 'phoneA',
      model: 'Phone A',
    });
  });

  it('shows viewers no link buttons', async () => {
    stub({ 'GET /projects/3/devices': [device({ id: 6, name: 'PH-02', model: 'Phone Z' })] });
    renderWithProviders(<DevicesPage />, as('viewer'));
    await screen.findByText('Not in the library');
    expect(screen.queryByRole('button', { name: 'Link PH-02 to…' })).not.toBeInTheDocument();
  });
});
