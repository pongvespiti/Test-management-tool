import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { onlineManager } from '@tanstack/react-query';
import { screen, waitFor, within } from '@testing-library/react';
import { mockRouter } from '@/test/mocks/next-navigation';
import { makeProject, renderWithProviders } from '@/test/render';
import { followUrl, member, mockApi, openUrl, paged, urlParams } from '../cases/test-utils';
import { makeDefect, makeDefectItem } from '../runs/test-fixtures';
import { expectSingleLayout } from './defect-form-layout.test-utils';
import { DefectsPage } from './defects-page';

const jiraDefect = makeDefectItem({
  id: 13,
  key: 'BUG-13',
  title: 'App crashes on pairing',
  severity: 'critical',
  status: 'new',
  assignee: null,
  release: null,
  linkSummary: null,
  externalKey: 'TEAM-7',
  externalStatus: 'To Do',
});

function handlers(overrides: Record<string, unknown> = {}) {
  return {
    'GET /projects/3/defects': paged([makeDefectItem(), jiraDefect]),
    'GET /projects/3/defects/facets': {
      status: { new: 1, open: 1 },
      severity: { critical: 1, major: 1 },
      priority: {},
      release: {},
      build: { 8: 1 },
      assignee: { 2: 1, none: 1 },
      team: {},
      stuck: 1,
    },
    'GET /projects/3/defects/12': makeDefect({ id: 12, key: 'BUG-12' }),
    'GET /projects/3/defects/13': makeDefect({
      ...jiraDefect,
      id: 13,
      allowedTransitions: ['open'],
    }),
    'GET /projects/3/integrations': {
      jira: { enabled: true, baseUrl: 'https://jira.example.com', projectKey: 'TEAM' },
    },
    'GET /projects/3/members': [member(1, 'Alice Tester', 'tester'), member(2, 'Bob Lead', 'lead')],
    'GET /projects/3/releases': [],
    'GET /projects/3/builds': [
      {
        id: 8,
        releaseId: 5,
        name: '1.1.7(2.0.0)',
        notes: null,
        builtDate: null,
        runCount: 0,
        defectCount: 0,
        createdAt: '',
        updatedAt: '',
      },
    ],
    ...overrides,
  };
}

function renderPage(role: 'lead' | 'tester' | 'viewer' = 'tester', overrides = {}) {
  const api = mockApi(handlers(overrides));
  const utils = renderWithProviders(<DefectsPage />, { project: makeProject({ myRole: role }) });
  const sync = () => {
    followUrl();
    utils.rerender(<DefectsPage />);
  };
  return { ...utils, api, sync };
}

/** A row of the queue (the inspector repeats the title of the selected defect). */
const queueRow = async (text: string) => {
  await screen.findAllByRole('listitem');
  const item = screen.getAllByRole('listitem').find((el) => el.textContent?.includes(text))!;
  // The list item wraps the button that is the real row.
  return within(item).getByRole('button');
};

const listCalls = (api: ReturnType<typeof mockApi>) =>
  api.find('GET', '/projects/3/defects').filter((c) => c.query.get('pageSize') !== '1');

type User = ReturnType<typeof renderPage>['user'];
/** "+ Filter" → pick what to filter by. */
const addFilter = async (user: User, name: string) => {
  await user.click(screen.getByRole('button', { name: 'Filter' }));
  await user.click(screen.getByRole('menuitem', { name: new RegExp(`^${name}`) }));
};

/** Group headings of the queue (they carry a count); the detail panel has its own h2. */
const groupHeadings = () =>
  screen.queryAllByRole('heading', { level: 2 }).filter((h) => h.querySelector('span'));

