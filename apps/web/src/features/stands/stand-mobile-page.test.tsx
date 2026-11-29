import { beforeEach, describe, expect, it } from '@jest/globals';
import type { StandBoardDTO, StandDTO, StandIssueDTO } from '@tmt/shared';
import { screen, waitFor, within } from '@testing-library/react';
import { resetNavigation } from '@/test/mocks/next-navigation';
import { makeUser, renderWithProviders } from '@/test/render';
import { mockApi, userRef } from '../cases/test-utils';
import { StandMobilePage } from './stand-mobile-page';

const stand: StandDTO = {
  id: 1,
  zoneId: 10,
  code: 'L1/A-1',
  sortOrder: 10,
  currentModel: 'ACU-25',
  inCharge: 'Ann',
  note: null,
  updatedBy: null,
  updatedAt: new Date().toISOString(),
  currentBooking: null,
  nextBooking: null,
  openRequests: 0,
  openIssues: 1,
};

const issue: StandIssueDTO = {
  id: 7,
  standId: 1,
  standCode: 'L1/A-1',
  text: 'Remote controller missing',
  reportedBy: userRef(1, 'Alice Tester'),
  createdAt: new Date().toISOString(),
  resolvedBy: null,
  resolvedAt: null,
  resolutionNote: null,
};

const board = (can: Partial<StandBoardDTO> = {}): StandBoardDTO => ({
  zones: [{ id: 10, name: 'Zone A', sortOrder: 10, stands: [stand] }],
  canManage: false,
  canRequest: true,
  ...can,
});

const stubs = (extra: Record<string, unknown> = {}) =>
  mockApi({
    'GET /stands/code/L1%2FA-1': stand,
    'GET /stands': board(),
    'GET /stands/events': [],
    'GET /stands/issues': [issue],
    'GET /stands/requests': [],
    'GET /stands/technicians': [userRef(9, 'Tina Tech')],
    ...extra,
  });

describe('Stand page behind the QR sticker', () => {
  beforeEach(() => resetNavigation());

  it('shows the unit on the stand and what a tester can do there', async () => {
    stubs();
    renderWithProviders(<StandMobilePage code="L1/A-1" />, { auth: { user: makeUser() } });
    expect(await screen.findByRole('heading', { name: 'L1/A-1' })).toBeInTheDocument();
    expect(screen.getByText('ACU-25')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Request install \/ uninstall/ })).toBeVisible();
    expect(screen.getByRole('button', { name: /Book this stand/ })).toBeVisible();
    expect(screen.getByRole('button', { name: /Report a problem/ })).toBeVisible();
    expect(await screen.findByText('Remote controller missing')).toBeInTheDocument();
    // Only technicians and administrators close a problem.
    expect(screen.queryByRole('button', { name: /Resolve:/ })).not.toBeInTheDocument();
  });

  it('opens the request form with this stand already chosen', async () => {
    stubs();
    const { user } = renderWithProviders(<StandMobilePage code="L1/A-1" />, {
      auth: { user: makeUser() },
    });
    await user.click(await screen.findByRole('button', { name: /Request install \/ uninstall/ }));
    const form = await screen.findByRole('dialog', { name: 'Request a technician' });
    expect(within(form).getByRole('combobox', { name: 'Stand' })).toHaveTextContent('L1/A-1');
  });

  it('reports a problem on the stand', async () => {
    const api = stubs({ 'POST /stands/1/issues': issue });
    const { user } = renderWithProviders(<StandMobilePage code="L1/A-1" />, {
      auth: { user: makeUser() },
    });
    await user.click(await screen.findByRole('button', { name: /Report a problem/ }));
    const form = await screen.findByRole('dialog', { name: 'Report a problem at L1/A-1' });
    await user.click(within(form).getByRole('button', { name: 'Report' }));
    expect(await within(form).findByText(/required|empty|Enter/i)).toBeInTheDocument();
    await user.type(within(form).getByLabelText('What is wrong'), 'Cable cut');
    await user.click(within(form).getByRole('button', { name: 'Report' }));
    await waitFor(() => expect(api.find('POST', '/stands/1/issues')).toHaveLength(1));
    expect(api.find('POST', '/stands/1/issues')[0]!.body).toEqual({ text: 'Cable cut' });
  });

  it('lets a technician close a problem; testers do not get the booking buttons', async () => {
    const api = stubs({
      'GET /stands': board({ canManage: true, canRequest: false }),
      'POST /stands/issues/7/resolve': { ...issue, resolvedAt: new Date().toISOString() },
    });
    const { user } = renderWithProviders(<StandMobilePage code="L1/A-1" />, {
      auth: { user: makeUser({ id: 9, isTechnician: true }), isTechnician: true },
    });
    await user.click(
      await screen.findByRole('button', { name: 'Resolve: Remote controller missing' }),
    );
    await waitFor(() => expect(api.find('POST', '/stands/issues/7/resolve')).toHaveLength(1));
    expect(screen.queryByRole('button', { name: /Book this stand/ })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Report a problem/ })).toBeVisible();
  });
});
