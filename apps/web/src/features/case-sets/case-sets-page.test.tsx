import { beforeEach, describe, expect, it } from '@jest/globals';
import type { CaseSetDTO } from '@tmt/shared';
import { screen, waitFor, within } from '@testing-library/react';
import { mockApi, openUrl, urlParams } from '@/features/cases/test-utils';
import { makeProject, renderWithProviders } from '@/test/render';
import { CaseSetsPage } from './case-sets-page';

const T = '2026-11-01T00:00:00.000Z';
const caseSet = (overrides: Partial<CaseSetDTO> = {}): CaseSetDTO => ({
  id: 1,
  suiteId: 2,
  suiteName: 'Unit operation test',
  name: 'Smoke',
  description: 'Before every release',
  caseCount: 4,
  createdBy: null,
  updatedBy: { id: 1, username: 'alice', displayName: 'Alice Tester' },
  createdAt: T,
  updatedAt: T,
  ...overrides,
});
const sets = [
  caseSet(),
  caseSet({ id: 2, suiteId: 1, suiteName: 'Adapter test', name: 'Regression', description: null }),
  caseSet({ id: 3, name: 'Timer', description: null, caseCount: 1 }),
];

const handlers = (extra: Record<string, unknown> = {}) => ({
  'GET /projects/3/case-sets': sets,
  'GET /projects/3/suites': [],
  ...extra,
});

describe('CaseSetsPage', () => {
  beforeEach(() => openUrl('/projects/3/case-sets'));

  it('groups the sets by suite, with a search and the count inside', async () => {
    mockApi(handlers());
    const { user } = renderWithProviders(<CaseSetsPage />, { project: makeProject() });
    const unit = await screen.findByRole('region', { name: 'Unit operation test' });
    expect(within(unit).getAllByRole('button', { name: /^(Smoke|Timer)$/ })).toHaveLength(2);
    const smoke = within(unit).getByRole('button', { name: 'Smoke' }).closest('li')!;
    expect(smoke).toHaveTextContent('Before every release');
    expect(smoke).toHaveTextContent('4 cases ·');
    const groups = screen.getAllByRole('region').map((r) => r.getAttribute('aria-label'));
    expect(groups).toEqual(['Adapter test', 'Unit operation test']);
    expect(screen.getByText('3 sets')).toBeInTheDocument();

    await user.type(screen.getByRole('textbox', { name: 'Search case sets' }), 'adapter');
    expect(screen.getByText('1 of 3')).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Unit operation test' })).not.toBeInTheDocument();
    await user.type(screen.getByRole('textbox', { name: 'Search case sets' }), 'zzz');
    expect(screen.getByText('No case sets match the search.')).toBeInTheDocument();
  });

  it('opens a set and deletes one from the row menu', async () => {
    const api = mockApi(handlers({ 'DELETE /projects/3/case-sets/3': undefined }));
    const { user } = renderWithProviders(<CaseSetsPage />, { project: makeProject() });
    await user.click(await screen.findByRole('button', { name: 'Regression' }));
    expect(urlParams()).toEqual({ set: '2' });

    await user.click(screen.getByRole('button', { name: 'Actions for Timer' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Delete' }));
    const confirm = await screen.findByRole('alertdialog', {
      name: 'Delete case set “Timer”?',
    });
    await user.click(within(confirm).getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(api.find('DELETE', '/projects/3/case-sets/3')).toHaveLength(1));
  });

  it('shows the sets read-only to viewers', async () => {
    mockApi(handlers());
    const { user } = renderWithProviders(<CaseSetsPage />, {
      project: makeProject({ myRole: 'viewer' }),
    });
    await user.click(await screen.findByRole('button', { name: 'Actions for Smoke' }));
    expect(await screen.findByRole('menuitem', { name: 'Open' })).toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: 'Edit' })).not.toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: 'Delete' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'New case set' })).not.toBeInTheDocument();
  });
});
