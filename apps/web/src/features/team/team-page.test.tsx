import { beforeEach, describe, expect, it } from '@jest/globals';
import type { TopicRunDTO } from '@tmt/shared';
import { screen, waitFor, within } from '@testing-library/react';
import { apiError, followUrl, mockApi, openUrl, urlParams } from '@/features/cases/test-utils';
import { makeTopics, makeTopicRun, makeTopicSuite } from '@/features/topics/test-fixtures';
import { makeProject, renderWithProviders } from '@/test/render';
import { TeamPage } from './team-page';

const workload = [
  {
    user: { id: 5, username: 'tom', displayName: 'Tom' },
    runCases: 4,
    executed: 2,
    ok: 1,
    ng: 1,
    blocked: 0,
    untested: 2,
    remainingEstimateMinutes: 20,
    executedLast7Days: 2,
    runs: 5,
    unfinishedRuns: 4,
  },
];

function stubs(extra: Record<string, unknown> = {}) {
  return mockApi({
    'GET /projects/3/topics': makeTopics(),
    'GET /projects/3/reports/workload': workload,
    ...extra,
  } as never);
}

const members = [{ user: workload[0]!.user, role: 'tester', joinedAt: '2026-01-01T00:00:00.000Z' }];

/** The team's list with one suite that has these runs. */
function oneSuite(runs: TopicRunDTO[]) {
  const base = makeTopics();
  return {
    'GET /projects/3/topics': {
      ...base,
      topics: [{ ...base.topics[0]!, suites: [makeTopicSuite({ runs })] }],
    },
  };
}

