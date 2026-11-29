import { beforeEach, describe, expect, it } from '@jest/globals';
import type { DeviceDTO, ProjectRole } from '@tmt/shared';
import { screen, waitFor } from '@testing-library/react';
import { resetNavigation } from '@/test/mocks/next-navigation';
import { makeProject, makeUser, renderWithProviders } from '@/test/render';
import { mockApi } from '../cases/test-utils';
import { DeviceMobilePage } from './device-mobile-page';
import { DeviceStickersPage } from './device-stickers-page';

const device = (overrides: Partial<DeviceDTO> = {}): DeviceDTO => ({
  id: 1,
  kind: 'phone',
  name: 'Phone K9',
  model: 'Phone A',
  libraryItemId: null,
  modelPath: null,
  serial: 'SN-9',
  osVersion: 'Android 15',
  status: 'available',
  holder: null,
  heldSince: null,
  note: null,
  createdAt: '2026-11-01T00:00:00Z',
  updatedAt: '2026-11-01T00:00:00Z',
  ...overrides,
});

const as = (role: ProjectRole = 'tester') => ({
  project: makeProject({ myRole: role }),
  auth: { user: makeUser() },
});

describe('Device page behind the QR sticker', () => {
  beforeEach(() => resetNavigation());

  it('takes a free device', async () => {
    const api = mockApi({
      'GET /projects/3/devices/1': device(),
      'POST /projects/3/devices/1/check-out': device({ status: 'in_use' }),
    });
    const { user } = renderWithProviders(<DeviceMobilePage deviceId={1} />, as());
    expect(await screen.findByRole('heading', { name: 'Phone K9' })).toBeInTheDocument();
    expect(screen.getByText('Android 15')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Take this device' }));
    await waitFor(() =>
      expect(api.find('POST', '/projects/3/devices/1/check-out')).toHaveLength(1),
    );
  });

  it('returns a device held by the caller; a viewer gets no buttons', async () => {
    const held = device({
      status: 'in_use',
      holder: { id: 1, username: 'alice', displayName: 'Alice Tester' },
      heldSince: '2026-11-10T00:00:00Z',
    });
    const api = mockApi({
      'GET /projects/3/devices/1': held,
      'POST /projects/3/devices/1/return': device(),
    });
    const { user, unmount } = renderWithProviders(<DeviceMobilePage deviceId={1} />, as());
    await user.click(await screen.findByRole('button', { name: 'Return this device' }));
    await waitFor(() => expect(api.find('POST', '/projects/3/devices/1/return')).toHaveLength(1));
    unmount();

    mockApi({ 'GET /projects/3/devices/1': device() });
    renderWithProviders(<DeviceMobilePage deviceId={1} />, as('viewer'));
    expect(await screen.findByRole('heading', { name: 'Phone K9' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Take this device' })).not.toBeInTheDocument();
  });

  it('prints one sticker per device', async () => {
    mockApi({
      'GET /projects/3/devices': [device(), device({ id: 2, name: 'Unit A', kind: 'unit' })],
    });
    renderWithProviders(<DeviceStickersPage />, as());
    expect(await screen.findByRole('img', { name: 'QR code of Phone K9' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'QR code of Unit A' })).toBeInTheDocument();
  });
});
