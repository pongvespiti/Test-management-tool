import { beforeEach, describe, expect, it } from '@jest/globals';
import { screen, waitFor, within } from '@testing-library/react';
import { apiError, followUrl, mockApi, openUrl, urlParams } from '@/features/cases/test-utils';
import { makeProject, renderWithProviders } from '@/test/render';
import { TeamPage } from './team-page';
import {
  makeGroup,
  makeTeamLoad,
  makeTeamRun,
  makeTeamRuns,
  makeTeamTopics,
  tom,
} from './test-fixtures';

const members = [{ user: tom, role: 'tester', joinedAt: '2026-01-01T00:00:00.000Z' }];
const free = makeTeamRun({ id: 8, code: 'KR_02', tester: null });
const held = makeTeamRun({ id: 7, code: 'KR_01' });

type Req = { query: URLSearchParams };

function stubs(extra: Record<string, unknown> = {}) {
  return mockApi({
    'GET /projects/3/team/topics': makeTeamTopics(),
    'GET /projects/3/team/load': makeTeamLoad(),
    'GET /projects/3/team/runs': (req: Req) =>
      makeTeamRuns(
        req.query.get('state') === 'done'
          ? [makeTeamRun({ id: 90, code: 'DONE_01', state: 'done' })]
          : [free, held],
      ),
    'GET /projects/3/members': members,
    'GET /projects/3/runs/assignees': members.map((m) => m.user),
    ...extra,
  } as never);
}

type Api = ReturnType<typeof stubs>;
const runCalls = (api: Api) => api.find('GET', '/projects/3/team/runs');

const open = (role: 'manager' | 'lead' | 'tester' = 'lead') =>
  renderWithProviders(<TeamPage />, { project: makeProject({ myRole: role }) });

/** Opens the topic and then its sub topic. */
async function openSubTopic(user: ReturnType<typeof open>['user']) {
  await user.click(await screen.findByRole('button', { name: 'Show suites of Remote control' }));
  await user.click(screen.getByRole('button', { name: 'Show runs of Adapter Model A' }));
  return screen.findByRole('list', { name: 'Runs of Adapter Model A' });
}

