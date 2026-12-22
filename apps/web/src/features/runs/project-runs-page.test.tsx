import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { screen, waitFor, within } from '@testing-library/react';
import { mockRouter } from '@/test/mocks/next-navigation';
import { makeProject, renderWithProviders } from '@/test/render';
import { mockTableLayout } from '@/test/table-layout';
import { followUrl, member, mockApi, openUrl, paged, urlParams } from '../cases/test-utils';
import { makePlan } from '../plans/test-fixtures';
import { counts, makeRun } from './test-fixtures';
import { ProjectRunsPage } from './project-runs-page';

const firstRun = makeRun({ id: 7, code: 'KR_01', planId: 2, planDocNo: '26TR-TEAM-11-001' });
const secondRun = makeRun({
  id: 9,
  code: 'EU_02',
  scenario: null,
  planId: 4,
  planDocNo: '26TR-TEAM-11-002',
  planTitle: 'Network regression',
  planStatus: 'completed',
  counts: counts({ ok: 4 }),
  judgement: 'pass',
});

function handlers(overrides: Record<string, unknown> = {}) {
  return {
    'GET /projects/3/runs': paged([firstRun, secondRun]),
    'GET /projects/3/runs/facets': {
      plan: { 2: 1, 4: 1 },
      topic: {},
      suite: {},
      planStatus: { in_progress: 1, completed: 1 },
      tester: { 1: 2 },
      build: {},
    },
    'GET /projects/3/members': [member(1, 'Alice Tester', 'tester'), member(2, 'Bob Lead', 'lead')],
    'GET /projects/3/builds': [],
    'GET /projects/3/releases': [],
    'GET /projects/3/plans': [
      makePlan({ id: 2, docNo: '26TR-TEAM-11-001', title: 'FW 2.4 regression' }),
      makePlan({
        id: 4,
        docNo: '26TR-TEAM-11-002',
        title: 'Network regression',
        status: 'completed',
      }),
    ],
    ...overrides,
  };
}

function renderPage(role: 'lead' | 'tester' | 'viewer' = 'lead', overrides = {}) {
  const api = mockApi(handlers(overrides));
  const utils = renderWithProviders(<ProjectRunsPage />, {
    project: makeProject({ myRole: role }),
  });
  const sync = () => {
    followUrl();
    utils.rerender(<ProjectRunsPage />);
  };
  return { ...utils, api, sync };
}

type User = ReturnType<typeof renderPage>['user'];
/** "+ Filter" → pick what to filter by. */
const addFilter = async (user: User, name: string) => {
  await user.click(screen.getByRole('button', { name: 'Filter' }));
  await user.click(screen.getByRole('menuitem', { name: new RegExp(`^${name}`) }));
};

const listCalls = (api: ReturnType<typeof mockApi>) => api.find('GET', '/projects/3/runs');

