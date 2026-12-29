import { beforeEach, describe, expect, it } from '@jest/globals';
import type { TeamAssignRunsInput, TeamRunDTO } from '@tmt/shared';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { followUrl, mockApi, openUrl, urlParams } from '@/features/cases/test-utils';
import { makeProject, renderWithProviders } from '@/test/render';
import { pickOf } from './picks';
import { TeamPage } from './team-page';
import {
  ann,
  makeGroup,
  makeTeamLoad,
  makeTeamRun,
  makeTeamRuns,
  makeTeamTopics,
  tom,
} from './test-fixtures';
import { setWidth } from './test-screen';

const free = makeTeamRun({ id: 8, code: 'KR_02', tester: null });
const held = makeTeamRun({ id: 7, code: 'KR_01' });

type Call = { body: unknown; query: URLSearchParams };

/** A server that stores testers, so that the lists and the answers agree. */
function server(extra: Record<string, unknown> = {}) {
  const runs = new Map<number, TeamRunDTO>([free, held].map((r) => [r.id, r]));
  const users = [tom, ann];
  const found = (q: URLSearchParams) =>
    [...runs.values()].filter((r) => q.get('view') !== 'noTester' || !r.tester);
  const assign = ({ body }: Call) => ({
    results: (body as TeamAssignRunsInput).items.map((item) => {
      const run = runs.get(item.runId)!;
      const tester = users.find((u) => u.id === item.testerId) ?? null;
      const dueDate = item.dueDate === undefined ? run.dueDate : item.dueDate;
      runs.set(run.id, { ...run, tester, dueDate });
      return { runId: run.id, outcome: 'given', testerId: item.testerId, dueDate };
    }),
  });
  return mockApi({
    'GET /projects/3/team/topics': ({ query }: Call) => {
      const n = found(query).length;
      const group = makeGroup({ matching: n });
      return makeTeamTopics({
        topics: n
          ? [
              {
                topic: 'Remote control',
                ...group,
                suites: [{ suite: held.suite, ...group }],
              },
            ]
          : [],
      });
    },
    'GET /projects/3/team/load': makeTeamLoad(),
    'GET /projects/3/team/runs': ({ query }: Call) => makeTeamRuns(found(query)),
    'GET /projects/3/team/selection': ({ query }: Call) => ({
      today: '2026-11-01',
      runs: found(query).map(pickOf),
    }),
    'GET /projects/3/runs/assignees': users,
    'POST /projects/3/team/assign-runs': assign,
    ...extra,
  } as never);
}

const open = () => renderWithProviders(<TeamPage />, { project: makeProject({ myRole: 'lead' }) });

const posts = (api: ReturnType<typeof server>) =>
  api.find('POST', '/projects/3/team/assign-runs').map((c) => c.body as TeamAssignRunsInput);

const panel = () => screen.findByRole('region', { name: 'Assign runs' });
const title = () => screen.findByRole('checkbox', { name: 'Tick every run shown' });

