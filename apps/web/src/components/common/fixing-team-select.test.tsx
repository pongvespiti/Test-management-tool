import { describe, expect, it, jest } from '@jest/globals';
import type { DefectTeamDTO } from '@tmt/shared';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '@/test/render';
import { mockApi, userRef } from '@/features/cases/test-utils';
import { FixingTeamSelect } from './fixing-team-select';

const teams: DefectTeamDTO[] = [
  { id: 7, name: 'App', lead: userRef(4, 'Dana Dev'), members: [], openDefects: 1 },
  { id: 9, name: 'Cloud', lead: null, members: [], openDefects: 0 },
];

describe('FixingTeamSelect', () => {
  it('passes the chosen team (with its lead) on, or null for no team', async () => {
    mockApi({ 'GET /projects/3/defect-teams': teams });
    const onChange = jest.fn();
    const { user, rerender } = renderWithProviders(
      <FixingTeamSelect projectId={3} value={null} onChange={onChange} aria-label="Fixing team" />,
    );
    const box = screen.getByRole('combobox', { name: 'Fixing team' });
    await screen.findByText('No team');
    await user.click(box);
    await user.click(await screen.findByRole('option', { name: 'App' }));
    expect(onChange).toHaveBeenCalledWith(teams[0]);

    rerender(
      <FixingTeamSelect projectId={3} value={7} onChange={onChange} aria-label="Fixing team" />,
    );
    await user.click(screen.getByRole('combobox', { name: 'Fixing team' }));
    await user.click(await screen.findByRole('option', { name: 'No team' }));
    expect(onChange).toHaveBeenLastCalledWith(null);
  });
});
