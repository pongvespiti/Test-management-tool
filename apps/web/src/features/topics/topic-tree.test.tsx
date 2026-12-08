import { describe, expect, it } from '@jest/globals';
import { screen, waitFor, within } from '@testing-library/react';
import { mockApi } from '@/features/cases/test-utils';
import { makeRunCase } from '@/features/runs/test-fixtures';
import { renderWithProviders } from '@/test/render';
import { makeTopics } from './test-fixtures';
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
    expect(first).toHaveTextContent('1 OK · 1 untested');
    expect(first).toHaveTextContent('In progress');
    const second = within(topic).getByRole('list', { name: 'Runs of Adapter Model B' });
    expect(second).toHaveTextContent('Not assigned');
    expect(second).toHaveTextContent('Not started');
    expect(second).toHaveTextContent('Overdue');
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
    expect(suiteRow.className).toContain('170px');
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

  it("gives the run name the tester's room in a person's own list", () => {
    renderWithProviders(<TopicTree projectId={3} topics={makeTopics().topics} userId={5} />);
    const runs = screen.getByRole('list', { name: 'Runs of Adapter Model A' });
    expect(runs.querySelector('li > div')!.className).not.toContain('170px');
    expect(runs).not.toHaveTextContent('Tom');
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

  it("shows the action in place of a run's state when given (Team: Assign); null keeps the state", () => {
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
    expect(within(runs).queryByText('In progress')).toBeNull();
    // The suite row keeps its state: runs are what is handed out.
    const suiteRow = runs.previousElementSibling as HTMLElement;
    expect(within(suiteRow).getByText('In progress')).toBeInTheDocument();
    expect(within(suiteRow).queryByRole('button')).toBeNull();
    // A run the action returns null for shows its state.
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
});
