/** What a hand-out must not do when the list, the view or the answers change around it. */
import { beforeEach, describe, expect, it } from '@jest/globals';
import type { TeamAssignRunsInput } from '@tmt/shared';
import { screen, within } from '@testing-library/react';
import { apiError, openUrl, urlParams } from '@/features/cases/test-utils';
import { pickOf } from './picks';
import { TeamPage } from './team-page';
import { makeTeamRuns } from './test-fixtures';
import { setWidth } from './test-screen';
import { free, held, open, panel, posts, server, title, type Call } from './test-server';

const topicBox = () => screen.findByRole('checkbox', { name: 'Tick the runs of Remote control' });
const rowBox = (code: string) =>
  screen.findByRole('checkbox', { name: new RegExp(`^Tick ${code} of`) });
const selection = (runs: ReturnType<typeof pickOf>[]) => ({ today: '2026-11-01', runs });

/** As a press on a view or a release does: the address changes, the ticks stay. */
function goTo(url: string, rerender: (ui: React.ReactElement) => void) {
  openUrl(url);
  rerender(<TeamPage />);
}

describe('Team page: hand-out state', () => {
  beforeEach(() => {
    setWidth(1440);
    openUrl('/projects/3/team');
    sessionStorage.clear();
  });

  it('offers the second choice for a topic where every run has a tester', async () => {
    server({ 'GET /projects/3/team/selection': selection([pickOf(held)]) });
    const { user } = open();
    await user.click(await topicBox());
    const assign = await panel();
    expect(within(assign).getByRole('button', { name: 'Assign to Ann' })).toBeDisabled();
    await user.click(within(assign).getByRole('button', { name: 'Include 1 run somebody has' }));
    expect(assign).toHaveTextContent('Assign 1 run');
    expect(within(assign).getByRole('button', { name: 'Assign to Ann' })).toBeEnabled();
  });

  it('says that the first count failed', async () => {
    server({ 'GET /projects/3/team/selection': () => apiError(500, 'INTERNAL', 'x') });
    const { user } = open();
    await user.click(await topicBox());
    expect(await screen.findByText('Could not count the runs')).toBeInTheDocument();
  });

  it('does not assign while it cannot tell which ticked runs are hidden', async () => {
    openUrl('/projects/3/team?view=noTester');
    server({
      'GET /projects/3/team/selection': ({ query }: Call) =>
        query.get('q') ? apiError(500, 'INTERNAL', 'x') : selection([pickOf(free)]),
    });
    const { user, rerender } = open();
    await user.click(await title());
    await panel();
    goTo('/projects/3/team?view=noTester&q=zz', rerender);
    const assign = await panel();
    expect(await within(assign).findByText('Could not count the runs')).toBeInTheDocument();
    expect(within(assign).getByRole('button', { name: 'Assign to Tom' })).toBeDisabled();
  });

  it('shows hidden ticks of a release that the choice leaves out', async () => {
    const old = { ...pickOf(free), releaseId: 4 };
    openUrl('/projects/3/team?view=noTester&release=all');
    server({
      'GET /projects/3/team/selection': ({ query }: Call) =>
        selection(query.get('release') === 'active' ? [] : [old]),
    });
    const { user, rerender } = open();
    await user.click(await title());
    await panel();
    goTo('/projects/3/team?release=active', rerender);
    await user.click(await within(await panel()).findByRole('button', { name: 'Show them' }));
    expect(urlParams()).toEqual({ release: 'all' });
  });

  it('keeps the present tester on a kept row after a second hand-out is undone', async () => {
    openUrl('/projects/3/team?view=noTester');
    server();
    const { user } = open();
    await user.click(await title());
    await user.click(within(await panel()).getByRole('button', { name: 'Assign to Tom' }));
    await screen.findByRole('button', { name: 'Undo all 1' });
    await user.click(await rowBox('KR_02'));
    await user.click(within(await panel()).getByRole('button', { name: 'Assign to Ann' }));
    await screen.findByRole('button', { name: 'Open the runs of Ann' });
    await user.click(screen.getByRole('button', { name: 'Undo all 1' }));
    expect(await screen.findByRole('button', { name: 'Open the runs of Tom' })).toBeInTheDocument();
  });

  it('offers no Undo in a view that was opened while the request ran', async () => {
    let answer = () => {};
    openUrl('/projects/3/team?view=noTester');
    server({
      'POST /projects/3/team/assign-runs': ({ body }: Call) =>
        new Promise((resolve) => {
          answer = () =>
            resolve({
              results: (body as TeamAssignRunsInput).items.map((i) => ({
                runId: i.runId,
                outcome: 'given',
                testerId: i.testerId,
                dueDate: null,
              })),
            });
        }),
    });
    const { user, rerender } = open();
    await user.click(await title());
    await user.click(within(await panel()).getByRole('button', { name: 'Assign to Tom' }));
    goTo('/projects/3/team?q=KR_01', rerender);
    await screen.findByRole('link', { name: 'KR_01' });
    answer();
    expect(await screen.findAllByText(/Assigned 1 run to Tom/)).not.toHaveLength(0);
    expect(screen.queryByRole('button', { name: /^Undo/ })).toBeNull();
    expect(screen.queryByRole('link', { name: 'KR_02' })).toBeNull();
  });

  it('does not bring a row of another view into this one', async () => {
    openUrl('/projects/3/team?view=noTester');
    server();
    const { user, rerender } = open();
    await user.click(await title());
    await panel();
    goTo('/projects/3/team?q=KR_01', rerender);
    await screen.findByRole('link', { name: 'KR_01' });
    await user.click(within(await panel()).getByRole('button', { name: 'Assign to Tom' }));
    await screen.findByRole('button', { name: 'Undo all 1' });
    expect(screen.queryByRole('link', { name: 'KR_02' })).toBeNull();
  });

  it('keeps "Undo all" of the hand-out before when a later one gets no answer', async () => {
    let online = true;
    const api = server({
      'GET /projects/3/team/runs': makeTeamRuns([free, held]),
      'POST /projects/3/team/assign-runs': ({ body }: Call) => {
        if (!online) throw new TypeError('Failed to fetch');
        return {
          results: (body as TeamAssignRunsInput).items.map((i) => ({
            runId: i.runId,
            outcome: 'given',
            testerId: i.testerId,
            dueDate: null,
          })),
        };
      },
    });
    openUrl('/projects/3/team?view=unfinished');
    const { user } = open();
    await user.click(await rowBox('KR_02'));
    await user.click(within(await panel()).getByRole('button', { name: 'Assign to Tom' }));
    await screen.findByRole('button', { name: 'Undo all 1' });
    online = false;
    await user.click(await rowBox('KR_01'));
    await user.click(within(await panel()).getByRole('button', { name: 'Assign to Ann' }));
    await screen.findByRole('button', { name: 'Try again' });
    expect(screen.getByRole('button', { name: 'Undo all 1' })).toBeInTheDocument();
    expect(posts(api)).toHaveLength(2);
  });

  it('offers the second choice in the bar on a phone', async () => {
    setWidth(390);
    server({ 'GET /projects/3/team/selection': selection([pickOf(held)]) });
    const { user } = open();
    await user.click(await topicBox());
    await user.click(await screen.findByRole('button', { name: 'Include 1 run somebody has' }));
    expect(screen.getByRole('button', { name: 'Choose person' })).toBeInTheDocument();
  });

  it('says in the bar on a phone that the count failed', async () => {
    setWidth(390);
    server({ 'GET /projects/3/team/selection': () => apiError(500, 'INTERNAL', 'x') });
    const { user } = open();
    await user.click(await topicBox());
    expect(await screen.findByText('Could not count the runs')).toBeInTheDocument();
  });

  it('closes the panel after the free runs are given, and starts the next from Keep', async () => {
    server();
    const { user } = open();
    await user.click(await topicBox());
    const assign = await panel();
    await user.click(within(assign).getByRole('combobox', { name: 'Due date' }));
    await user.click(await screen.findByRole('option', { name: 'No due date' }));
    await user.click(within(assign).getByRole('button', { name: 'Assign to Tom' }));
    await screen.findByRole('button', { name: 'Undo all 1' });
    expect(screen.queryByRole('region', { name: 'Assign runs' })).toBeNull();
    await user.click(await topicBox());
    await user.click(
      within(await panel()).getByRole('button', { name: /^Include .* somebody has$/ }),
    );
    expect(screen.getByRole('combobox', { name: 'Due date' })).toHaveTextContent('Keep');
  });

  it('leaves no bar on a phone after the free runs are given', async () => {
    setWidth(390);
    server();
    const { user } = open();
    await user.click(await topicBox());
    await user.click(await screen.findByRole('button', { name: 'Choose person' }));
    const sheet = await screen.findByRole('dialog');
    await user.click(within(sheet).getByRole('button', { name: 'Assign to Tom' }));
    await screen.findByRole('button', { name: 'Undo all 1' });
    expect(screen.queryByRole('button', { name: 'Choose person' })).toBeNull();
    expect(screen.queryByRole('button', { name: /somebody has$/ })).toBeNull();
  });

  it('ticks only the topic pressed when another differs in its capitals', async () => {
    const other = { ...pickOf(free), id: 99, topic: 'REMOTE CONTROL' };
    server({ 'GET /projects/3/team/selection': selection([pickOf(free), other]) });
    const { user } = open();
    await user.click(await topicBox());
    expect(await panel()).toHaveTextContent('Assign 1 run');
  });
});
