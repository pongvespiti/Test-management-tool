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

const listCalls = (api: ReturnType<typeof mockApi>) => api.find('GET', '/projects/3/runs');

describe('ProjectRunsPage', () => {
  beforeEach(() => openUrl('/projects/3/runs'));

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
    expect(Object.fromEntries(listCalls(api)[0]!.query)).toEqual({ page: '1' });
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
    });
    expect(screen.getByLabelText('Search test runs')).toHaveValue('fan');
  });

  it('writes the search and the tester filter to the URL and clears them', async () => {
    const { user, sync } = renderPage();
    await screen.findByRole('row', { name: /KR_01/ });
    await user.type(screen.getByLabelText('Search test runs'), 'korea{Enter}');
    expect(urlParams().q).toBe('korea');
    sync();
    await user.click(screen.getByRole('combobox', { name: 'Filter by tester' }));
    await user.click(await screen.findByRole('option', { name: 'Bob Lead' }));
    expect(urlParams().tester).toBe('2');
    sync();
    await user.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(urlParams()).toEqual({});
  });

  it('filters by one plan from the URL and lets the user pick another', async () => {
    openUrl('/projects/3/runs?plan=2');
    const { user, api, sync } = renderPage();
    await screen.findByRole('row', { name: /KR_01/ });
    expect(listCalls(api)[0]!.query.get('planId')).toBe('2');
    await user.click(screen.getByRole('combobox', { name: 'Filter by plan' }));
    await user.click(
      await screen.findByRole('option', { name: '26TR-TEAM-11-002 · Network regression' }),
    );
    expect(urlParams().plan).toBe('4');
    sync();
    await user.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(urlParams()).toEqual({});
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
    await user.click(screen.getByRole('combobox', { name: 'Filter by topic' }));
    await user.click(await screen.findByRole('option', { name: 'System test' }));
    expect(urlParams().topic).toBe('System test');
    sync();
    // Only the sub-topics of the chosen topic are offered.
    await user.click(screen.getByRole('combobox', { name: 'Filter by sub-topic' }));
    expect(screen.queryByRole('option', { name: 'App GUI test' })).not.toBeInTheDocument();
    await user.click(await screen.findByRole('option', { name: 'Unit operation test' }));
    expect(urlParams()).toMatchObject({ topic: 'System test', suite: '1' });
    sync();
    const call = listCalls(api).at(-1)!;
    expect(call.query.get('topic')).toBe('System test');
    expect(call.query.get('suiteId')).toBe('1');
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