describe('ProjectRunsPage', () => {
  beforeEach(() => {
    openUrl('/projects/3/runs');
    window.localStorage.clear();
    // The flat list is the one these tests read; grouping has its own describe below.
    window.localStorage.setItem('tmt:runsGroupBy', 'none');
  });

  it('lists the runs of every plan with the owning plan, results and links', async () => {
    const { user, api } = renderPage();
    const row = await screen.findByRole('row', { name: /KR_01/ });
    expect(row).toHaveTextContent('Unit operation test');
    expect(row).toHaveTextContent('Korea model');
    expect(row).toHaveTextContent('26TR-TEAM-11-001');
    expect(row).toHaveTextContent('FW 2.4 regression');
    expect(row).toHaveTextContent('Alice Tester');
    expect(within(row).getByRole('link', { name: 'KR_01' })).toHaveAttribute(
      'href',
      '/projects/3/runs/7',
    );
    expect(within(row).getByRole('link', { name: '26TR-TEAM-11-001' })).toHaveAttribute(
      'href',
      '/projects/3/plans/2',
    );
    const other = screen.getByRole('row', { name: /EU_02/ });
    expect(other).toHaveTextContent('26TR-TEAM-11-002');
    expect(other).toHaveTextContent('100.0%');
    expect(screen.getByText('2 test runs')).toBeInTheDocument();
    expect(Object.fromEntries(listCalls(api)[0]!.query)).toEqual({ page: '1', pageSize: '25' });
    // The plan link goes to the plan only: the row click that opens the run must not fire.
    await user.click(within(other).getByRole('link', { name: '26TR-TEAM-11-002' }));
    expect(mockRouter.push).not.toHaveBeenCalled();
  });

  it('shows the tester as an avatar with the name', async () => {
    renderPage();
    const row = await screen.findByRole('row', { name: /KR_01/ });
    expect(within(row).getByRole('img', { name: 'Alice Tester' })).toBeInTheDocument();
  });

  it('switches to compact rows from the View menu and remembers it', async () => {
    const { user } = renderPage();
    const row = await screen.findByRole('row', { name: /KR_01/ });
    expect(row).toHaveTextContent('FW 2.4 regression');
    await user.click(screen.getByRole('button', { name: 'View' }));
    await user.click(await screen.findByRole('menuitemradio', { name: 'Compact' }));
    await user.keyboard('{Escape}');
    expect(screen.getByRole('row', { name: /KR_01/ })).not.toHaveTextContent('FW 2.4 regression');
    expect(screen.getByRole('row', { name: /KR_01/ })).not.toHaveTextContent('Korea model');
    expect(window.localStorage.getItem('tmt:runsDensity')).toBe('compact');
  });

  describe('Export CSV', () => {
    const url = URL as unknown as Record<string, unknown>;
    const saved = { create: url.createObjectURL };
    afterEach(() => {
      url.createObjectURL = saved.create;
      jest.restoreAllMocks();
    });

    it('reads every page of the filtered list and saves one CSV file', async () => {
      jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
      let blob: Blob | null = null;
      url.createObjectURL = jest.fn((b: Blob) => {
        blob = b;
        return 'blob:runs';
      });
      url.revokeObjectURL = jest.fn();
      const { user, api } = renderPage();
      await screen.findByRole('row', { name: /KR_01/ });
      await user.click(screen.getByRole('button', { name: 'Export CSV' }));
      await waitFor(() => expect(blob).not.toBeNull());
      const exportCall = listCalls(api).at(-1)!;
      expect(exportCall.query.get('pageSize')).toBe('500');
      expect(exportCall.query.get('page')).toBe('1');
      const text = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.readAsText(blob as unknown as Blob);
      });
      expect(text).toContain('KR_01');
      expect(text).toContain('EU_02');
    });
  });

  it('opens the run when its row is clicked', async () => {
    const { user } = renderPage();
    const row = await screen.findByRole('row', { name: /KR_01/ });
    await user.click(within(row).getByText('Alice Tester'));
    expect(mockRouter.push).toHaveBeenCalledWith('/projects/3/runs/7');
  });

  it('sends the URL filters to the API', async () => {
    openUrl(
      '/projects/3/runs?q=fan&status=in_progress,completed&tester=2&build=8&from=2026-11-01&to=2026-11-30&page=2',
    );
    const { api } = renderPage('lead', { 'GET /projects/3/runs': paged([firstRun], 60) });
    await screen.findByRole('row', { name: /KR_01/ });
    expect(Object.fromEntries(listCalls(api)[0]!.query)).toEqual({
      q: 'fan',
      planStatus: 'in_progress,completed',
      testerId: '2',
      buildId: '8',
      from: '2026-11-01',
      to: '2026-11-30',
      page: '2',
      pageSize: '25',
    });
    expect(screen.getByLabelText('Search test runs')).toHaveValue('fan');
  });

  it('writes the search and the tester filter to the URL and clears them', async () => {
    const { user, sync } = renderPage();
    await screen.findByRole('row', { name: /KR_01/ });
    await user.type(screen.getByLabelText('Search test runs'), 'korea{Enter}');
    expect(urlParams().q).toBe('korea');
    sync();
    await addFilter(user, 'Tester');
    // Each value shows how many runs it matches.
    expect(
      screen.getByRole('checkbox', { name: /Alice Tester/ }).closest('label'),
    ).toHaveTextContent('2');
    await user.click(screen.getByRole('checkbox', { name: /Bob Lead/ }));
    expect(urlParams().tester).toBe('2');
    sync();
    await user.keyboard('{Escape}');
    await user.click(screen.getByRole('button', { name: 'Clear all' }));
    expect(urlParams()).toEqual({});
  });

  it('filters by several plans: the chip opens its menu', async () => {
    openUrl('/projects/3/runs?plan=2');
    const { user, api, sync } = renderPage();
    await screen.findByRole('row', { name: /KR_01/ });
    expect(listCalls(api)[0]!.query.get('planId')).toBe('2');
    const chip = screen.getByRole('button', { name: 'Change filter Plan' });
    expect(chip).toHaveTextContent('Plan: 26TR-TEAM-11-001');
    await user.click(chip);
    await user.click(
      await screen.findByRole('checkbox', { name: /26TR-TEAM-11-002 · Network regression/ }),
    );
    expect(urlParams().plan).toBe('2,4');
    sync();
    expect(listCalls(api).at(-1)!.query.get('planId')).toBe('2,4');
    expect(screen.getByRole('button', { name: 'Change filter Plan' })).toHaveTextContent(
      '26TR-TEAM-11-001, +1',
    );
  });

  it('filters by topic and sub-topic from the suites of the project', async () => {
    const { user, api, sync } = renderPage('lead', {
      'GET /projects/3/suites': [
        { id: 1, name: 'Unit operation test', topic: 'System test' },
        { id: 2, name: 'Energy demand long run test', topic: 'System test' },
        { id: 3, name: 'App GUI test', topic: null },
      ],
    });
    await screen.findByRole('row', { name: /KR_01/ });
    await addFilter(user, 'Topic');
    await user.click(await screen.findByRole('checkbox', { name: /System test/ }));
    expect(urlParams().topic).toBe('System test');
    sync();
    await user.keyboard('{Escape}');
    // Only the sub-topics of the chosen topic are offered.
    await addFilter(user, 'Sub topic');
    expect(screen.queryByRole('checkbox', { name: /App GUI test/ })).not.toBeInTheDocument();
    await user.click(await screen.findByRole('checkbox', { name: /Unit operation test/ }));
    expect(urlParams()).toMatchObject({ topic: 'System test', suite: '1' });
    sync();
    const call = listCalls(api).at(-1)!;
    expect(call.query.get('topic')).toBe('System test');
    expect(call.query.get('suiteId')).toBe('1');
  });

  it('shows two chips on the line, folds the rest into "+N more" and removes one with ×', async () => {
    openUrl('/projects/3/runs?plan=2&status=in_progress&tester=2&from=2026-11-01&q=fan');
    const { user, sync } = renderPage();
    await screen.findByRole('row', { name: /KR_01/ });
    expect(screen.getByRole('button', { name: 'Change filter Plan' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Change filter Status' })).toHaveTextContent(
      'Status: In progress',
    );
    // The search box is not a filter: 4 filters in use, 2 chips and "+2 more".
    expect(
      screen.getByRole('button', { name: '2 more filters: Tester, Date range' }),
    ).toHaveTextContent('+2 more');
    expect(screen.queryByRole('button', { name: 'Change filter Tester' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Remove filter Plan' }));
    expect(urlParams().plan).toBeUndefined();
    expect(urlParams().tester).toBe('2');
    sync();
    // The folded filter takes the place of the removed one.
    expect(screen.getByRole('button', { name: 'Change filter Tester' })).toHaveTextContent(
      'Bob Lead',
    );
  });

  it('shows no chips and no Clear all without filters', async () => {
    renderPage();
    await screen.findByRole('row', { name: /KR_01/ });
    expect(screen.queryByRole('button', { name: /^Change filter/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Clear all' })).not.toBeInTheDocument();
  });

  it('pages with the footer and changes the rows per page', async () => {
    const { user, sync, api } = renderPage('lead', {
      'GET /projects/3/runs': { ...paged([firstRun], 60), pageSize: 25 },
    });
    await screen.findByRole('row', { name: /KR_01/ });
    expect(screen.getByText('1–25 of 60 test runs')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Next page' }));
    expect(urlParams().page).toBe('2');
    await user.click(screen.getByRole('combobox', { name: 'Rows per page' }));
    await user.click(await screen.findByRole('option', { name: '50' }));
    expect(urlParams()).toEqual({ size: '50' });
    sync();
    expect(listCalls(api).at(-1)!.query.get('pageSize')).toBe('50');
  });

  it('hides and restores table columns from View options and remembers them', async () => {
    const { user, unmount } = renderPage();
    await screen.findByRole('row', { name: /KR_01/ });
    expect(screen.getByRole('columnheader', { name: 'Pass rate' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'View' }));
    // The Test ID column always stays.
    expect(
      await screen.findByRole('menuitemcheckbox', { name: /Test ID.*Always shown/ }),
    ).toHaveAttribute('aria-disabled', 'true');
    await user.click(screen.getAllByRole('menuitemcheckbox', { name: 'Pass rate' })[0]!);
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('columnheader', { name: 'Pass rate' })).not.toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Judgement' })).toBeInTheDocument();
    unmount();

    renderPage();
    await screen.findByRole('row', { name: /KR_01/ });
    expect(screen.queryByRole('columnheader', { name: 'Pass rate' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'View' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Reset to default' }));
    await user.keyboard('{Escape}');
    expect(screen.getByRole('columnheader', { name: 'Pass rate' })).toBeInTheDocument();
  });

  describe('pinned columns', () => {
    afterEach(() => {
      jest.restoreAllMocks();
    });
    const head = (name: string) => screen.getByRole('columnheader', { name });
    const pin = (name: string) =>
      within(screen.getByRole('group', { name: 'Pinned columns' })).getByRole('menuitemcheckbox', {
        name,
      });

    it('holds Test ID and Actions by default; the View menu changes, remembers and resets it', async () => {
      mockTableLayout(600, 100);
      const { user, unmount } = renderPage();
      const row = await screen.findByRole('row', { name: /KR_01/ });
      expect(head('Test ID')).toHaveStyle({ left: '0px' });
      expect(head('Actions')).toHaveStyle({ right: '0px' });
      expect(within(row).getAllByRole('cell')[0]).toHaveAttribute('data-pin', 'left');
      expect(within(row).getAllByRole('cell').at(-1)).toHaveAttribute('data-pin', 'right');
      expect(row).toHaveClass('bg-card');

      await user.click(screen.getByRole('button', { name: 'View' }));
      await user.click(pin('Results'));
      await user.click(pin('Actions'));
      await user.keyboard('{Escape}');
      expect(head('Results')).toHaveStyle({ left: '100px' });
      expect(head('Actions')).not.toHaveAttribute('data-pin');
      expect(JSON.parse(window.localStorage.getItem('tmt:runsPinnedColumns')!)).toEqual([
        'test',
        'results',
      ]);
      unmount();

      renderPage();
      await screen.findByRole('row', { name: /KR_01/ });
      expect(head('Results')).toHaveAttribute('data-pin', 'left');
      await user.click(screen.getByRole('button', { name: 'View' }));
      await user.click(await screen.findByRole('menuitem', { name: 'Reset to default' }));
      expect(head('Results')).not.toHaveAttribute('data-pin');
      expect(head('Actions')).toHaveAttribute('data-pin', 'right');
    });
  });

  it('turns "Assigned to me" into the signed-in user id', async () => {
    openUrl('/projects/3/runs?tester=me');
    const { api } = renderPage();
    await screen.findByRole('row', { name: /KR_01/ });
    expect(listCalls(api)[0]!.query.get('testerId')).toBe('1');
  });

  it('explains the empty list and offers a new run to a lead', async () => {
    renderPage('lead', { 'GET /projects/3/runs': paged([]) });
    expect(await screen.findByText('No test runs yet')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'New test run' }).length).toBeGreaterThan(0);
  });

  it('says nothing matches when a filter hides every run', async () => {
    openUrl('/projects/3/runs?q=zzz');
    renderPage('lead', { 'GET /projects/3/runs': paged([]) });
    expect(await screen.findByText('No test runs match')).toBeInTheDocument();
  });

  it('names the search in use, offers Clear filters and hides the group controls when nothing matches', async () => {
    openUrl('/projects/3/runs?q=zzz');
    window.localStorage.setItem('tmt:runsGroupBy', 'topic');
    const { user, sync } = renderPage('lead', {
      'GET /projects/3/runs': paged([]),
      'GET /projects/3/runs/groups': { topics: [] },
    });
    expect(await screen.findByText('No test runs match')).toBeInTheDocument();
    expect(screen.getByText(/Filtering by Search: “zzz”/)).toBeInTheDocument();
    expect(screen.getByText('0 test runs')).toBeInTheDocument();
    expect(screen.queryByText(/sub topics?/)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Expand all' })).not.toBeInTheDocument();
    expect(screen.queryByText('Group by')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Clear filters' }));
    sync();
    expect(urlParams().q).toBeUndefined();
    expect(screen.getByLabelText('Search test runs')).toHaveValue('');
  });

  it('hides "New test run" from a viewer', async () => {
    renderPage('viewer');
    await screen.findByRole('row', { name: /KR_01/ });
    expect(screen.queryByRole('button', { name: 'New test run' })).not.toBeInTheDocument();
  });

  it('asks for the plan first and offers only plans that are not completed', async () => {
    const { user } = renderPage();
    await screen.findByRole('row', { name: /KR_01/ });
    await user.click(screen.getByRole('button', { name: 'New test run' }));
    await user.click(await screen.findByRole('combobox', { name: 'Test plan' }));
    expect(
      await screen.findByRole('option', { name: '26TR-TEAM-11-001 · FW 2.4 regression' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('option', { name: '26TR-TEAM-11-002 · Network regression' }),
    ).not.toBeInTheDocument();
  });
});

describe('ProjectRunsPage grouped by Topic → Sub topic', () => {
  const suiteRun = (id: number, code: string, suiteId: number, topic: string | null) =>
    makeRun({
      id,
      code,
      suite: { ...firstRun.suite, id: suiteId, name: suiteId === 11 ? 'Pairing' : 'Alerts', topic },
    });
  // Group order: Notifications (Alerts), then System integration (Pairing).
  const groupsBody = {
    total: 3,
    topics: [
      {
        topic: 'Notifications',
        count: 1,
        counts: counts({ untested: 2 }),
        suites: [{ suiteId: 12, name: 'Alerts', count: 1, counts: counts({ untested: 2 }) }],
      },
      {
        topic: 'System integration',
        count: 2,
        counts: counts({ ok: 3, ng: 1 }),
        suites: [{ suiteId: 11, name: 'Pairing', count: 2, counts: counts({ ok: 3, ng: 1 }) }],
      },
    ],
  };
  const allRuns = [
    suiteRun(23, 'AL_01', 12, 'Notifications'),
    suiteRun(21, 'PA_01', 11, 'System integration'),
    suiteRun(22, 'PA_02', 11, 'System integration'),
  ];
  const page = (call: { query: URLSearchParams }) => {
    const size = Number(call.query.get('pageSize'));
    const n = Number(call.query.get('page') ?? 1);
    return {
      items: allRuns.slice((n - 1) * size, n * size),
      total: allRuns.length,
      page: n,
      pageSize: size,
    };
  };

  const renderGrouped = () =>
    renderPage('lead', {
      'GET /projects/3/runs': page,
      'GET /projects/3/runs/groups': groupsBody,
    });

  beforeEach(() => {
    openUrl('/projects/3/runs');
    window.localStorage.clear();
  });

  it('is grouped by default: one paged list in group order under topic and sub topic headers', async () => {
    const { api } = renderGrouped();
    expect(await screen.findByRole('row', { name: /Notifications/ })).toHaveTextContent('1');
    expect(screen.getByRole('row', { name: /System integration/ })).toHaveTextContent('2');
    expect(screen.getByText('3 test runs in 2 sub topics')).toBeInTheDocument();
    expect(screen.getByRole('row', { name: /Pairing/ })).toBeInTheDocument();
    for (const code of ['AL_01', 'PA_01', 'PA_02']) {
      expect(screen.getByRole('row', { name: new RegExp(code) })).toBeInTheDocument();
    }
    // Under a header the run does not repeat "Topic › Sub topic".
    expect(screen.queryByText('System integration › Pairing')).not.toBeInTheDocument();
    const call = api.find('GET', '/projects/3/runs')[0]!;
    expect(call.query.get('group')).toBe('topic');
    expect(screen.getByText('1–3 of 3 test runs')).toBeInTheDocument();
  });

  it('repeats the group header on the next page with (cont.)', async () => {
    openUrl('/projects/3/runs?page=2');
    // The server cuts the list in group order after 2 rows: page 2 holds only PA_02.
    renderPage('lead', {
      'GET /projects/3/runs': { items: [allRuns[2]!], total: 3, page: 2, pageSize: 2 },
      'GET /projects/3/runs/groups': groupsBody,
    });
    expect(await screen.findByRole('row', { name: /PA_02/ })).toBeInTheDocument();
    expect(screen.queryByRole('row', { name: /PA_01/ })).not.toBeInTheDocument();
    expect(screen.getByRole('row', { name: /System integration/ })).toHaveTextContent('(cont.)');
    expect(screen.getByRole('row', { name: /Pairing/ })).toHaveTextContent('(cont.)');
    // The count is the whole group, not the part on this page.
    expect(screen.getByRole('row', { name: /Pairing/ })).toHaveTextContent('2');
  });

  it('does not mark a group that begins on the page', async () => {
    renderGrouped();
    expect(await screen.findByRole('row', { name: /System integration/ })).not.toHaveTextContent(
      '(cont.)',
    );
  });

  it('keeps a group name to the pinned part of its row while the table scrolls', async () => {
    const cellsOf = (name: RegExp) =>
      within(screen.getByRole('row', { name })).getAllByRole<HTMLTableCellElement>('cell');
    try {
      mockTableLayout(600, 100);
      renderGrouped();
      await screen.findByRole('row', { name: /Pairing/ });
      const cells = cellsOf(/Pairing/);
      // Test ID alone holds the name; Plan and Tester scroll by as one empty cell.
      expect(cells.map((c) => c.colSpan)).toEqual([1, 2, 1, 1, 1, 1]);
      expect(cells[0]).toHaveTextContent('Pairing');
      expect(cells[0]).toHaveAttribute('data-pin', 'left');
      expect(cells[1]).not.toHaveAttribute('data-pin');
      expect(cells.at(-1)).toHaveAttribute('data-pin', 'right');
    } finally {
      jest.restoreAllMocks();
    }
  });

  it('spans a group name over the columns before the results while the table fits', async () => {
    renderGrouped();
    const row = await screen.findByRole('row', { name: /Pairing/ });
    expect(within(row).getAllByRole<HTMLTableCellElement>('cell')[0]!.colSpan).toBe(3);
  });

  it('folds a topic or a sub topic and opens or closes everything', async () => {
    const { user } = renderGrouped();
    await screen.findByRole('row', { name: /System integration/ });
    await user.click(screen.getByRole('button', { name: 'Collapse Pairing' }));
    expect(screen.queryByRole('row', { name: /PA_01/ })).not.toBeInTheDocument();
    expect(screen.getByRole('row', { name: /AL_01/ })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Collapse System integration' }));
    expect(screen.queryByRole('row', { name: /Pairing/ })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Expand all' }));
    expect(await screen.findByRole('row', { name: /PA_01/ })).toBeInTheDocument();
    expect(screen.getByRole('row', { name: /AL_01/ })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Collapse all' }));
    expect(screen.queryByRole('row', { name: /Pairing/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('row', { name: /PA_01/ })).not.toBeInTheDocument();
    expect(screen.getByRole('row', { name: /Notifications/ })).toBeInTheDocument();
  });

  it('sends the list filters to the groups and to the list', async () => {
    openUrl('/projects/3/runs?status=draft&tester=2');
    const { api } = renderGrouped();
    await screen.findByRole('row', { name: /System integration/ });
    const groupsCall = api.find('GET', '/projects/3/runs/groups')[0]!;
    expect(Object.fromEntries(groupsCall.query)).toEqual({ planStatus: 'draft', testerId: '2' });
    const runsCall = api.find('GET', '/projects/3/runs')[0]!;
    expect(Object.fromEntries(runsCall.query)).toEqual({
      planStatus: 'draft',
      testerId: '2',
      page: '1',
      pageSize: '25',
      group: 'topic',
    });
  });

  it('switches to the flat list with the Group by control and remembers it', async () => {
    const { user, api } = renderPage('lead', {
      'GET /projects/3/runs': (call: { query: URLSearchParams }) =>
        call.query.get('group') ? page(call) : paged([firstRun, secondRun]),
      'GET /projects/3/runs/groups': groupsBody,
    });
    await screen.findByRole('row', { name: /System integration/ });
    expect(screen.getByRole('radio', { name: 'Topic › Sub topic' })).toBeChecked();
    await user.click(screen.getByRole('radio', { name: 'None' }));
    expect(await screen.findByText('2 test runs')).toBeInTheDocument();
    expect(screen.getByRole('row', { name: /KR_01/ })).toBeInTheDocument();
    // The flat list names the path under the code, once for a suite without a topic of its own.
    const last = api.find('GET', '/projects/3/runs').at(-1)!;
    expect(last.query.get('group')).toBeNull();
    expect(window.localStorage.getItem('tmt:runsGroupBy')).toBe('none');
  });

  it('opens the run, the plan or copies the link from the row menu', async () => {
    const { user } = renderGrouped();
    await user.click(await screen.findByRole('button', { name: 'Actions for PA_01' }));
    expect(await screen.findByRole('menuitem', { name: 'Open run' })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: 'Open plan' })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: 'Copy link' })).toBeInTheDocument();
  });

  it('says so when no run matches', async () => {
    renderPage('lead', {
      'GET /projects/3/runs': paged([]),
      'GET /projects/3/runs/groups': { total: 0, topics: [] },
    });
    expect(await screen.findByText('No test runs yet')).toBeInTheDocument();
  });
});
