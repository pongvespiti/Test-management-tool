import { describe, expect, it } from '@jest/globals';
import type { DefectTeamDTO } from '@tmt/shared';
import { screen, waitFor, within } from '@testing-library/react';
import { makeProject, renderWithProviders } from '@/test/render';
import { apiError, member, mockApi, userRef, type ApiCall } from '../cases/test-utils';
import { DefectTeamsPage } from './defect-teams-page';

const team = (overrides: Partial<DefectTeamDTO> = {}): DefectTeamDTO => ({
  id: 7,
  name: 'App',
  lead: userRef(4, 'Dana Dev'),
  members: [userRef(4, 'Dana Dev')],
  openDefects: 3,
  ...overrides,
});

function renderPage(role: 'lead' | 'tester', teams: DefectTeamDTO[], extra = {}) {
  const api = mockApi({
    'GET /projects/3/defect-teams': teams,
    'GET /projects/3/members': [
      member(1, 'Alice Tester', 'tester'),
      member(4, 'Dana Dev', 'developer'),
      member(5, 'Eli Viewer', 'viewer'),
    ],
    'POST /projects/3/defect-teams': ({ body }: ApiCall) => ({
      ...team({ id: 8, openDefects: 0 }),
      ...(body as object),
    }),
    'PATCH /projects/3/defect-teams/7': team({ name: 'App team' }),
    'DELETE /projects/3/defect-teams/7': undefined,
    ...extra,
  });
  const view = renderWithProviders(<DefectTeamsPage />, { project: makeProject({ myRole: role }) });
  return { ...view, api };
}

describe('DefectTeamsPage', () => {
  it('lists the teams with lead and open defects', async () => {
    renderPage('lead', [team(), team({ id: 9, name: 'Cloud', lead: null, openDefects: 0 })]);
    const row = await screen.findByRole('row', { name: 'App' });
    const [, lead] = within(row).getAllByRole('cell');
    expect(lead).toHaveTextContent('Dana Dev');
    expect(within(row).getByText('3')).toBeInTheDocument();
    expect(
      within(screen.getByRole('row', { name: 'Cloud' })).getByText('No lead yet'),
    ).toBeInTheDocument();
  });

  it('lists the members of each team', async () => {
    renderPage('lead', [
      team({ members: [userRef(4, 'Dana Dev'), userRef(1, 'Alice Tester')] }),
      team({ id: 9, name: 'Cloud', lead: null, members: [], openDefects: 0 }),
    ]);
    const row = await screen.findByRole('row', { name: 'App' });
    expect(within(row).getByText('Dana Dev, Alice Tester')).toBeInTheDocument();
    expect(
      within(screen.getByRole('row', { name: 'Cloud' })).getByText('No members yet'),
    ).toBeInTheDocument();
  });

  it('shows an empty state with the add button to a lead', async () => {
    renderPage('lead', []);
    expect(await screen.findByText('No fixing teams yet')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add team' })).toBeEnabled();
  });

  it('is read only for a tester', async () => {
    renderPage('tester', [team()]);
    await screen.findByRole('row', { name: 'App' });
    expect(screen.queryByRole('button', { name: 'Add team' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Edit' })).not.toBeInTheDocument();
    expect(screen.getByText(/read only/)).toBeInTheDocument();
  });

  it('adds a team with a lead who works on defects', async () => {
    const { user, api } = renderPage('lead', []);
    await user.click(await screen.findByRole('button', { name: 'Add team' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Add team' }));
    expect(await within(dialog).findByText(/name/i)).toBeInTheDocument();
    expect(api.find('POST', '/projects/3/defect-teams')).toHaveLength(0);

    await user.type(within(dialog).getByLabelText(/Team name/), 'Firmware');
    await user.click(within(dialog).getByRole('combobox', { name: 'Team lead' }));
    expect(screen.queryByRole('option', { name: /Eli Viewer/ })).not.toBeInTheDocument();
    await user.click(await screen.findByRole('option', { name: /Dana Dev/ }));
    await user.click(within(dialog).getByRole('button', { name: 'Add team' }));
    await waitFor(() => expect(api.find('POST', '/projects/3/defect-teams')).toHaveLength(1));
    // The lead is a member of his team.
    expect(api.find('POST', '/projects/3/defect-teams')[0]!.body).toEqual({
      name: 'Firmware',
      leadId: 4,
      memberIds: [4],
    });
  });

  it('saves the people chosen as members, viewers are not offered', async () => {
    const { user, api } = renderPage('lead', []);
    await user.click(await screen.findByRole('button', { name: 'Add team' }));
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText(/Team name/), 'Cloud');
    await user.click(within(dialog).getByRole('combobox', { name: /Members/ }));
    expect(screen.queryByRole('option', { name: /Eli Viewer/ })).not.toBeInTheDocument();
    await user.click(await screen.findByRole('option', { name: /Alice Tester/ }));
    await user.click(await screen.findByRole('option', { name: /Dana Dev/ }));
    await user.keyboard('{Escape}');
    await user.click(within(dialog).getByRole('button', { name: 'Add team' }));
    await waitFor(() => expect(api.find('POST', '/projects/3/defect-teams')).toHaveLength(1));
    expect(api.find('POST', '/projects/3/defect-teams')[0]!.body).toEqual({
      name: 'Cloud',
      leadId: null,
      memberIds: [1, 4],
    });
  });

  it('shows a taken name on the field', async () => {
    const { user } = renderPage('lead', [team()], {
      'POST /projects/3/defect-teams': apiError(409, 'DEFECT_TEAM_NAME_TAKEN'),
    });
    await user.click(await screen.findByRole('button', { name: 'Add team' }));
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText(/Team name/), 'App');
    await user.click(within(dialog).getByRole('button', { name: 'Add team' }));
    expect(
      await within(dialog).findByText('A team with this name already exists'),
    ).toBeInTheDocument();
  });

  it('renames a team', async () => {
    const { user, api } = renderPage('lead', [team()]);
    const row = await screen.findByRole('row', { name: 'App' });
    await user.click(within(row).getByRole('button', { name: 'Edit' }));
    const dialog = await screen.findByRole('dialog');
    const name = within(dialog).getByLabelText(/Team name/);
    await user.clear(name);
    await user.type(name, 'App team');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(api.find('PATCH', '/projects/3/defect-teams/7')).toHaveLength(1));
    expect(api.find('PATCH', '/projects/3/defect-teams/7')[0]!.body).toEqual({
      name: 'App team',
      leadId: 4,
      memberIds: [4],
    });
  });

  it('deletes a team after confirmation and says its defects stay', async () => {
    const { user, api } = renderPage('lead', [team()]);
    const row = await screen.findByRole('row', { name: 'App' });
    await user.click(within(row).getByRole('button', { name: 'Delete' }));
    const confirm = await screen.findByRole('alertdialog');
    expect(confirm).toHaveTextContent('Its defects stay as they are, without a team.');
    await user.click(within(confirm).getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(api.find('DELETE', '/projects/3/defect-teams/7')).toHaveLength(1));
  });
});
