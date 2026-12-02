import { beforeEach, describe, expect, it } from '@jest/globals';
import { screen, within } from '@testing-library/react';
import { mockRouter } from '@/test/mocks/next-navigation';
import { makeProject, renderWithProviders } from '@/test/render';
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
    expect(row).toHaveTextContent('Unit operation test · Korea model');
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
    await user.click(screen.getByRole('button', { name: 'View options' }));
    // The Test ID column always stays.
    expect(await screen.findByRole('menuitemcheckbox', { name: /Test ID/ })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    await user.click(screen.getByRole('menuitemcheckbox', { name: 'Pass rate' }));
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('columnheader', { name: 'Pass rate' })).not.toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Judgement' })).toBeInTheDocument();
    unmount();

    renderPage();
    await screen.findByRole('row', { name: /KR_01/ });
    expect(screen.queryByRole('columnheader', { name: 'Pass rate' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'View options' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Reset to default' }));
    await user.keyboard('{Escape}');
    expect(screen.getByRole('columnheader', { name: 'Pass rate' })).toBeInTheDocument();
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
  const suiteRun = (id: number, code: string, suiteId: number) =>
    makeRun({ id, code, suite: { ...firstRun.suite, id: suiteId } });
  const groupsBody = {
    total: 3,
    topics: [
      {
        topic: 'System integration',
        count: 2,
        counts: counts({ ok: 3, ng: 1 }),
        suites: [{ suiteId: 11, name: 'Pairing', count: 2, counts: counts({ ok: 3, ng: 1 }) }],
      },
      {
        topic: 'Notifications',
        count: 1,
        counts: counts({ untested: 2 }),
        suites: [{ suiteId: 12, name: 'Alerts', count: 1, counts: counts({ untested: 2 }) }],
      },
    ],
  };
  const suiteRuns = (call: { query: URLSearchParams }) =>
    call.query.get('suiteId') === '11'
      ? paged([suiteRun(21, 'PA_01', 11), suiteRun(22, 'PA_02', 11)])
      : paged([suiteRun(23, 'AL_01', 12)]);

  const renderGrouped = () =>
    renderPage('lead', {
      'GET /projects/3/runs': suiteRuns,
      'GET /projects/3/runs/groups': groupsBody,
    });

  beforeEach(() => {
    openUrl('/projects/3/runs');
    window.localStorage.clear();
  });

  it('is grouped by default: topics and sub topics with counts, runs load when a sub topic opens', async () => {
    const { user, api } = renderGrouped();
    const topic = await screen.findByRole('row', { name: /System integration/ });
    expect(topic).toHaveTextContent('2');
    expect(screen.getByText('3 test runs in 2 topics')).toBeInTheDocument();
    // Topics start open (sub topics show), sub topics start closed (no run request yet).
    expect(screen.getByRole('row', { name: /Pairing/ })).toBeInTheDocument();
    expect(api.find('GET', '/projects/3/runs')).toHaveLength(0);
    expect(screen.queryByRole('row', { name: /PA_01/ })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Expand Pairing' }));
    expect(await screen.findByRole('row', { name: /PA_01/ })).toBeInTheDocument();
    expect(screen.getByRole('row', { name: /PA_02/ })).toBeInTheDocument();
    const call = api.find('GET', '/projects/3/runs')[0]!;
    expect(call.query.get('suiteId')).toBe('11');
  });

  it('folds a topic and opens or closes everything', async () => {
    const { user } = renderGrouped();
    await screen.findByRole('row', { name: /System integration/ });
    await user.click(screen.getByRole('button', { name: 'Collapse System integration' }));
    expect(screen.queryByRole('row', { name: /Pairing/ })).not.toBeInTheDocument();
    expect(screen.getByRole('row', { name: /Notifications/ })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Expand all' }));
    expect(await screen.findByRole('row', { name: /PA_01/ })).toBeInTheDocument();
    expect(await screen.findByRole('row', { name: /AL_01/ })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Collapse all' }));
    expect(screen.queryByRole('row', { name: /Pairing/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('row', { name: /PA_01/ })).not.toBeInTheDocument();
  });

  it('sends the list filters to the groups and to each sub topic', async () => {
    openUrl('/projects/3/runs?status=draft&tester=2');
    const { user, api } = renderGrouped();
    await screen.findByRole('row', { name: /System integration/ });
    const groupsCall = api.find('GET', '/projects/3/runs/groups')[0]!;
    expect(Object.fromEntries(groupsCall.query)).toEqual({ planStatus: 'draft', testerId: '2' });
    await user.click(screen.getByRole('button', { name: 'Expand Pairing' }));
    await screen.findByRole('row', { name: /PA_01/ });
    const runsCall = api.find('GET', '/projects/3/runs')[0]!;
    expect(Object.fromEntries(runsCall.query)).toEqual({
      planStatus: 'draft',
      testerId: '2',
      suiteId: '11',
      page: '1',
    });
  });

  it('shows more runs of a sub topic page by page', async () => {
    const page = (n: number) => ({
      items: [suiteRun(30 + n, `PG_0${n}`, 11)],
      total: 2,
      page: n,
      pageSize: 1,
    });
    const { user } = renderPage('lead', {
      'GET /projects/3/runs': (c: { query: URLSearchParams }) => page(Number(c.query.get('page'))),
      'GET /projects/3/runs/groups': groupsBody,
    });
    await user.click(await screen.findByRole('button', { name: 'Expand Pairing' }));
    expect(await screen.findByRole('row', { name: /PG_01/ })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Show more runs' }));
    expect(await screen.findByRole('row', { name: /PG_02/ })).toBeInTheDocument();
    expect(screen.getByRole('row', { name: /PG_01/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Show more runs' })).not.toBeInTheDocument();
  });

  it('switches to the flat list with "No grouping" and remembers it', async () => {
    const { user, api } = renderPage('lead', {
      'GET /projects/3/runs': paged([firstRun, secondRun]),
      'GET /projects/3/runs/groups': groupsBody,
    });
    await screen.findByRole('row', { name: /System integration/ });
    await user.click(screen.getByRole('button', { name: 'View options' }));
    await user.click(screen.getByRole('menuitemradio', { name: 'No grouping' }));
    await user.keyboard('{Escape}');
    expect(await screen.findByRole('row', { name: /KR_01/ })).toBeInTheDocument();
    expect(screen.getByText('2 test runs')).toBeInTheDocument();
    expect(api.find('GET', '/projects/3/runs')).toHaveLength(1);
    expect(window.localStorage.getItem('tmt:runsGroupBy')).toBe('none');
  });

  it('says so when no run matches', async () => {
    renderPage('lead', {
      'GET /projects/3/runs/groups': { total: 0, topics: [] },
    });
    expect(await screen.findByText('No test runs yet')).toBeInTheDocument();
  });
});