describe('TeamPage', () => {
  beforeEach(() => openUrl('/projects/3/team'));

  it('is closed to testers', () => {
    renderWithProviders(<TeamPage />, { project: makeProject({ myRole: 'tester' }) });
    expect(screen.getByText('Only managers and leads can open this page')).toBeInTheDocument();
  });

  it('shows the load per person and a button on each run: Assign, or Change when it has a tester', async () => {
    stubs();
    renderWithProviders(<TeamPage />, { project: makeProject({ myRole: 'manager' }) });
    expect(await screen.findByRole('link', { name: 'Open the work of Tom' })).toHaveAttribute(
      'href',
      '/projects/3/my-work?user=5&release=5',
    );
    expect(await screen.findByRole('button', { name: 'Change' })).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Assign' })).toHaveLength(1);
  });

  it('has no hand-out button on a suite row and none on a finished run', async () => {
    const base = makeTopics();
    const done = makeTopicRun({ id: 90, code: 'DONE_01', state: 'done' });
    stubs({
      'GET /projects/3/topics': {
        ...base,
        topics: [
          {
            ...base.topics[0]!,
            suites: [
              makeTopicSuite({ suite: { id: 9, name: 'Finished', prefix: 'F' }, runs: [done] }),
            ],
          },
        ],
      },
    });
    renderWithProviders(<TeamPage />, { project: makeProject({ myRole: 'manager' }) });
    const runs = await screen.findByRole('list', { name: 'Runs of Finished' });
    expect(within(runs).queryByRole('button', { name: /Assign|Change/ })).toBeNull();
    expect(within(runs).getByText('Done')).toBeInTheDocument();
    // The suite row above it carries no button either.
    const suiteRow = runs.previousElementSibling as HTMLElement;
    expect(within(suiteRow).queryByRole('button')).toBeNull();
  });

  it('hands one run to a person, keeping its due date when it was not touched', async () => {
    const api = stubs({
      'POST /projects/3/topics/assign-run': { runId: 8, testerId: 5, dueDate: '2026-11-05' },
      'GET /projects/3/members': members,
      'GET /projects/3/runs/assignees': members.map((m) => m.user),
    });
    const { user } = renderWithProviders(<TeamPage />, {
      project: makeProject({ myRole: 'lead' }),
    });
    await user.click(await screen.findByRole('button', { name: 'Assign' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('heading', { name: 'Assign KR_02' })).toBeInTheDocument();
    // Nobody has the run: there is nothing to take back, and nothing to save yet.
    expect(within(dialog).queryByRole('button', { name: 'Take back' })).toBeNull();
    expect(within(dialog).getByRole('button', { name: 'Assign' })).toBeDisabled();
    await user.click(within(dialog).getByRole('combobox', { name: 'Person' }));
    await user.click(await screen.findByRole('option', { name: 'Tom (tom)' }));
    await user.click(within(dialog).getByRole('button', { name: 'Assign' }));
    await waitFor(() => expect(api.find('POST', '/projects/3/topics/assign-run')).toHaveLength(1));
    expect(api.find('POST', '/projects/3/topics/assign-run')[0]!.body).toEqual({
      runId: 8,
      testerId: 5,
    });
  });

  it('saves only the due date of a run without a tester', async () => {
    const api = stubs({
      'POST /projects/3/topics/assign-run': { runId: 8, testerId: null, dueDate: null },
      'GET /projects/3/members': members,
      'GET /projects/3/runs/assignees': members.map((m) => m.user),
    });
    const { user } = renderWithProviders(<TeamPage />, {
      project: makeProject({ myRole: 'lead' }),
    });
    await user.click(await screen.findByRole('button', { name: 'Assign' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Clear date' }));
    await user.click(within(dialog).getByRole('button', { name: 'Save due date' }));
    await waitFor(() => expect(api.find('POST', '/projects/3/topics/assign-run')).toHaveLength(1));
    expect(api.find('POST', '/projects/3/topics/assign-run')[0]!.body).toEqual({
      runId: 8,
      testerId: null,
      dueDate: '',
    });
  });

  it('saves nothing when nothing changed, and only the date when only the date did', async () => {
    stubs({
      'GET /projects/3/members': members,
      'GET /projects/3/runs/assignees': members.map((m) => m.user),
    });
    const { user } = renderWithProviders(<TeamPage />, {
      project: makeProject({ myRole: 'lead' }),
    });
    await user.click(await screen.findByRole('button', { name: 'Change' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('button', { name: 'Assign' })).toBeDisabled();
    await user.click(within(dialog).getByRole('button', { name: 'Clear date' }));
    expect(within(dialog).getByRole('button', { name: 'Save due date' })).toBeEnabled();
  });

  it('takes a run back from its tester, who may have left the project', async () => {
    const api = stubs({
      'POST /projects/3/topics/assign-run': { runId: 7, testerId: null, dueDate: null },
      'GET /projects/3/members': [],
    });
    const { user } = renderWithProviders(<TeamPage />, {
      project: makeProject({ myRole: 'lead' }),
    });
    await user.click(await screen.findByRole('button', { name: 'Change' }));
    const dialog = await screen.findByRole('dialog');
    const person = within(dialog).getByRole('combobox', { name: 'Person' });
    await waitFor(() => expect(person).toHaveTextContent('Tom (tom)'));
    await user.click(person);
    await user.click(await screen.findByRole('option', { name: 'No one (take the run back)' }));
    await user.click(within(dialog).getByRole('button', { name: 'Take back' }));
    await waitFor(() =>
      expect(api.find('POST', '/projects/3/topics/assign-run')[0]!.body).toEqual({
        runId: 7,
        testerId: null,
      }),
    );
  });

  it('says "Plan completed" where a button could only fail', async () => {
    stubs(
      oneSuite([
        makeTopicRun({ id: 90, code: 'CLOSED_01', tester: null, planStatus: 'completed' }),
      ]),
    );
    renderWithProviders(<TeamPage />, { project: makeProject({ myRole: 'manager' }) });
    const runs = await screen.findByRole('list', { name: 'Runs of Adapter Model A' });
    expect(within(runs).getByText('Plan completed')).toBeInTheDocument();
    expect(within(runs).getByText('In progress')).toBeInTheDocument();
    expect(within(runs).queryByRole('button', { name: /Assign|Change/ })).toBeNull();
    expect(screen.getByRole('button', { name: /^Unassigned/ })).toHaveTextContent('Unassigned0');
  });

  it('shows the runs a person holds, picks the person by a click on them, and a total', async () => {
    stubs();
    const { user } = renderWithProviders(<TeamPage />, {
      project: makeProject({ myRole: 'manager' }),
    });
    const load = await screen.findByRole('table');
    const cell = within(load).getByRole('button', { name: /test runs of Tom/ });
    expect(cell).toHaveTextContent('5 (4 not finished)');
    // Each run once, as the server counts them; not the sum of the rows.
    await waitFor(() =>
      expect(within(load).getByRole('row', { name: /^Total/ })).toHaveTextContent(
        'Total2 (2 not finished)',
      ),
    );
    await user.click(cell);
    expect(urlParams()).toEqual({ person: '5' });
  });

  it('goes from a person to all unassigned runs of the release, with one number everywhere', async () => {
    openUrl('/projects/3/team?person=5');
    const all = makeTopics({ suitesWithoutRuns: [] });
    const api = stubs({
      'GET /projects/3/topics': {
        ...all,
        user: workload[0]!.user,
        topics: [{ ...all.topics[0]!, suites: [all.topics[0]!.suites[0]!] }],
      },
    });
    const { user, rerender } = renderWithProviders(<TeamPage />, {
      project: makeProject({ myRole: 'manager' }),
    });
    const list = await screen.findByRole('list', { name: 'Not handed out' });
    expect(list).toHaveTextContent('1 run without a tester');
    expect(screen.getByRole('button', { name: /^Unassigned/ })).toHaveTextContent('Unassigned1');
    await user.click(within(list).getByRole('button', { name: 'Show them' }));
    expect(urlParams()).toEqual({ show: 'unassigned' });
    expect(screen.getByRole('region', { name: 'Topics' }).parentElement).toHaveFocus();
    followUrl();
    rerender(<TeamPage />);
    await waitFor(() =>
      expect(api.find('GET', '/projects/3/topics').at(-1)!.query.get('userId')).toBeNull(),
    );
  });

  it('leaves the unassigned runs when a person is picked', async () => {
    openUrl('/projects/3/team?show=unassigned');
    stubs();
    const { user } = renderWithProviders(<TeamPage />, {
      project: makeProject({ myRole: 'manager' }),
    });
    await user.click(await screen.findByRole('button', { name: 'Tom' }));
    expect(urlParams()).toEqual({ person: '5' });
  });

  it('offers a way out of a release that is not there', async () => {
    openUrl('/projects/3/team?release=999');
    stubs({
      'GET /projects/3/topics': () => apiError(422, 'BAD_RELEASE'),
      'GET /projects/3/reports/workload': () => apiError(422, 'BAD_RELEASE'),
    });
    const { user } = renderWithProviders(<TeamPage />, {
      project: makeProject({ myRole: 'manager' }),
    });
    await user.click(await screen.findByRole('button', { name: 'Show the current release' }));
    expect(urlParams()).toEqual({});
  });

  it('opens the current release when the number in the link cannot be a release', async () => {
    openUrl('/projects/3/team?release=99999999999&person=99999999999');
    const api = stubs();
    renderWithProviders(<TeamPage />, { project: makeProject({ myRole: 'manager' }) });
    expect(await screen.findByRole('button', { name: 'Change release' })).toBeInTheDocument();
    const [call] = api.find('GET', '/projects/3/topics');
    expect([call!.query.get('releaseId'), call!.query.get('userId')]).toEqual([null, null]);
  });

  it('keeps the release and the numbers right when the person has no work here any more', async () => {
    openUrl('/projects/3/team?person=77');
    const api = stubs({
      'GET /projects/3/topics': (req: { query: URLSearchParams }) =>
        req.query.get('userId') ? apiError(422, 'BAD_USER') : makeTopics(),
    });
    const { user } = renderWithProviders(<TeamPage />, {
      project: makeProject({ myRole: 'manager' }),
    });
    await screen.findByText('This person has no work in this project');
    expect(await screen.findByRole('button', { name: 'Change release' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Unassigned/ })).toHaveTextContent('Unassigned1');
    expect(screen.queryByText(/^\d+ topics? · /)).toBeNull();
    // Load is that of the release shown, not of the whole project.
    await waitFor(() =>
      expect(api.find('GET', '/projects/3/reports/workload').at(-1)!.query.get('releaseId')).toBe(
        '5',
      ),
    );
    await user.click(screen.getByRole('button', { name: 'Show everyone' }));
    expect(screen.getByRole('region', { name: 'Topics' }).parentElement).toHaveFocus();
  });

  it('says that the person, not the release, has no runs', async () => {
    openUrl('/projects/3/team?person=5');
    stubs({ 'GET /projects/3/topics': makeTopics({ user: workload[0]!.user, topics: [] }) });
    renderWithProviders(<TeamPage />, { project: makeProject({ myRole: 'manager' }) });
    expect(await screen.findByText('This person has no runs in this release')).toBeInTheDocument();
  });

  it('offers everyone when the person has no work here any more', async () => {
    openUrl('/projects/3/team?person=77');
    stubs({ 'GET /projects/3/topics': () => apiError(422, 'BAD_USER') });
    const { user } = renderWithProviders(<TeamPage />, {
      project: makeProject({ myRole: 'manager' }),
    });
    expect(await screen.findByText('This person has no work in this project')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Show everyone' }));
    expect(urlParams()).toEqual({});
  });

  it('lists runs without a tester and suites without runs', async () => {
    const base = makeTopics();
    const open = makeTopicSuite({
      runs: [makeTopicRun({ id: 99, code: 'FREE_01', tester: null })],
    });
    stubs({
      'GET /projects/3/topics': {
        ...base,
        topics: [{ ...base.topics[0]!, suites: [open] }],
        suitesWithoutRuns: [{ id: 9, name: 'Empty suite', topic: 'Remote control' }],
      },
    });
    renderWithProviders(<TeamPage />, { project: makeProject({ myRole: 'manager' }) });
    const list = await screen.findByRole('list', { name: 'Not handed out' });
    expect(within(list).getByText(/FREE_01/)).toBeInTheDocument();
    expect(within(list).getByText(/Empty suite · no run yet/)).toBeInTheDocument();
  });
  it('picks a person from the load table and asks for their topics only', async () => {
    const api = stubs();
    const { user, rerender } = renderWithProviders(<TeamPage />, {
      project: makeProject({ myRole: 'manager' }),
    });
    await user.click(await screen.findByRole('button', { name: 'Tom' }));
    expect(urlParams()).toEqual({ person: '5' });
    followUrl();
    rerender(<TeamPage />);
    await waitFor(() =>
      expect(api.find('GET', '/projects/3/topics').at(-1)!.query.get('userId')).toBe('5'),
    );
    expect(await screen.findByRole('button', { name: 'Change filter Person' })).toHaveTextContent(
      'Person: Tom',
    );
  });

  it('keeps only runs without a tester with the Unassigned quick filter', async () => {
    openUrl('/projects/3/team?show=unassigned');
    const base = makeTopics();
    const open = makeTopicSuite({
      runs: [
        makeTopicRun({ id: 98, code: 'OWNED_01' }),
        makeTopicRun({ id: 99, code: 'FREE_01', tester: null }),
      ],
    });
    stubs({
      'GET /projects/3/topics': { ...base, topics: [{ ...base.topics[0]!, suites: [open] }] },
    });
    renderWithProviders(<TeamPage />, { project: makeProject({ myRole: 'manager' }) });
    expect(await screen.findByText('1 topic · 1 run')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Unassigned/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it('says so when the quick filter hides every topic', async () => {
    openUrl('/projects/3/team?show=overdue');
    const base = makeTopics();
    stubs({
      'GET /projects/3/topics': {
        ...base,
        topics: base.topics.map((g) => ({
          ...g,
          suites: g.suites.map((s) => ({
            ...s,
            runs: s.runs.map((r) => ({ ...r, overdue: false })),
          })),
        })),
      },
    });
    renderWithProviders(<TeamPage />, { project: makeProject({ myRole: 'manager' }) });
    expect(await screen.findByText('No topic matches the filter')).toBeInTheDocument();
  });

  it('sorts the load table by a column', async () => {
    stubs({
      'GET /projects/3/reports/workload': [
        ...workload,
        { ...workload[0]!, user: { id: 6, username: 'ann', displayName: 'Ann' }, untested: 9 },
      ],
    });
    const { user } = renderWithProviders(<TeamPage />, {
      project: makeProject({ myRole: 'manager' }),
    });
    const people = () =>
      screen.getAllByRole('button', { name: /^(Tom|Ann)$/ }).map((b) => b.textContent);
    await screen.findByRole('button', { name: 'Tom' });
    expect(people()).toEqual(['Ann', 'Tom']);
    await user.click(screen.getByRole('button', { name: 'Sort by untested' }));
    await user.click(screen.getByRole('button', { name: 'Sort by untested' }));
    expect(people()).toEqual(['Tom', 'Ann']);
  });

  it('writes every column title of the load table in sentence case like the board', async () => {
    stubs();
    renderWithProviders(<TeamPage />, { project: makeProject({ myRole: 'manager' }) });
    const sortable = await screen.findByRole('button', { name: 'Sort by untested' });
    // A button does not take the case of its cell by itself.
    expect(sortable).toHaveClass('[text-transform:inherit]');
    for (const head of screen.getAllByRole('columnheader')) expect(head).toHaveClass('normal-case');
  });

  it('shows the topic and run count beside View options, not on a line of its own', async () => {
    stubs();
    renderWithProviders(<TeamPage />, { project: makeProject({ myRole: 'manager' }) });
    const count = await screen.findByText(/^\d+ topics? · \d+ runs?$/);
    expect(count.parentElement).toContainElement(
      screen.getByRole('button', { name: /View options/ }),
    );
  });

  it('searches the topics by suite, run or person while typing', async () => {
    const base = makeTopics();
    const suite = makeTopicSuite({
      runs: [makeTopicRun({ id: 98, code: 'OWNED_01' }), makeTopicRun({ id: 99, code: 'FREE_01' })],
    });
    stubs({
      'GET /projects/3/topics': { ...base, topics: [{ ...base.topics[0]!, suites: [suite] }] },
    });
    const { user } = renderWithProviders(<TeamPage />, {
      project: makeProject({ myRole: 'manager' }),
    });
    expect(await screen.findByText('1 topic · 2 runs')).toBeInTheDocument();
    await user.type(screen.getByRole('textbox', { name: 'Search suite, run or person' }), 'free');
    expect(await screen.findByText('1 topic · 1 run')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Clear search' }));
    expect(await screen.findByText('1 topic · 2 runs')).toBeInTheDocument();
  });
  it('shows the release as a chip without a clear button and picks another one', async () => {
    stubs();
    const { user } = renderWithProviders(<TeamPage />, {
      project: makeProject({ myRole: 'manager' }),
    });
    const chip = await screen.findByRole('button', { name: 'Change release' });
    expect(chip).toHaveTextContent('Release is Step 1.1.7');
    expect(screen.queryByRole('button', { name: /Remove filter Release/ })).toBeNull();
    await user.click(chip);
    const others = makeTopics().releases.filter((r) => r.name !== 'Step 1.1.7');
    await user.click(await screen.findByRole('checkbox', { name: others[0]!.name }));
    expect(urlParams()).toEqual({ release: String(others[0]!.id) });
  });

  it('offers View options with the one grouping, Topic › Suite', async () => {
    stubs();
    const { user } = renderWithProviders(<TeamPage />, {
      project: makeProject({ myRole: 'manager' }),
    });
    const button = await screen.findByRole('button', {
      name: 'View options · Group by Topic › Suite',
    });
    await user.click(button);
    expect(await screen.findByRole('menuitemradio', { name: 'Topic › Suite' })).toBeChecked();
  });
});