describe('Team page: handing out', () => {
  beforeEach(() => {
    setWidth(1440);
    openUrl('/projects/3/team?view=noTester');
    sessionStorage.clear();
  });

  it('assigns with three presses, keeps the given rows and puts them back with Undo', async () => {
    const api = server();
    const { user } = open();
    await user.click(await title());
    const assign = await panel();
    expect(assign).toHaveTextContent('Assign 1 run');
    await user.click(within(assign).getByRole('button', { name: 'Assign to Tom' }));
    expect(posts(api)).toEqual([
      {
        items: [
          { runId: 8, expectedTesterId: null, expectedDueDate: free.dueDate, testerId: tom.id },
        ],
      },
    ]);
    // Nothing is left without a tester, and the row is still there.
    expect(await screen.findByText('Just assigned')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'KR_02' })).toBeInTheDocument();
    const undoAll = await screen.findByRole('button', { name: 'Undo all 1' });
    await waitFor(() => expect(undoAll).toHaveFocus());
    expect(screen.getByRole('status')).toHaveTextContent('Assigned 1 run to Tom (Remote control)');
    await user.click(screen.getByRole('button', { name: 'Undo KR_02' }));
    await waitFor(() => expect(posts(api)).toHaveLength(2));
    expect(posts(api)[1]).toEqual({
      undo: true,
      items: [
        {
          runId: 8,
          expectedTesterId: tom.id,
          expectedDueDate: free.dueDate,
          testerId: null,
          dueDate: free.dueDate,
        },
      ],
    });
    expect(await screen.findByRole('button', { name: 'Assign KR_02' })).toBeInTheDocument();
  });

  it('undoes the latest hand-out with Ctrl+Z', async () => {
    const api = server();
    const { user } = open();
    await user.click(await title());
    await user.click(within(await panel()).getByRole('button', { name: 'Assign to Ann' }));
    await screen.findByRole('button', { name: 'Undo all 1' });
    // A Thai layout gives another letter for the same physical key.
    fireEvent.keyDown(window, { key: 'ผ', code: 'KeyZ', ctrlKey: true });
    await waitFor(() => expect(posts(api)).toHaveLength(2));
    expect(posts(api)[1]!.undo).toBe(true);
  });

  it('takes a run somebody has only with the second choice', async () => {
    openUrl('/projects/3/team');
    const api = server();
    const { user } = open();
    await user.click(
      await screen.findByRole('checkbox', { name: 'Tick the runs of Remote control' }),
    );
    const assign = await panel();
    expect(assign).toHaveTextContent('Assign 1 run');
    await user.click(within(assign).getByRole('button', { name: 'Include 1 run somebody has' }));
    expect(assign).toHaveTextContent('Assign 2 runs');
    // Folded: no run was read for it.
    expect(api.find('GET', '/projects/3/team/runs')).toHaveLength(0);
  });

  it('names a refused run with its tester now, and offers Undo for the others only', async () => {
    openUrl('/projects/3/team');
    server({
      'POST /projects/3/team/assign-runs': {
        results: [
          { runId: 8, outcome: 'given', testerId: tom.id, dueDate: null },
          { runId: 7, outcome: 'changed_by_other', testerId: ann.id, dueDate: null },
        ],
      },
    });
    const { user } = open();
    await user.click(await title());
    const assign = await panel();
    await user.click(within(assign).getByRole('button', { name: 'Include 1 run somebody has' }));
    await user.click(within(assign).getByRole('button', { name: 'Assign to Tom' }));
    expect(
      await screen.findAllByText(/Somebody else changed it first \(now with Ann\)/),
    ).not.toHaveLength(0);
    expect(screen.getByRole('button', { name: 'Undo all 1' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Assign runs' })).toBeNull();
  });

  it('says why a run of a former tester ends without one after Undo', async () => {
    openUrl('/projects/3/team');
    server({
      'POST /projects/3/team/assign-runs': ({ body }: Call) => {
        const { items, undo } = body as TeamAssignRunsInput;
        return {
          results: items.map((item) => ({
            runId: item.runId,
            outcome: undo ? 'tester_gone' : 'given',
            testerId: undo ? null : item.testerId,
            dueDate: null,
          })),
        };
      },
    });
    const { user } = open();
    await user.click(await title());
    await user.click(within(await panel()).getByRole('button', { name: 'Assign to Tom' }));
    await user.click(await screen.findByRole('button', { name: 'Undo all 1' }));
    expect(
      await screen.findByText(/The former tester left the project/, { selector: 'li' }),
    ).toBeInTheDocument();
  });

  it('after an Undo, names only what the Undo left', async () => {
    openUrl('/projects/3/team');
    server({
      'POST /projects/3/team/assign-runs': ({ body }: Call) => {
        const { items, undo } = body as TeamAssignRunsInput;
        return {
          results: items.map((item) => ({
            runId: item.runId,
            outcome: !undo && item.runId === 7 ? 'changed_by_other' : 'given',
            testerId: !undo && item.runId === 7 ? ann.id : item.testerId,
            dueDate: null,
          })),
        };
      },
    });
    const { user } = open();
    await user.click(await title());
    const assign = await panel();
    await user.click(within(assign).getByRole('button', { name: 'Include 1 run somebody has' }));
    await user.click(within(assign).getByRole('button', { name: 'Assign to Tom' }));
    await user.click(await screen.findByRole('button', { name: 'Undo all 1' }));
    expect(await screen.findAllByText('Put back 1 of 1 run')).not.toHaveLength(0);
    expect(
      screen.queryByText(/Somebody else changed it first \(now with Ann\)/, { selector: 'li' }),
    ).toBeNull();
  });

  it('keeps the ticks when the request fails, and sends the same request again', async () => {
    let online = false;
    const api = server({
      'POST /projects/3/team/assign-runs': ({ body }: Call) => {
        if (!online) throw new TypeError('Failed to fetch');
        return {
          results: (body as TeamAssignRunsInput).items.map((i) => ({
            runId: i.runId,
            outcome: 'given',
            testerId: i.testerId,
            dueDate: null,
            unchanged: true,
          })),
        };
      },
    });
    const { user } = open();
    await user.click(await title());
    await user.click(within(await panel()).getByRole('button', { name: 'Assign to Tom' }));
    expect(
      await screen.findAllByText('No answer for 1 run. Try again to send them.'),
    ).not.toHaveLength(0);
    expect(screen.getByRole('region', { name: 'Assign runs' })).toHaveTextContent('Assign 1 run');
    online = true;
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    // The first try had arrived: it is still this person's to undo.
    expect(await screen.findByRole('button', { name: 'Undo all 1' })).toBeInTheDocument();
    expect(posts(api)).toHaveLength(2);
    expect(posts(api)[1]).toEqual(posts(api)[0]);
  });

  it('sends more runs than one request takes in parts', async () => {
    openUrl('/projects/3/team');
    const api = server();
    const { user, queryClient: client } = open();
    await waitFor(() => expect(client.getQueryData(['options'])).toBeDefined());
    client.setQueryData(['options'], (o: { team: { assignMaxRuns: number } }) => ({
      ...o,
      team: { assignMaxRuns: 1 },
    }));
    await user.click(await title());
    const assign = await panel();
    await user.click(within(assign).getByRole('button', { name: 'Include 1 run somebody has' }));
    await user.click(within(assign).getByRole('button', { name: 'Assign to Ann' }));
    expect(await screen.findByRole('button', { name: 'Undo all 2' })).toBeInTheDocument();
    expect(posts(api).map((p) => p.items.length)).toEqual([1, 1]);
  });

  it('works by keyboard: rows, fold, tick, G, Enter and Esc', async () => {
    openUrl('/projects/3/team');
    const api = server();
    const { user } = open();
    const topicRow = () =>
      screen
        .getByRole('checkbox', { name: 'Tick the runs of Remote control' })
        .closest('[data-row]') as HTMLElement;
    await screen.findByRole('rowgroup', { name: 'Remote control' });
    topicRow().focus();
    await user.keyboard('{ArrowRight}');
    expect(topicRow()).toHaveAttribute('aria-expanded', 'true');
    await user.keyboard('{ArrowDown} ');
    await panel();
    await user.keyboard('g');
    const find = screen.getByRole('textbox', { name: 'Find person' });
    await waitFor(() => expect(find).toHaveFocus());
    await user.keyboard('{Escape}');
    expect((document.activeElement as HTMLElement).matches('[data-row]')).toBe(true);
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('region', { name: 'Assign runs' })).toBeNull();
    await user.keyboard(' ');
    await panel();
    await user.keyboard('g');
    await waitFor(() => expect(screen.getByRole('textbox', { name: 'Find person' })).toHaveFocus());
    await user.keyboard('{ArrowDown}{Enter}');
    await waitFor(() => expect(posts(api)).toHaveLength(1));
  });

  it('asks in a sheet below the width of the panel', async () => {
    setWidth(390);
    const api = server();
    const { user } = open();
    await user.click(await title());
    await user.click(await screen.findByRole('button', { name: 'Choose person' }));
    const sheet = await screen.findByRole('dialog');
    expect(within(sheet).queryByRole('list', { name: 'Chosen runs' })).toBeNull();
    await user.click(within(sheet).getByRole('button', { name: 'Assign to Tom' }));
    expect(await screen.findByRole('button', { name: 'Undo all 1' })).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(posts(api)).toHaveLength(1);
  });

  it('shows everybody By person, and opens one with their runs', async () => {
    openUrl('/projects/3/team?by=people');
    const api = server();
    const { user, rerender } = open();
    const table = await screen.findByRole('table', { name: 'Load per person' });
    expect(within(table).getByRole('row', { name: /^Total/ })).toBeInTheDocument();
    await user.click(within(table).getByRole('button', { name: 'Tom' }));
    expect(urlParams()).toEqual({ by: 'people', person: String(tom.id) });
    followUrl();
    rerender(<TeamPage />);
    expect(await screen.findByRole('heading', { name: 'Tom' })).toBeInTheDocument();
    await waitFor(() => {
      const last = api.find('GET', '/projects/3/team/runs').at(-1)!.query;
      expect([last.get('person'), last.get('sort')]).toEqual([String(tom.id), 'due']);
    });
    // One person's view: the title ticks only the runs that person tests.
    await user.click(await title());
    expect(await panel()).toHaveTextContent('Assign 1 run');
  });
});
