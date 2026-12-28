import { describe, expect, it } from '@jest/globals';
import { emptyCounts } from '@tmt/shared';
import { screen, waitFor, within } from '@testing-library/react';
import { mockApi } from '@/features/cases/test-utils';
import { makeRunCase } from '@/features/runs/test-fixtures';
import { renderWithProviders } from '@/test/render';
import { makeTopicRun, makeTopics, makeTopicSuite } from './test-fixtures';
import { TopicTree } from './topic-tree';

describe('TopicTree', () => {
  it('shows topic, suites and runs with state, due date and tester', () => {
    renderWithProviders(<TopicTree projectId={3} topics={makeTopics().topics} userId={null} />);
    const topic = screen.getByRole('region', { name: 'Adapter operation test' });
    expect(within(topic).getByText('Adapter Model A')).toBeInTheDocument();
    expect(within(topic).getByText('Adapter Model B')).toBeInTheDocument();
    const first = within(topic).getByRole('list', { name: 'Runs of Adapter Model A' });
    expect(within(first).getByRole('link', { name: 'KR_01' })).toHaveAttribute(
      'href',
      '/projects/3/runs/7',
    );
    expect(first).toHaveTextContent('Tom');
    // Dates of the current year leave the year out (board "Team": "Due Dec 10").
    expect(first).toHaveTextContent(/Due Nov 20/);
    // Untested has its own column, after the results.
    expect(within(first).getByText('1 OK')).toBeInTheDocument();
    expect(within(first).getByText('1 untested')).toBeInTheDocument();
    expect(first).toHaveTextContent('In progress');
    const second = within(topic).getByRole('list', { name: 'Runs of Adapter Model B' });
    expect(second).toHaveTextContent('Not assigned');
    expect(second).toHaveTextContent('Not started');
    expect(within(second).getByText('Overdue')).toBeInTheDocument();
    expect(within(second).getByText('No results yet')).toBeInTheDocument();
    expect(within(topic).getByText('1 overdue')).toBeInTheDocument();
  });

  it('shows the topic header on one line: name, state, result summary and a progress bar', () => {
    const topics = makeTopics().topics;
    renderWithProviders(<TopicTree projectId={3} topics={topics} userId={null} />);
    const topic = screen.getByRole('region', { name: topics[0]!.topic });
    const heading = within(topic).getByRole('heading', { name: topics[0]!.topic });
    const header = heading.parentElement!;
    expect(header).toHaveTextContent(/OK|untested|No cases/);
    expect(within(header).getByRole('img')).toBeInTheDocument();
    expect(header.className).toContain('items-center');
    expect(header.className).not.toContain('flex-wrap');
  });

  it('lines the suite row up with its runs: run count, due date, results and the state', () => {
    renderWithProviders(<TopicTree projectId={3} topics={makeTopics().topics} userId={null} />);
    const runs = screen.getByRole('list', { name: 'Runs of Adapter Model A' });
    const suiteRow = runs.previousElementSibling as HTMLElement;
    expect(suiteRow).toHaveTextContent('Adapter Model A');
    expect(suiteRow).toHaveTextContent('1 run');
    expect(suiteRow).toHaveTextContent('In progress');
    // Suite and run rows share one grid, so their columns line up.
    expect(suiteRow.className).toBe(
      runs.querySelector('li > div')!.className.replace('py-2', 'bg-muted py-2'),
    );
    expect(suiteRow.className).toContain('grid-cols-[');
  });

  it('shades the levels like the board: topic darker than suite, runs white', () => {
    renderWithProviders(<TopicTree projectId={3} topics={makeTopics().topics} userId={null} />);
    const runs = screen.getByRole('list', { name: 'Runs of Adapter Model A' });
    const suiteRow = runs.previousElementSibling as HTMLElement;
    const topicRow = suiteRow.previousElementSibling as HTMLElement;
    expect(topicRow.className).toContain('bg-secondary');
    expect(suiteRow.className).toContain('bg-muted');
    expect(runs.querySelector('li > div')!.className).not.toMatch(/\bbg-/);
  });

  it('draws a progress bar on the topic and run rows but not on the suite row', () => {
    renderWithProviders(<TopicTree projectId={3} topics={makeTopics().topics} userId={null} />);
    const runs = screen.getByRole('list', { name: 'Runs of Adapter Model A' });
    const suiteRow = runs.previousElementSibling as HTMLElement;
    const topicRow = suiteRow.previousElementSibling as HTMLElement;
    expect(topicRow.querySelector('[role="img"]')).not.toBeNull();
    expect(suiteRow.querySelector('[role="img"]')).toBeNull();
    expect(runs.querySelector('li > div [role="img"]')).not.toBeNull();
  });

  it("shows the real tester, and a person's own cases beside all cases of the run", () => {
    const run = makeTopicRun({
      tester: { id: 9, username: 'ann', displayName: 'Ann' },
      counts: { ...emptyCounts(), ok: 1 },
      total: 1,
      runCounts: { ...emptyCounts(), ok: 17, ng: 1, untested: 12 },
      runTotal: 30,
      state: 'in_progress',
    });
    const suite = makeTopicSuite({
      runs: [run],
      counts: run.counts,
      runCounts: run.runCounts,
      runTotal: 30,
    });
    const topics = [{ ...makeTopics().topics[0]!, suites: [suite] }];
    const { rerender } = renderWithProviders(
      <TopicTree projectId={3} topics={topics} userId={5} />,
    );
    const runs = screen.getByRole('list', { name: 'Runs of Adapter Model A' });
    expect(runs).toHaveTextContent('Ann');
    expect(within(runs).getByText('Their cases').parentElement).toHaveTextContent(
      'Their cases1 OK',
    );
    expect(within(runs).getByText('All cases').parentElement).toHaveTextContent(
      'All cases17 OK · 1 NG',
    );
    expect(within(runs).getByText('0 untested')).toBeInTheDocument();
    expect(within(runs).getByText('12 untested')).toBeInTheDocument();
    // A screen reader hears whose cases a number counts.
    const untested = within(runs).getByText('12 untested').parentElement!;
    expect(untested).toHaveTextContent('Their cases: 0 untestedAll cases: 12 untested');
    // Their part is done, the run is not.
    expect(within(runs).getByText('In progress')).toBeInTheDocument();
    rerender(<TopicTree projectId={3} topics={topics} userId={5} own />);
    expect(screen.getAllByText('Your cases').length).toBeGreaterThan(0);
    expect(screen.queryByText('Their cases')).toBeNull();
  });

  it('folds a topic to its header row', async () => {
    const topics = makeTopics().topics;
    const { user } = renderWithProviders(<TopicTree projectId={3} topics={topics} userId={null} />);
    await user.click(screen.getByRole('button', { name: `Hide suites of ${topics[0]!.topic}` }));
    expect(screen.queryByRole('list', { name: 'Runs of Adapter Model A' })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: topics[0]!.topic })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: `Show suites of ${topics[0]!.topic}` }));
    expect(screen.getByRole('list', { name: 'Runs of Adapter Model A' })).toBeInTheDocument();
  });

  it('shows the action beside the state of a run (Team: Assign)', () => {
    renderWithProviders(
      <TopicTree
        projectId={3}
        topics={makeTopics().topics}
        userId={null}
        action={(run) =>
          run.code === 'KR_01' ? <button type="button">Assign {run.code}</button> : null
        }
      />,
    );
    const runs = screen.getByRole('list', { name: 'Runs of Adapter Model A' });
    expect(within(runs).getByRole('button', { name: 'Assign KR_01' })).toBeInTheDocument();
    expect(within(runs).getByText('In progress')).toBeInTheDocument();
    // The suite row keeps its state: runs are what is handed out.
    const suiteRow = runs.previousElementSibling as HTMLElement;
    expect(within(suiteRow).getByText('In progress')).toBeInTheDocument();
    expect(within(suiteRow).queryByRole('button')).toBeNull();
    const other = screen.getByRole('list', { name: 'Runs of Adapter Model B' });
    expect(within(other).getByText('Not started')).toBeInTheDocument();
  });

  it('opens a run into its sections and the cases of a section', async () => {
    mockApi({
      'GET /projects/3/runs/7/cases': [
        makeRunCase({
          id: 1,
          displayId: 'AO-001',
          title: 'Pair',
          status: 'ok',
          sectionPath: ['Pairing'],
        }),
        makeRunCase({ id: 2, displayId: 'AO-002', title: 'Sync', sectionPath: ['Cloud sync'] }),
      ],
    });
    const { user } = renderWithProviders(
      <TopicTree projectId={3} topics={makeTopics().topics} userId={null} />,
    );
    await user.click(screen.getByRole('button', { name: 'Show sections of KR_01' }));
    const sections = await screen.findByRole('list', { name: 'Sections of KR_01' });
    expect(within(sections).getByText('Pairing')).toBeInTheDocument();
    expect(within(sections).getByText('Cloud sync')).toBeInTheDocument();
    expect(within(sections).queryByText('Pair')).not.toBeInTheDocument();
    await user.click(within(sections).getByRole('button', { name: 'Show cases of Pairing' }));
    expect(within(sections).getByRole('link', { name: 'Pair' })).toHaveAttribute(
      'href',
      '/projects/3/runs/7?case=1',
    );
  });

  it("lists only the person's own cases of a run", async () => {
    mockApi({
      'GET /projects/3/runs/7/cases': [
        makeRunCase({ id: 1, title: 'Mine', sectionPath: ['Pairing'] }),
        makeRunCase({
          id: 2,
          title: 'Hers',
          sectionPath: ['Cloud sync'],
          assignee: { id: 9, username: 'ann', displayName: 'Ann' },
        }),
      ],
    });
    const { user } = renderWithProviders(
      <TopicTree projectId={3} topics={makeTopics().topics} userId={5} />,
    );
    await user.click(screen.getByRole('button', { name: 'Show sections of KR_01' }));
    const sections = await screen.findByRole('list', { name: 'Sections of KR_01' });
    await waitFor(() => expect(within(sections).getByText('Pairing')).toBeInTheDocument());
    expect(within(sections).queryByText('Cloud sync')).not.toBeInTheDocument();
  });

  it("says so when no case of the tester's run is theirs", async () => {
    mockApi({
      'GET /projects/3/runs/7/cases': [
        makeRunCase({ id: 2, assignee: { id: 9, username: 'ann', displayName: 'Ann' } }),
      ],
    });
    const { user } = renderWithProviders(
      <TopicTree projectId={3} topics={makeTopics().topics} userId={5} own />,
    );
    await user.click(screen.getByRole('button', { name: 'Show sections of KR_01' }));
    expect(await screen.findByText(/No case of this run is yours/)).toBeInTheDocument();
  });
});
