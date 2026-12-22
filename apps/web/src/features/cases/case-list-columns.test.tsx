import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { screen, within } from '@testing-library/react';
import { makeProject, renderWithProviders } from '@/test/render';
import { mockTableLayout } from '@/test/table-layout';
import { CasesPage } from './cases-page';
import { makeCase, makeSuite, makeTree, mockApi, openUrl, paged } from './test-utils';

const suite = makeSuite({
  // A custom field may carry the key and the label of a built-in column.
  fieldDefs: [{ key: 'owner', label: 'Priority', type: 'text', showInTable: true }],
});

async function renderPage(myRole: 'lead' | 'viewer' = 'lead') {
  mockApi({
    'GET /projects/3/suites': [suite],
    'GET /projects/3/suites/1/sections': makeTree(),
    'GET /projects/3/suites/1/cases': paged([makeCase({ custom: { owner: 'Line 2' } })]),
    'GET /projects/3/suites/1/cases/facets': {
      status: {},
      priority: {},
      type: {},
      owner: {},
      tag: {},
    },
    'GET /projects/3/tags': [],
    'GET /projects/3/members': [],
  });
  const utils = renderWithProviders(<CasesPage />, { project: makeProject({ myRole }) });
  await screen.findByRole('row', { name: /UOT-001/ });
  return utils;
}

const pinned = () =>
  screen
    .getAllByRole<HTMLTableCellElement>('columnheader')
    .filter((th) => th.hasAttribute('data-pin'))
    .map((th) => [th.textContent, th.style.left]);
const pinItem = (name: string, at = 0) =>
  within(screen.getByRole('group', { name: 'Pinned columns' })).getAllByRole('menuitemcheckbox', {
    name,
  })[at]!;

describe('Columns of the case list', () => {
  beforeEach(() => {
    openUrl('/projects/3/cases');
    window.localStorage.clear();
  });
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('hides a built-in or a custom column from the View menu and remembers it', async () => {
    const { user, unmount } = await renderPage();
    expect(screen.getByText('Line 2')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'View' }));
    expect(screen.getByRole('menuitemcheckbox', { name: /^ID.*Always shown/ })).toBeChecked();
    // Columns: Priority, then the custom field of the same name; the pins repeat both.
    await user.click(screen.getAllByRole('menuitemcheckbox', { name: 'Priority' })[1]!);
    await user.click(screen.getAllByRole('menuitemcheckbox', { name: 'Updated' })[0]!);
    await user.keyboard('{Escape}');
    expect(screen.queryByText('Line 2')).not.toBeInTheDocument();
    expect(screen.queryByRole('columnheader', { name: /Updated/ })).not.toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: /Owner/ })).toBeInTheDocument();
    unmount();

    const { user: again } = await renderPage();
    expect(screen.queryByText('Line 2')).not.toBeInTheDocument();
    await again.click(screen.getByRole('button', { name: 'View' }));
    await again.click(screen.getByRole('menuitem', { name: 'Reset to default' }));
    expect(screen.getByText('Line 2')).toBeInTheDocument();
  });

  it('pins the ID with its tick box by default, and any other column after them', async () => {
    mockTableLayout(700, 100);
    const { user } = await renderPage();
    expect(pinned()).toEqual([
      ['', '0px'],
      ['ID', '100px'],
    ]);
    await user.click(screen.getByRole('button', { name: 'View' }));
    await user.click(pinItem('Priority', 1));
    await user.keyboard('{Escape}');
    expect(pinned()).toEqual([
      ['', '0px'],
      ['ID', '100px'],
      ['Priority', '200px'],
    ]);
    const row = screen.getByRole('row', { name: /UOT-001/ });
    expect(within(row).getByText('Line 2').closest('td')).toHaveStyle({ left: '200px' });

    await user.click(screen.getByRole('button', { name: 'View' }));
    await user.click(pinItem('ID'));
    await user.keyboard('{Escape}');
    expect(pinned()).toEqual([['Priority', '0px']]);
    expect(window.localStorage.getItem('tmt:casesPinnedColumns')).toBe('["field:owner"]');
  });

  it('pins the ID alone for a viewer, who has no tick boxes', async () => {
    mockTableLayout(700, 100);
    await renderPage('viewer');
    expect(pinned()).toEqual([['ID', '0px']]);
  });
});