describe('DefectsPage', () => {
  beforeEach(() => {
    openUrl('/projects/3/defects');
    window.localStorage.clear();
  });

  afterEach(() => onlineManager.setOnline(true));

  it('says so instead of keeping the old rows when a search cannot reach the server', async () => {
    const { user, sync } = renderPage();
    await queueRow('BUG-12');
    onlineManager.setOnline(false);
    await user.type(screen.getByLabelText('Search defects'), 'timer{Enter}');
    sync();
    // The earlier list is not shown as the answer to "timer".
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('No connection');
    expect(screen.queryByRole('listitem')).not.toBeInTheDocument();
    // The connection returns: the query runs by itself and the list is back.
    onlineManager.setOnline(true);
    await queueRow('BUG-12');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('filters the defects by build, with the count of each build', async () => {
    const { user } = renderPage();
    await queueRow('BUG-12');
    await addFilter(user, 'Build');
    const build = screen.getByRole('checkbox', { name: /1.1.7\(2.0.0\)/ });
    expect(build.closest('label')).toHaveTextContent('1');
    await user.click(build);
    expect(urlParams().build).toBe('8');
  });

  it('sends the build of the URL with the list request and offers to clear the filters', async () => {
    openUrl('/projects/3/defects?build=8');
    const { api } = renderPage();
    await queueRow('BUG-12');
    expect(listCalls(api)[0]!.query.get('buildId')).toBe('8');
    expect(await screen.findByRole('button', { name: 'Change filter Build' })).toHaveTextContent(
      '1.1.7(2.0.0)',
    );
    expect(screen.getByRole('button', { name: 'Clear all' })).toBeInTheDocument();
  });

  it('lists the defects grouped by status with the open count', async () => {
    const { api } = renderPage();
    const row = await queueRow('BUG-12');
    expect(row).toHaveTextContent('Fan does not start');
    expect(row).toHaveTextContent('UOT-001 in KR_01');
    expect(await queueRow('BUG-13')).toHaveTextContent('TEAM-7');
    // Groups follow the status order of the server: New (BUG-13) before Open (BUG-12).
    expect(screen.getByRole('heading', { name: /^New\s*1$/ })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /^Open\s*1$/ })).toBeInTheDocument();
    expect(screen.getByText('2 defects')).toBeInTheDocument();
    expect(screen.getByText(/ACS Smart control · 2 open/)).toBeInTheDocument();
    expect(Object.fromEntries(listCalls(api)[0]!.query)).toEqual({ page: '1', pageSize: '25' });
    const open = api
      .find('GET', '/projects/3/defects')
      .find((c) => c.query.get('pageSize') === '1')!;
    expect(open.query.get('status')).toBe(
      'new,open,assigned,in_progress,resolved,ready_for_verification,reopened',
    );
  });

  it('shows the first defect in the pane and the picked one after a click on a wide screen', async () => {
    const wide = jest
      .spyOn(window, 'matchMedia')
      .mockReturnValue({ matches: true } as MediaQueryList);
    const { user, sync } = renderPage();
    const pane = await screen.findByRole('complementary', { name: 'Defect details' });
    // The first row of the first group (New) is selected.
    expect(
      await within(pane).findByRole('heading', { name: 'App crashes on pairing' }),
    ).toBeVisible();
    expect(within(pane).getByText('TEAM-7')).toBeInTheDocument();
    await user.click(await queueRow('BUG-12'));
    // The pick is kept in the URL, so a reload or a shared link shows the same defect.
    expect(urlParams().open).toBe('12');
    sync();
    expect(await within(pane).findByRole('heading', { name: 'Fan does not start' })).toBeVisible();
    expect(within(pane).getByText('Nothing happens')).toBeInTheDocument();
    expect(within(pane).getByRole('link', { name: 'Open full page' })).toHaveAttribute(
      'href',
      '/projects/3/defects/12',
    );
    expect(mockRouter.push).not.toHaveBeenCalled();
    wide.mockRestore();
  });

  it('keeps the workflow line of the pane on one line: only the current step is named', async () => {
    const wide = jest
      .spyOn(window, 'matchMedia')
      .mockReturnValue({ matches: true } as MediaQueryList);
    renderPage();
    const pane = await screen.findByRole('complementary', { name: 'Defect details' });
    await within(pane).findByRole('heading', { name: 'App crashes on pairing' });
    const path = within(pane).getByRole('list', { name: 'Workflow' });
    expect(path).toHaveClass('flex-nowrap');
    const current = within(path).getByText('New');
    expect(current).not.toHaveClass('sr-only');
    // The other steps keep their names for screen readers and as a tooltip.
    const later = within(path).getByText('Closed');
    expect(later).toHaveClass('sr-only');
    expect(later.closest('li')).toHaveAttribute('title', 'Closed');
    wide.mockRestore();
  });

  it('opens the defect page when a row is picked on a narrow screen', async () => {
    const { user } = renderPage();
    await user.click(await queueRow('BUG-13'));
    expect(mockRouter.push).toHaveBeenCalledWith('/projects/3/defects/13');
  });

  it('assigns the selected defect from the pane: team first, then a person', async () => {
    const wide = jest
      .spyOn(window, 'matchMedia')
      .mockReturnValue({ matches: true } as MediaQueryList);
    const { user, api } = renderPage('tester', {
      'GET /projects/3/defect-teams': [
        {
          id: 7,
          name: 'App',
          lead: { id: 2, username: 'bob.lead', displayName: 'Bob Lead' },
          members: [{ id: 2, username: 'bob.lead', displayName: 'Bob Lead' }],
          openDefects: 0,
        },
      ],
      'PATCH /projects/3/defects/13': makeDefect({ id: 13, key: 'BUG-13' }),
    });
    const pane = await screen.findByRole('complementary', { name: 'Defect details' });
    await user.click(await within(pane).findByRole('button', { name: 'Assign…' }));
    const dialog = await screen.findByRole('dialog', { name: 'Assign BUG-13' });
    await user.click(within(dialog).getByRole('combobox', { name: 'Fixing team' }));
    await user.click(await screen.findByRole('option', { name: 'App' }));
    await user.click(within(dialog).getByRole('button', { name: 'Assign' }));
    await waitFor(() => expect(api.find('PATCH', '/projects/3/defects/13')).toHaveLength(1));
    expect(api.find('PATCH', '/projects/3/defects/13')[0]!.body).toEqual({
      fixingTeamId: 7,
      assigneeId: 2,
    });
    wide.mockRestore();
  });

  it('hides Assign… from viewers', async () => {
    const wide = jest
      .spyOn(window, 'matchMedia')
      .mockReturnValue({ matches: true } as MediaQueryList);
    renderPage('viewer');
    const pane = await screen.findByRole('complementary', { name: 'Defect details' });
    await within(pane).findByRole('heading', { name: 'App crashes on pairing' });
    expect(within(pane).queryByRole('button', { name: 'Assign…' })).not.toBeInTheDocument();
    wide.mockRestore();
  });

  it('filters by fixing team with the count of each team and "No team"', async () => {
    const { user, sync } = renderPage('tester', {
      'GET /projects/3/defect-teams': [
        { id: 7, name: 'App', lead: null, members: [], openDefects: 0 },
      ],
      'GET /projects/3/defects/facets': {
        status: {},
        severity: {},
        priority: {},
        release: {},
        build: {},
        assignee: {},
        team: { 7: 4, none: 9 },
      },
    });
    await queueRow('BUG-12');
    await addFilter(user, 'Fixing team');
    const team = await screen.findByRole('checkbox', { name: /App/ });
    expect(team.closest('label')).toHaveTextContent('4');
    expect(screen.getByRole('checkbox', { name: /No team/ }).closest('label')).toHaveTextContent(
      '9',
    );
    await user.click(team);
    expect(urlParams().team).toBe('7');
    sync();
    await user.click(await screen.findByRole('checkbox', { name: /No team/ }));
    expect(urlParams().team).toBe('7,none');
  });

  it('sends the teams of the URL with the list request', async () => {
    openUrl('/projects/3/defects?team=none,7');
    const { api } = renderPage();
    await queueRow('BUG-12');
    expect(listCalls(api)[0]!.query.get('fixingTeamId')).toBe('none,7');
    expect(
      await screen.findByRole('button', { name: 'Change filter Fixing team' }),
    ).toBeInTheDocument();
  });

  it('sorts the list from the menu: the choice goes to the URL and the request', async () => {
    const { user, api, sync } = renderPage();
    await queueRow('BUG-12');
    await user.click(screen.getByRole('button', { name: 'Sort: Updated' }));
    await user.click(await screen.findByRole('menuitemradio', { name: 'Severity' }));
    expect(urlParams().sort).toBe('severity');
    sync();
    await waitFor(() => expect(listCalls(api).at(-1)!.query.get('sort')).toBe('severity'));
    // The default sort is not written into the URL.
    await user.click(await screen.findByRole('button', { name: 'Sort: Severity' }));
    await user.click(await screen.findByRole('menuitemradio', { name: 'Updated' }));
    expect(urlParams().sort).toBeUndefined();
  });

  it('says in the row that a defect ready for verification waits for a retest', async () => {
    renderPage('tester', {
      'GET /projects/3/defects': paged([
        makeDefectItem({
          id: 14,
          key: 'BUG-14',
          status: 'ready_for_verification',
          fixedInBuild: { id: 9, name: '1.0.0(2.0.0)' },
        }),
        makeDefectItem({ id: 15, key: 'BUG-15', status: 'resolved', fixedInBuild: null }),
      ]),
    });
    expect(await queueRow('BUG-14')).toHaveTextContent('Fixed in 1.0.0(2.0.0), waiting for retest');
    expect(await queueRow('BUG-15')).toHaveTextContent('Fixed, waiting for a build to retest');
  });

  it('resizes the details pane with the keyboard and remembers the width', async () => {
    const wide = jest
      .spyOn(window, 'matchMedia')
      .mockReturnValue({ matches: true } as MediaQueryList);
    const { user } = renderPage();
    const pane = await screen.findByRole('complementary', { name: 'Defect details' });
    const handle = screen.getByRole('separator', { name: 'Resize the details pane' });
    expect(handle).toHaveAttribute('aria-valuenow', '420');
    handle.focus();
    await user.keyboard('{ArrowLeft}');
    expect(handle).toHaveAttribute('aria-valuenow', '436');
    expect(pane).toHaveStyle({ width: '436px' });
    expect(window.localStorage.getItem('tmt:defectsPaneWidth')).toBe('436');
    await user.keyboard('{End}');
    expect(handle).toHaveAttribute('aria-valuenow', '360');
    wide.mockRestore();
  });

  it('sends the URL filters to the API and pages', async () => {
    openUrl('/projects/3/defects?status=open&severity=major&release=4&assignee=me&q=fan&page=2');
    const { user, api, sync } = renderPage('tester', {
      'GET /projects/3/defects': paged([makeDefectItem()], 120),
    });
    await queueRow('BUG-12');
    expect(Object.fromEntries(listCalls(api)[0]!.query)).toEqual({
      status: 'open',
      severity: 'major',
      releaseId: '4',
      assigneeId: '1',
      q: 'fan',
      page: '2',
      pageSize: '25',
    });
    expect(screen.getByLabelText('Search defects')).toHaveValue('fan');
    await user.click(screen.getByRole('button', { name: 'Next page' }));
    expect(urlParams().page).toBe('3');
    sync();
    // Four filters are in use: two chips and "+2 more".
    expect(
      screen.getByRole('button', { name: '2 more filters: Release, Assignee' }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Clear all' }));
    expect(urlParams()).toEqual({});
    sync();
    expect(screen.getByLabelText('Search defects')).toHaveValue('');
  });

  it('updates the URL from the search box and the filters', async () => {
    const { user, sync } = renderPage();
    await queueRow('BUG-12');
    await user.type(screen.getByLabelText('Search defects'), 'pairing{Enter}');
    expect(urlParams().q).toBe('pairing');
    sync();
    // Quick views come from the server with their counts (new 1 + open 1 = Open 2).
    const quick = await screen.findByRole('group', { name: 'Quick views' });
    expect(within(quick).getByRole('button', { name: 'All 2' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await user.click(within(quick).getByRole('button', { name: 'Open 2' }));
    expect(urlParams().status).toBe('new,open,assigned,reopened');
    sync();
    // Five pills: All, Open, In progress, To verify, Closed.
    expect(
      within(quick)
        .getAllByRole('button')
        .map((b) => b.textContent),
    ).toEqual(['All2', 'Open2', 'In progress0', 'To verify0', 'Closed0', 'Stuck > 3 days1']);
    expect(within(quick).getByRole('button', { name: 'Open 2' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    // The view shows as the pressed pill, not as a Status chip.
    expect(screen.queryByRole('button', { name: 'Change filter Status' })).not.toBeInTheDocument();
    await user.click(within(quick).getByRole('button', { name: 'Closed 0' }));
    expect(urlParams().status).toBe('closed,rejected');
    sync();
    await user.click(within(quick).getByRole('button', { name: 'All 2' }));
    expect(urlParams().status).toBeUndefined();
    sync();
    await addFilter(user, 'Severity');
    await user.click(await screen.findByRole('checkbox', { name: /Critical/ }));
    await user.keyboard('{Escape}');
    expect(urlParams().severity).toBe('critical');
    sync();
    await addFilter(user, 'Priority');
    await user.click(await screen.findByRole('checkbox', { name: /High/ }));
    await user.keyboard('{Escape}');
    expect(urlParams().priority).toBe('high');
    sync();
    await addFilter(user, 'Assignee');
    await user.click(await screen.findByRole('checkbox', { name: /Bob Lead/ }));
    expect(urlParams().assignee).toBe('2');
    sync();
    await user.keyboard('{Escape}');
    await user.click(screen.getByRole('button', { name: 'Clear search' }));
    expect(urlParams().q).toBeUndefined();
  });

  it('puts the team lead in Assignee when a team is picked in the form', async () => {
    const { user, api } = renderPage('tester', {
      'GET /projects/3/integrations': { jira: null },
      'GET /projects/3/defect-teams': [
        {
          id: 7,
          name: 'App',
          lead: { id: 2, username: 'bob.lead', displayName: 'Bob Lead' },
          openDefects: 0,
        },
        { id: 9, name: 'Cloud', lead: null, openDefects: 0 },
      ],
      'POST /projects/3/defects': makeDefect({ id: 31, key: 'BUG-31' }),
    });
    await queueRow('BUG-12');
    await user.click(screen.getByRole('button', { name: 'New defect' }));
    const dialog = await screen.findByRole('dialog', { name: 'New defect' });
    expectSingleLayout(dialog);
    await user.type(within(dialog).getByRole('textbox', { name: 'Title' }), 'Pairing fails');
    await user.click(within(dialog).getByRole('combobox', { name: 'Fixing team' }));
    await user.click(await screen.findByRole('option', { name: 'App' }));
    expect(within(dialog).getByRole('combobox', { name: 'Assignee' })).toHaveTextContent(
      'Bob Lead',
    );
    await user.click(within(dialog).getByRole('button', { name: 'Create defect' }));
    await waitFor(() => expect(api.find('POST', '/projects/3/defects')).toHaveLength(1));
    expect(api.find('POST', '/projects/3/defects')[0]!.body).toMatchObject({
      fixingTeamId: 7,
      assigneeId: 2,
    });
  });

  it('creates a defect and opens it', async () => {
    const { user, api } = renderPage('tester', {
      'GET /projects/3/integrations': { jira: null },
      'POST /projects/3/defects': makeDefect({ id: 30, key: 'BUG-30' }),
    });
    await queueRow('BUG-12');
    await user.click(screen.getByRole('button', { name: 'New defect' }));
    const dialog = await screen.findByRole('dialog', { name: 'New defect' });
    await user.click(within(dialog).getByRole('button', { name: 'Create defect' }));
    expect(await within(dialog).findByText('Required')).toBeInTheDocument();
    await user.type(within(dialog).getByRole('textbox', { name: 'Title' }), 'Timer resets');
    await user.type(within(dialog).getByLabelText('External key'), 'TEAM-9');
    await user.click(within(dialog).getByRole('combobox', { name: 'Severity' }));
    await user.click(await screen.findByRole('option', { name: 'Minor' }));
    await user.click(within(dialog).getByRole('button', { name: 'Create defect' }));
    await waitFor(() => expect(mockRouter.push).toHaveBeenCalledWith('/projects/3/defects/30'));
    expect(api.find('POST', '/projects/3/defects')[0]!.body).toEqual({
      title: 'Timer resets',
      description: null,
      steps: null,
      expected: null,
      actual: null,
      severity: 'minor',
      priority: 'medium',
      assigneeId: null,
      releaseId: null,
      foundIn: null,
      fixedIn: null,
      foundInBuildId: null,
      fixedInBuildId: null,
      fixingTeamId: null,
      environment: null,
      externalKey: 'TEAM-9',
    });
  });

  it('hides creation from viewers and explains empty lists', async () => {
    renderPage('viewer', { 'GET /projects/3/defects': paged([]) });
    expect(await screen.findByText('No defects yet')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'New defect' })).not.toBeInTheDocument();
  });

  it('explains a filtered empty list', async () => {
    openUrl('/projects/3/defects?q=zzz');
    renderPage('tester', { 'GET /projects/3/defects': paged([]) });
    expect(await screen.findByText('No defects match')).toBeInTheDocument();
  });

  it('shows a chip for each filter in use and removes one with its ×', async () => {
    openUrl('/projects/3/defects?severity=major&assignee=2');
    const { user, sync } = renderPage();
    await queueRow('BUG-12');
    expect(screen.getByRole('button', { name: 'Change filter Severity' })).toHaveTextContent(
      'Major',
    );
    expect(await screen.findByRole('button', { name: 'Change filter Assignee' })).toHaveTextContent(
      'Bob Lead',
    );
    await user.click(screen.getByRole('button', { name: 'Remove filter Severity' }));
    expect(urlParams().severity).toBeUndefined();
    expect(urlParams().assignee).toBe('2');
    sync();
    expect(
      screen.queryByRole('button', { name: 'Change filter Severity' }),
    ).not.toBeInTheDocument();
  });

  it('shows a status mix that is no quick view as a chip, with no pill pressed', async () => {
    openUrl('/projects/3/defects?status=new,resolved');
    renderPage();
    await queueRow('BUG-12');
    expect(screen.getByRole('button', { name: 'Change filter Status' })).toHaveTextContent(
      'New, +1',
    );
    const quick = await screen.findByRole('group', { name: 'Quick views' });
    for (const pill of within(quick).getAllByRole('button')) {
      expect(pill).toHaveAttribute('aria-pressed', 'false');
    }
  });

  it('turns on the Stuck view: request, count line, footnote; the status pills keep their counts', async () => {
    const { user, api, sync } = renderPage();
    await queueRow('BUG-12');
    const quick = await screen.findByRole('group', { name: 'Quick views' });
    await user.click(within(quick).getByRole('button', { name: 'Stuck > 3 days 1' }));
    expect(urlParams().stuck).toBe('1');
    expect(urlParams().status).toBeUndefined();
    sync();
    await waitFor(() => expect(listCalls(api).at(-1)!.query.get('stuck')).toBe('true'));
    expect(api.find('GET', '/projects/3/defects/facets').at(-1)!.query.get('stuck')).toBe('true');
    expect(within(quick).getByRole('button', { name: 'Stuck > 3 days 1' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(within(quick).getByRole('button', { name: 'Open 2' })).toBeInTheDocument();
    expect(await screen.findByText('2 defects stuck more than 3 days')).toBeInTheDocument();
    expect(screen.getByText(/keeps only defects open longer than 3 days/)).toBeInTheDocument();
    // Another pill turns the Stuck view off.
    await user.click(within(quick).getByRole('button', { name: 'Open 2' }));
    expect(urlParams().stuck).toBeUndefined();
    expect(urlParams().status).toBe('new,open,assigned,reopened');
  });

  it('shows who holds the defects; a name filters by that person, Unassigned by none', async () => {
    const { user, api, sync } = renderPage();
    await queueRow('BUG-12');
    const strip = await screen.findByRole('group', { name: 'Who holds them' });
    await user.click(within(strip).getByRole('button', { name: /Unassigned 1/ }));
    expect(urlParams().assignee).toBe('none');
    sync();
    await waitFor(() => expect(listCalls(api).at(-1)!.query.get('assigneeId')).toBe('none'));
    expect(within(strip).getByRole('button', { name: /Unassigned 1/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByRole('button', { name: 'Change filter Assignee' })).toHaveTextContent(
      'Unassigned',
    );
    await user.click(within(strip).getByRole('button', { name: /Bob Lead 1/ }));
    expect(urlParams().assignee).toBe('2');
    sync();
    await user.click(within(strip).getByRole('button', { name: /Bob Lead 1/ }));
    expect(urlParams().assignee).toBeUndefined();
  });

  it('shows how long each defect has been open, orange when stuck', async () => {
    const day = 86_400_000;
    renderPage('tester', {
      'GET /projects/3/defects': paged([
        makeDefectItem({
          id: 21,
          key: 'BUG-21',
          createdAt: new Date(Date.now() - 6 * day).toISOString(),
          updatedAt: new Date(Date.now() - day - 60_000).toISOString(),
        }),
        makeDefectItem({
          id: 22,
          key: 'BUG-22',
          createdAt: new Date(Date.now() - 2 * day).toISOString(),
        }),
      ]),
    });
    const old = within(await queueRow('BUG-21'));
    expect(old.getByText('open 6 d')).toHaveAttribute('data-stuck', 'true');
    expect(old.getByText('changed 1 day ago')).toBeInTheDocument();
    expect(within(await queueRow('BUG-22')).getByText('open 2 d')).toHaveAttribute(
      'data-stuck',
      'false',
    );
  });

  it('shows no "open N d" on a closed or rejected defect', async () => {
    const day = 86_400_000;
    const createdAt = new Date(Date.now() - 20 * day).toISOString();
    renderPage('tester', {
      'GET /projects/3/defects': paged([
        makeDefectItem({ id: 31, key: 'BUG-31', status: 'closed', createdAt }),
        makeDefectItem({ id: 32, key: 'BUG-32', status: 'rejected', createdAt }),
        makeDefectItem({ id: 33, key: 'BUG-33', status: 'open', createdAt }),
      ]),
    });
    expect(within(await queueRow('BUG-33')).getByText('open 20 d')).toBeInTheDocument();
    for (const key of ['BUG-31', 'BUG-32']) {
      const row = within(await queueRow(key));
      expect(row.queryByText(/^open \d+ d$/)).not.toBeInTheDocument();
      expect(row.getByText(/^changed /)).toBeInTheDocument();
    }
  });

  it('starts the Stuck view oldest first and grouped by assignee, both still changeable', async () => {
    openUrl('/projects/3/defects?stuck=1');
    const { user, api, sync } = renderPage();
    await queueRow('BUG-12');
    expect(listCalls(api).at(-1)!.query.get('sort')).toBe('oldest');
    expect(groupHeadings().map((h) => h.textContent)).toEqual(['Bob Lead1', 'Unassigned1']);
    expect(screen.getByRole('button', { name: /Sort: Oldest/ })).toBeInTheDocument();
    // Picking another sort is kept in the URL (the default is not).
    await user.click(screen.getByRole('button', { name: /Sort: Oldest/ }));
    await user.click(await screen.findByRole('menuitemradio', { name: 'Updated' }));
    expect(urlParams().sort).toBe('updated');
    sync();
    await waitFor(() => expect(listCalls(api).at(-1)!.query.get('sort')).toBe('updated'));
    // Grouping inside Stuck is remembered apart from the other views.
    await user.click(screen.getByRole('radio', { name: 'Status' }));
    expect(window.localStorage.getItem('tmt:defectsStuckGroupBy')).toBe('status');
    expect(window.localStorage.getItem('tmt:defectsGroupBy')).toBeNull();
  });

  it('groups by assignee with unassigned last', async () => {
    const { user } = renderPage();
    await queueRow('BUG-12');
    await user.click(screen.getByRole('radio', { name: 'Assignee' }));
    expect(groupHeadings().map((h) => h.textContent)).toEqual(['Bob Lead1', 'Unassigned1']);
    expect(window.localStorage.getItem('tmt:defectsGroupBy')).toBe('assignee');
    // Grouped by person, the second line names the status.
    expect(await queueRow('BUG-13')).toHaveTextContent('BUG-13 · Critical · New');
  });

  it('groups by status or not, and remembers the choice', async () => {
    const { user, unmount } = renderPage();
    await queueRow('BUG-12');
    expect(groupHeadings()).toHaveLength(2);
    await user.click(screen.getByRole('radio', { name: 'None' }));
    expect(groupHeadings()).toHaveLength(0);
    expect(window.localStorage.getItem('tmt:defectsGroupBy')).toBe('none');
    unmount();
    renderPage();
    await queueRow('BUG-12');
    await waitFor(() => expect(groupHeadings()).toHaveLength(0));
  });
});
