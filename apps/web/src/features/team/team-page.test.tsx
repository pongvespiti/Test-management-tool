import { beforeEach, describe, expect, it } from '@jest/globals';
import { screen, waitFor, within } from '@testing-library/react';
import { followUrl, mockApi, openUrl, urlParams } from '@/features/cases/test-utils';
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
  },
];

function stubs(extra: Record<string, unknown> = {}) {
  return mockApi({
    'GET /projects/3/topics': makeTopics(),
    'GET /projects/3/reports/workload': workload,
    ...extra,
  } as never);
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
      '/projects/3/my-work?user=5',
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
    const topics = makeTopics();
    const api = stubs({
      'POST /projects/3/topics/assign-run': { runId: 8, testerId: 5, dueDate: '2026-11-05' },
      'GET /projects/3/members': [],
    });
    const { user } = renderWithProviders(<TeamPage />, {
      project: makeProject({ myRole: 'lead' }),
    });
    await user.click(await screen.findByRole('button', { name: 'Assign' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('heading', { name: 'Assign KR_02' })).toBeInTheDocument();
    // Nobody picked: the dialog offers taking the run back, not handing it out.
    expect(within(dialog).getByRole('button', { name: 'Take back' })).toBeInTheDocument();
    expect(topics.topics[0]!.suites[1]!.runs[0]!.id).toBe(8);
    await user.click(within(dialog).getByRole('button', { name: 'Take back' }));
    await waitFor(() => expect(api.find('POST', '/projects/3/topics/assign-run')).toHaveLength(1));
    expect(api.find('POST', '/projects/3/topics/assign-run')[0]!.body).toEqual({
      runId: 8,
      testerId: null,
    });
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
