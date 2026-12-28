import { describe, expect, it } from '@jest/globals';
import { screen, waitFor, within } from '@testing-library/react';
import { apiError, mockApi } from '@/features/cases/test-utils';
import { makeRunRef } from '@/features/runs/unit/test-fixtures';
import { renderWithProviders } from '@/test/render';
import { makeProposal, testerAuth } from '../test-fixtures';
import { CompletedPlanNotice, RequestRun } from './run-lines';
import { WithdrawDialog } from './withdraw-dialog';

const AT = '2026-12-20T03:00:00.000Z';
const textOf = (ui: React.ReactElement) => {
  mockApi({});
  return renderWithProviders(ui).container.textContent!.trim();
};

describe('the run of a request', () => {
  it.each([
    ['Read in RUN-9', {}],
    ['RUN-9 keeps the ID as it was recorded', { runKeepsId: true }],
    [
      'RUN-9 was read again; the request goes on for RUN-7 and RUN-5',
      { runLeftAt: AT, runs: [makeRunRef(5), makeRunRef(7)] },
    ],
  ])('%s', (text, overrides) => {
    expect(textOf(<RequestRun proposal={makeProposal(overrides)} />)).toBe(text);
  });

  it('opens a long list of runs in place', async () => {
    const runs = [1, 2, 3, 4, 5].map((id) => makeRunRef(id));
    mockApi({});
    const { user, container } = renderWithProviders(
      <RequestRun proposal={makeProposal({ runLeftAt: AT, runs })} />,
    );
    expect(container).toHaveTextContent('RUN-5, RUN-4, RUN-3 and 2 more');
    await user.click(screen.getByRole('button', { name: 'and 2 more' }));
    expect(container).toHaveTextContent('RUN-5, RUN-4, RUN-3, RUN-2 and RUN-1');
  });
});

describe('a unit whose plan is completed', () => {
  const own = makeRunRef(9, { planCompleted: true });
  const other = makeRunRef(4, { planCompleted: true, place: null });

  it('is named, with what an approver can do instead', () => {
    expect(textOf(<CompletedPlanNotice runs={[own, makeRunRef(5)]} canApprove />)).toBe(
      'The plan of RUN-9 is completed, so its unit cannot be read again.  You can put the IDs right and approve instead.',
    );
  });

  it('does not speak of a plan of another project', () => {
    expect(textOf(<CompletedPlanNotice runs={[other]} canApprove={false} />)).toBe(
      'The unit of RUN-4 cannot be read again.',
    );
  });

  it('says nothing while every plan is open', () => {
    expect(textOf(<CompletedPlanNotice runs={[makeRunRef(5)]} canApprove />)).toBe('');
  });
});

describe('withdrawing a request with the reading of somebody else', () => {
  it('says what to do instead, and does not try again', async () => {
    const { find } = mockApi({
      'POST /catalog/proposals/21/withdraw': apiError(409, 'CATALOG_PROPOSAL_SHARED'),
    });
    const { user } = renderWithProviders(
      <WithdrawDialog
        proposal={makeProposal({ own: true, runs: [makeRunRef(9, { planCompleted: true })] })}
        onClose={() => undefined}
      />,
      { auth: testerAuth() },
    );
    const dialog = within(await screen.findByRole('dialog'));
    expect(dialog.getByText(/The plan of/)).toHaveTextContent('its unit cannot be read again');
    const send = dialog.getByRole('button', { name: 'Withdraw' });
    await waitFor(() => expect(send).toBeEnabled());
    await user.click(send);
    expect(await dialog.findByText(/Read your own run again instead/)).toBeInTheDocument();
    expect(send).toBeDisabled();
    expect(find('POST', '/catalog/proposals/21/withdraw')).toHaveLength(1);
  });
});
