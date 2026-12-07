import { describe, expect, it, jest } from '@jest/globals';
import type { DefectTeamDTO } from '@tmt/shared';
import { screen, waitFor, within } from '@testing-library/react';
import { renderWithProviders } from '@/test/render';
import { member, mockApi, userRef } from '../cases/test-utils';
import { makeDefect } from '../runs/test-fixtures';
import { AssignDialog } from './assign-dialog';

const teams: DefectTeamDTO[] = [
  {
    id: 7,
    name: 'App',
    lead: userRef(4, 'Dan Dev'),
    members: [userRef(4, 'Dan Dev'), userRef(3, 'Cara Dev')],
    openDefects: 1,
  },
  { id: 9, name: 'Cloud', lead: null, members: [], openDefects: 0 },
];

function renderDialog(defectOverrides = {}) {
  const defect = makeDefect({ id: 13, key: 'BUG-13', assignee: null, ...defectOverrides });
  const onOpenChange = jest.fn();
  const api = mockApi({
    'GET /projects/3/defect-teams': teams,
    'GET /projects/3/members': [
      member(1, 'Alice Tester', 'tester'),
      member(3, 'Cara Dev', 'developer'),
      member(4, 'Dan Dev', 'developer'),
      member(5, 'Eli Viewer', 'viewer'),
    ],
    'PATCH /projects/3/defects/13': makeDefect({ id: 13, key: 'BUG-13' }),
  });
  const view = renderWithProviders(
    <AssignDialog defect={defect} open onOpenChange={onOpenChange} />,
  );
  return { ...view, api, onOpenChange };
}

describe('AssignDialog', () => {
  it('chooses the team lead with the team and saves team and person together', async () => {
    const { user, api, onOpenChange } = renderDialog();
    const dialog = await screen.findByRole('dialog', { name: 'Assign BUG-13' });
    await user.click(within(dialog).getByRole('combobox', { name: 'Fixing team' }));
    await user.click(await screen.findByRole('option', { name: 'App' }));
    expect(within(dialog).getByRole('combobox', { name: 'Assignee' })).toHaveTextContent('Dan Dev');
    await user.click(within(dialog).getByRole('button', { name: 'Assign' }));
    await waitFor(() => expect(api.find('PATCH', '/projects/3/defects/13')).toHaveLength(1));
    expect(api.find('PATCH', '/projects/3/defects/13')[0]!.body).toEqual({
      fixingTeamId: 7,
      assigneeId: 4,
    });
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
  });

  it('lists the team people first with the lead on top, then the others, never viewers', async () => {
    const { user } = renderDialog({ fixingTeam: { id: 7, name: 'App' } });
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('combobox', { name: 'Assignee' }));
    const options = (await screen.findAllByRole('option')).map((o) => o.textContent);
    expect(options).toEqual(['Dan Dev (Team lead)', 'Cara Dev', 'Alice Tester', 'Unassigned']);
    expect(screen.getByText('Team App')).toBeInTheDocument();
    expect(screen.getByText('Others in the project')).toBeInTheDocument();
  });

  it('assigns a person outside the team and can clear the team', async () => {
    const { user, api } = renderDialog({
      fixingTeam: { id: 7, name: 'App' },
      assignee: userRef(4, 'Dan Dev'),
    });
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('combobox', { name: 'Assignee' }));
    await user.click(await screen.findByRole('option', { name: 'Alice Tester' }));
    await user.click(within(dialog).getByRole('combobox', { name: 'Fixing team' }));
    await user.click(await screen.findByRole('option', { name: 'No team' }));
    await user.click(within(dialog).getByRole('button', { name: 'Assign' }));
    await waitFor(() => expect(api.find('PATCH', '/projects/3/defects/13')).toHaveLength(1));
    const body = api.find('PATCH', '/projects/3/defects/13')[0]!.body as Record<string, unknown>;
    expect(body.fixingTeamId).toBeNull();
    expect(body.assigneeId).toBe(1);
  });

  it('keeps the person when the chosen team has no lead', async () => {
    const { user } = renderDialog({ assignee: userRef(1, 'Alice Tester') });
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('combobox', { name: 'Fixing team' }));
    await user.click(await screen.findByRole('option', { name: 'Cloud' }));
    expect(within(dialog).getByRole('combobox', { name: 'Assignee' })).toHaveTextContent(
      'Alice Tester',
    );
  });
});
