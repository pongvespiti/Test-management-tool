import { beforeEach, describe, expect, it } from '@jest/globals';
import type { StandBoardDTO } from '@tmt/shared';
import { screen } from '@testing-library/react';
import { resetNavigation } from '@/test/mocks/next-navigation';
import { makeUser, renderWithProviders } from '@/test/render';
import { mockApi } from '../cases/test-utils';
import { StandStickersPage } from './stand-stickers-page';

const stand = (id: number, code: string) => ({
  id,
  zoneId: 10,
  code,
  sortOrder: id,
  currentModel: null,
  inCharge: null,
  note: null,
  updatedBy: null,
  updatedAt: new Date().toISOString(),
  currentBooking: null,
  nextBooking: null,
  openRequests: 0,
  openIssues: 0,
});

const board: StandBoardDTO = {
  zones: [
    { id: 10, name: 'Zone A', sortOrder: 1, stands: [stand(1, 'L1/A-1'), stand(2, 'L1/A-2')] },
  ],
  canManage: true,
  canRequest: false,
};

describe('Stand QR stickers', () => {
  beforeEach(() => resetNavigation());

  it('has one sticker for the lab and one for each stand, with the zone', async () => {
    mockApi({ 'GET /stands': board });
    renderWithProviders(<StandStickersPage />, { auth: { user: makeUser() } });
    expect(await screen.findByRole('img', { name: 'QR code of L1/A-1' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'QR code of L1/A-2' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'QR code of Test stands' })).toBeInTheDocument();
    expect(screen.getAllByText('Zone A')).toHaveLength(2);
    expect(screen.getByRole('button', { name: /Print stickers/ })).toBeVisible();
  });
});