describe('TeamPage', () => {
  beforeEach(() => {
    openUrl('/projects/3/team');
    sessionStorage.clear();
  });

  it('is closed to testers, with the way to their work', () => {
    open('tester');
    expect(screen.getByText('Only managers and leads can open this page')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Go to My work' })).toHaveAttribute(
      'href',
      '/projects/3/my-work',
    );
  });

  it('asks for no run until a sub topic is opened, then for one page', async () => {
    const api = stubs();
    const { user } = open();
    await user.click(await screen.findByRole('button', { name: 'Open all' }));
    expect(
      screen.getByRole('button', { name: 'Show runs of Adapter Model A' }),
    ).toBeInTheDocument();
    expect(runCalls(api)).toHaveLength(0);
    await user.click(screen.getByRole('button', { name: 'Show runs of Adapter Model A' }));
    const list = await screen.findByRole('list', { name: 'Runs of Adapter Model A' });
    expect(await within(list).findByRole('link', { name: 'KR_02' })).toHaveAttribute(
      'href',
      '/projects/3/runs/8',
    );
    expect(runCalls(api)).toHaveLength(1);
    expect(Object.fromEntries(runCalls(api)[0]!.query)).toEqual({
      suiteId: '1',
      view: 'unfinished',
      page: '1',
    });
  });

  it('keeps done runs folded until asked, and remembers what was opened', async () => {
    const api = stubs();
    const first = open();
    await openSubTopic(first.user);
    expect(screen.queryByRole('link', { name: 'DONE_01' })).toBeNull();
    await first.user.click(screen.getByRole('button', { name: '1 runs done' }));
    expect(await screen.findByRole('link', { name: 'DONE_01' })).toBeInTheDocument();
    expect(runCalls(api).at(-1)!.query.get('state')).toBe('done');
    first.unmount();
    open();
    expect(await screen.findByRole('link', { name: 'DONE_01' })).toBeInTheDocument();
  });

  it('shows the numbers of the server on the topic row, the views and the people', async () => {
    stubs();
    open();
    const topic = await screen.findByRole('region', { name: 'Remote control' });
    expect(topic).toHaveTextContent('3 runs · 1 done');
    expect(topic).toHaveTextContent('No tester 1');
    expect(topic).toHaveTextContent('3 / 6');
    expect(screen.getByRole('button', { name: /^No tester\s*1$/ })).toBeInTheDocument();
    const people = await screen.findByRole('list', { name: 'People' });
    const rows = within(people).getAllByRole('listitem');
    expect(rows.map((r) => r.getAttribute('aria-label'))).toEqual(['No tester', 'Tom', 'Ann']);
    expect(rows[2]).toHaveTextContent('1 / 2');
    expect(rows[2]).toHaveTextContent('9');
    expect(screen.getByText('12 cases left · 2h')).toBeInTheDocument();
  });

  it('lists the matching runs under their topics with one paged request', async () => {
    openUrl('/projects/3/team?view=overdue');
    const late = makeTeamRun({ overdue: true, overdueDays: 3 });
    const api = stubs({
      'GET /projects/3/team/topics': makeTeamTopics({
        topics: [
          {
            topic: 'Remote control',
            ...makeGroup({ matching: 30, overdue: 30 }),
            suites: [],
          },
        ],
      }),
      'GET /projects/3/team/runs': (req: Req) =>
        makeTeamRuns([{ ...late, id: Number(req.query.get('page')) }], {
          total: 30,
          page: Number(req.query.get('page')),
        }),
    });
    const { user } = open();
    expect(await screen.findByText('3 days late')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Remote control' })).toHaveTextContent('30 overdue');
    expect(screen.getByText('29 more runs further down the list')).toBeInTheDocument();
    expect(runCalls(api)).toHaveLength(1);
    expect(runCalls(api)[0]!.query.get('sort')).toBe('group');
    await user.click(screen.getByRole('button', { name: 'Show more' }));
    await waitFor(() => expect(runCalls(api)).toHaveLength(2));
    expect(runCalls(api)[1]!.query.get('page')).toBe('2');
  });

  it('assigns one run, and the button names the run', async () => {
    const api = stubs({
      'POST /projects/3/topics/assign-run': { runId: 8, testerId: 5, dueDate: '2026-11-20' },
    });
    const { user } = open();
    await openSubTopic(user);
    await user.click(await screen.findByRole('button', { name: 'Assign KR_02' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('button', { name: 'Assign' })).toBeDisabled();
    await user.click(within(dialog).getByRole('combobox', { name: 'Person' }));
    await user.click(await screen.findByRole('option', { name: 'Tom (tom)' }));
    const before = api.find('GET', '/projects/3/team/load').length;
    await user.click(within(dialog).getByRole('button', { name: 'Assign' }));
    await waitFor(() => expect(api.find('POST', '/projects/3/topics/assign-run')).toHaveLength(1));
    expect(api.find('POST', '/projects/3/topics/assign-run')[0]!.body).toEqual({
      runId: 8,
      testerId: 5,
    });
    await waitFor(() =>
      expect(api.find('GET', '/projects/3/team/load').length).toBeGreaterThan(before),
    );
  });

  it('puts the focus on the list when the assigned run leaves it', async () => {
    openUrl('/projects/3/team?view=noTester');
    let given = false;
    stubs({
      'GET /projects/3/team/runs': () => makeTeamRuns(given ? [] : [free]),
      'POST /projects/3/topics/assign-run': () => {
        given = true;
        return { runId: 8, testerId: 5, dueDate: null };
      },
    });
    const { user } = open();
    await user.click(await screen.findByRole('button', { name: 'Assign KR_02' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('combobox', { name: 'Person' }));
    await user.click(await screen.findByRole('option', { name: 'Tom (tom)' }));
    await user.click(within(dialog).getByRole('button', { name: 'Assign' }));
    await waitFor(() => expect(screen.getByRole('region', { name: 'Topics' })).toHaveFocus());
  });

  it('saves only the due date, and takes a run back', async () => {
    const api = stubs({
      'POST /projects/3/topics/assign-run': { runId: 7, testerId: null, dueDate: null },
    });
    const { user } = open();
    await openSubTopic(user);
    await user.click(await screen.findByRole('button', { name: 'Change KR_01' }));
    let dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Clear date' }));
    expect(within(dialog).getByRole('button', { name: 'Save due date' })).toBeEnabled();
    await user.click(within(dialog).getByRole('combobox', { name: 'Person' }));
    await user.click(await screen.findByRole('option', { name: 'No one (take the run back)' }));
    dialog = screen.getByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Take back' }));
    await waitFor(() =>
      expect(api.find('POST', '/projects/3/topics/assign-run')[0]?.body).toEqual({
        runId: 7,
        testerId: null,
        dueDate: '',
      }),
    );
  });

  it('says "Plan completed" where a button could only fail', async () => {
    openUrl('/projects/3/team?q=kr');
    stubs({
      'GET /projects/3/team/runs': makeTeamRuns([
        makeTeamRun({ planStatus: 'completed', tester: null }),
      ]),
    });
    open();
    const list = await screen.findByRole('list', { name: 'Runs of Remote control' });
    expect(await within(list).findByText('Plan completed')).toBeInTheDocument();
    expect(within(list).queryByRole('button', { name: /^(Assign|Change)/ })).toBeNull();
  });

  it('picks a person, leaves "No tester" for it, and marks the choice', async () => {
    openUrl('/projects/3/team?view=noTester');
    const api = stubs();
    const { user, rerender } = open();
    await user.click(await screen.findByRole('button', { name: 'Tom' }));
    expect(urlParams()).toEqual({ person: '5' });
    followUrl();
    rerender(<TeamPage />);
    await waitFor(() =>
      expect(api.find('GET', '/projects/3/team/topics').at(-1)!.query.get('person')).toBe('5'),
    );
    expect(screen.getByRole('button', { name: 'Tom' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Change filter Person' })).toHaveTextContent(
      'Person: Tom',
    );
  });

  it('shows the runs without a tester from their row in the panel', async () => {
    openUrl('/projects/3/team?person=5');
    stubs();
    const { user } = open();
    const people = await screen.findByRole('list', { name: 'People' });
    await user.click(within(people).getByRole('button', { name: 'No tester' }));
    expect(urlParams()).toEqual({ view: 'noTester' });
  });

  it('has a button per release, names what is outside, and shows all of them', async () => {
    stubs();
    const { user } = open();
    const releases = await screen.findByRole('group', { name: 'Release' });
    expect(within(releases).getByRole('button', { name: /All being tested\s*5/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByText('7 more runs are in Step 1.1.6')).toBeInTheDocument();
    await user.click(within(releases).getByRole('button', { name: /Step 1\.1\.7/ }));
    expect(urlParams()).toEqual({ release: '5' });
    await user.click(screen.getByRole('button', { name: 'Show all releases' }));
    expect(urlParams()).toEqual({ release: 'all' });
    await user.click(within(releases).getByRole('button', { name: 'Other releases' }));
    await user.click(await screen.findByRole('menuitemradio', { name: /Step 1\.1\.6/ }));
    expect(urlParams()).toEqual({ release: '4' });
  });

  it('links to My work with the release only when one is shown', async () => {
    openUrl('/projects/3/team?release=5');
    stubs({ 'GET /projects/3/team/load': makeTeamLoad({ release: 5 }) });
    open();
    expect(await screen.findByRole('link', { name: 'Open the work of Tom' })).toHaveAttribute(
      'href',
      '/projects/3/my-work?user=5&release=5',
    );
    expect(screen.getByText('+2')).toBeInTheDocument();
  });

  it('offers a way out of a release that is not there', async () => {
    openUrl('/projects/3/team?release=999');
    stubs({
      'GET /projects/3/team/topics': () => apiError(422, 'BAD_RELEASE'),
      'GET /projects/3/team/load': () => apiError(422, 'BAD_RELEASE'),
    });
    const { user } = open();
    await user.click(await screen.findByRole('button', { name: 'Show the current release' }));
    expect(urlParams()).toEqual({});
  });

  it('keeps the list and the load apart when one of them fails', async () => {
    let fail = true;
    stubs({
      'GET /projects/3/team/load': () => (fail ? apiError(500, 'INTERNAL') : makeTeamLoad()),
    });
    const { user } = open();
    expect(await screen.findByText('Could not load the load per person')).toBeInTheDocument();
    expect(await screen.findByRole('region', { name: 'Remote control' })).toBeInTheDocument();
    fail = false;
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('list', { name: 'People' })).toBeInTheDocument();
  });

  it.each([
    ['', makeGroup({ runs: 0 }), 'No runs in this release'],
    ['?view=noTester', makeGroup({ noTester: 0, overdue: 4 }), 'Every run has a tester'],
    ['?q=zzz', makeGroup(), 'No run matches'],
  ])('says why the list is empty (%s)', async (query, totals, title) => {
    openUrl(`/projects/3/team${query}`);
    stubs({ 'GET /projects/3/team/topics': makeTeamTopics({ totals, topics: [] }) });
    open();
    expect(await screen.findByText(title)).toBeInTheDocument();
  });

  it('lists the sub topics without runs, and the cases of completed plans', async () => {
    stubs({
      'GET /projects/3/team/topics': makeTeamTopics({
        completedUntested: 17,
        suitesWithoutRuns: [{ id: 9, name: 'Empty suite', topic: 'Cloud' }],
      }),
    });
    const { user } = open();
    expect(await screen.findByText('1 sub topics have no runs')).toBeInTheDocument();
    expect(screen.getByText(/Untested includes 17 cases/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'See list' }));
    const list = screen.getByRole('list', { name: 'Sub topics without runs' });
    expect(list).toHaveTextContent('CloudEmpty suite');
    expect(within(list).getByRole('link', { name: 'Go to Test plans' })).toHaveAttribute(
      'href',
      '/projects/3/plans',
    );
  });

  it('keeps every column of the load table, sorted by its titles, with a total', async () => {
    stubs();
    const { user } = open();
    await user.click(await screen.findByRole('button', { name: 'Load per person, all columns' }));
    const table = screen.getByRole('table');
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((h) => h.textContent),
    ).toEqual([
      'Person',
      'Test runs',
      'Run cases',
      'Tested',
      'NG',
      'Cases left',
      'Time left',
      'Last 7 days',
    ]);
    const names = () =>
      within(table)
        .getAllByRole('button', { name: /^(Tom|Ann)$/ })
        .map((b) => b.textContent);
    expect(names()).toEqual(['Ann', 'Tom']);
    await user.click(within(table).getByRole('button', { name: 'Sort by cases left' }));
    expect(names()).toEqual(['Tom', 'Ann']);
    expect(within(table).getByRole('row', { name: /^Total/ })).toHaveTextContent(
      'Total2 (1 not finished)421122h2',
    );
  });

  it('offers Clear all for a view alone', async () => {
    openUrl('/projects/3/team?view=overdue');
    stubs();
    const { user } = open();
    await user.click(await screen.findByRole('button', { name: 'Clear all' }));
    expect(urlParams()).toEqual({});
  });

  it('clears search and view with Clear all, keeping the release', async () => {
    openUrl('/projects/3/team?release=5&view=overdue&q=a&person=5');
    stubs();
    const { user } = open();
    await user.click(await screen.findByRole('button', { name: 'Clear all' }));
    expect(urlParams()).toEqual({ release: '5' });
  });
});
