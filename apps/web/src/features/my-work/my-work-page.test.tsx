import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { screen, waitFor, within } from '@testing-library/react';
import { emptyCounts, type MyWorkDTO } from '@tmt/shared';
import {
  apiError,
  followUrl,
  mockApi,
  openUrl,
  paged,
  testOptions,
  urlParams,
} from '@/features/cases/test-utils';
import { makeRun } from '@/features/runs/test-fixtures';
import { makeTopics } from '@/features/topics/test-fixtures';
import { makeProject, renderWithProviders } from '@/test/render';
import { MyWorkPage } from './my-work-page';

function makeMyWork(over: Partial<MyWorkDTO> = {}): MyWorkDTO {
  return {
    user: { id: 5, username: 'tom', displayName: 'Tom' },
    timezone: 'Asia/Bangkok',
    range: 'day',
    from: '2026-10-22',
    to: '2026-10-22',
    assigned: {
      untested: 1,
      ng: 1,
      blocked: 0,
      total: 2,
      remainingEstimateMinutes: 20,
      truncated: false,
      items: [
        {
          runCaseId: 51,
          displayId: 'SY-002',
          code: null,
          title: 'Power off',
          status: 'ng',
          priority: 'high',
          estimateMinutes: 10,
          runId: 3,
          runCode: 'R1',
          planId: 7,
          planDocNo: 'D-1',
          release: { id: 5, name: 'Step 1.1.7' },
          build: { id: 8, name: '1.1.7(2.0.0)' },
          dueDate: '2026-10-30',
          from: { id: 4, username: 'lee', displayName: 'Lee' },
        },
        {
          runCaseId: 50,
          displayId: 'SY-001',
          code: null,
          title: 'Power on',
          status: 'untested',
          priority: 'critical',
          estimateMinutes: 10,
          runId: 3,
          runCode: 'R1',
          planId: 7,
          planDocNo: 'D-1',
          release: null,
          build: null,
          dueDate: null,
          from: null,
        },
      ],
    },
    summary: {
      executed: 2,
      counts: { ...emptyCounts(), ok: 1, ng: 1 },
      elapsedSec: 150,
      waitingSec: 0,
      loggedSec: 0,
      days: [{ date: '2026-10-22', executed: 2, elapsedSec: 150 }],
      groups: [
        {
          release: { id: 5, name: 'Step 1.1.7' },
          build: { id: 8, name: '1.1.7(2.0.0)' },
          executed: 2,
          counts: { ...emptyCounts(), ok: 1, ng: 1 },
          elapsedSec: 150,
        },
      ],
      defects: [{ id: 9, key: 'BUG-4', title: 'Times out', status: 'new', severity: 'major' }],
    },
    ...over,
  };
}

const project = makeProject({ myRole: 'tester' });

describe('MyWorkPage', () => {
  beforeEach(() => {
    openUrl('/projects/3/my-work');
  });

  it('lists what is waiting, linking each case to its run', async () => {
    mockApi({ 'GET /projects/3/my-work': makeMyWork() });
    renderWithProviders(<MyWorkPage />, { project });
    const waiting = await screen.findByRole('region', { name: 'Waiting for me' });
    const ng = within(waiting).getByRole('row', { name: /SY-002/ });
    expect(within(ng).getByRole('link', { name: 'Power off' })).toHaveAttribute(
      'href',
      '/projects/3/runs/3?case=51',
    );
    expect(ng).toHaveTextContent('1.1.7(2.0.0)');
    expect(waiting).toHaveTextContent('1 NG · 0 blocked · 1 untested · about 20m left');
  });

  it('summarises the period by release and build, with time and reported defects', async () => {
    mockApi({ 'GET /projects/3/my-work': makeMyWork() });
    renderWithProviders(<MyWorkPage />, { project });
    const byBuild = await screen.findByRole('region', { name: 'Results by release and build' });
    expect(within(byBuild).getByRole('row', { name: /1\.1\.7\(2\.0\.0\)/ })).toHaveTextContent(
      '3m',
    );
    expect(await screen.findByText('Thu, Oct 22, 2026')).toBeInTheDocument();
    const defects = screen.getByRole('region', { name: 'Defects I reported' });
    expect(within(defects).getByRole('link', { name: 'Times out' })).toHaveAttribute(
      'href',
      '/projects/3/defects/9',
    );
  });

  it('shows empty states when nothing waits and nothing was recorded', async () => {
    const empty = makeMyWork();
    mockApi({
      'GET /projects/3/my-work': makeMyWork({
        assigned: { ...empty.assigned, untested: 0, ng: 0, total: 0, items: [] },
        summary: { ...empty.summary, executed: 0, counts: emptyCounts(), groups: [], defects: [] },
      }),
    });
    renderWithProviders(<MyWorkPage />, { project });
    expect(await screen.findByText('Nothing is waiting for you')).toBeInTheDocument();
    expect(screen.getByText('No results recorded in this period')).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Defects I reported' })).not.toBeInTheDocument();
  });

  it('offers only the period lengths the server lists', async () => {
    mockApi({
      'GET /options': { ...testOptions(), myWorkRanges: ['week'] },
      'GET /projects/3/my-work': makeMyWork(),
    });
    renderWithProviders(<MyWorkPage />, { project });
    expect(await screen.findByRole('radio', { name: 'Week' })).toBeInTheDocument();
    expect(screen.queryByRole('radio', { name: 'Day' })).not.toBeInTheDocument();
  });

  it('switches to the week and pages through periods using the URL', async () => {
    const api = mockApi({
      'GET /projects/3/my-work': (c: { query: URLSearchParams }) =>
        c.query.get('range') === 'week'
          ? makeMyWork({ range: 'week', from: '2026-10-19', to: '2026-10-25' })
          : makeMyWork(),
    });
    const { user, rerender } = renderWithProviders(<MyWorkPage />, { project });
    await user.click(await screen.findByRole('radio', { name: 'Week' }));
    expect(urlParams()).toEqual({ range: 'week', date: '2026-10-22' });
    followUrl();
    rerender(<MyWorkPage />);
    expect(await screen.findByText('Oct 19 – Oct 25, 2026')).toBeInTheDocument();
    expect(await screen.findByRole('region', { name: 'By day' })).toBeInTheDocument();
    expect(api.find('GET', '/projects/3/my-work').at(-1)!.query.get('range')).toBe('week');

    await user.click(screen.getByRole('button', { name: 'Previous week' }));
    expect(urlParams()).toEqual({ range: 'week', date: '2026-10-12' });
    followUrl();
    rerender(<MyWorkPage />);
    await waitFor(() =>
      expect(api.find('GET', '/projects/3/my-work').at(-1)!.query.get('date')).toBe('2026-10-12'),
    );

    await user.click(screen.getByRole('button', { name: 'Today' }));
    expect(urlParams()).toEqual({ range: 'week' });
  });

  it('groups the waiting cases by result and folds a group', async () => {
    mockApi({ 'GET /projects/3/my-work': makeMyWork() });
    const { user } = renderWithProviders(<MyWorkPage />, { project });
    const waiting = await screen.findByRole('region', { name: 'Waiting for me' });
    const ng = within(waiting).getByRole('button', { name: /^NG, 1 cases?/ });
    const untested = within(waiting).getByRole('button', { name: /^Untested, 1 cases?/ });
    expect(ng).toBeInTheDocument();
    expect(within(waiting).getByRole('row', { name: /SY-001/ })).toBeInTheDocument();
    await user.click(untested);
    expect(within(waiting).queryByRole('row', { name: /SY-001/ })).not.toBeInTheDocument();
    expect(within(waiting).getByRole('row', { name: /SY-002/ })).toBeInTheDocument();
  });

  it('shows due date and who sent the run, and lets the view menu hide columns', async () => {
    mockApi({ 'GET /projects/3/my-work': makeMyWork() });
    const { user } = renderWithProviders(<MyWorkPage />, { project });
    const waiting = await screen.findByRole('region', { name: 'Waiting for me' });
    const ng = within(waiting).getByRole('row', { name: /SY-002/ });
    expect(ng).toHaveTextContent(/Oct 30(, 2026)?/);
    expect(within(waiting).getByRole('columnheader', { name: 'Due' })).toBeInTheDocument();
    await user.click(within(waiting).getByRole('button', { name: 'View' }));
    await user.click(await screen.findByRole('menuitemcheckbox', { name: 'Due' }));
    expect(within(waiting).queryByRole('columnheader', { name: 'Due' })).not.toBeInTheDocument();
  });

  it('filters the waiting cases by text and says so when nothing matches', async () => {
    mockApi({ 'GET /projects/3/my-work': makeMyWork() });
    const { user } = renderWithProviders(<MyWorkPage />, { project });
    const waiting = await screen.findByRole('region', { name: 'Waiting for me' });
    const filter = within(waiting).getByRole('textbox', { name: 'Filter cases' });
    await user.type(filter, 'power off');
    expect(within(waiting).queryByRole('row', { name: /SY-001/ })).not.toBeInTheDocument();
    expect(within(waiting).getByRole('row', { name: /SY-002/ })).toBeInTheDocument();
    await user.clear(filter);
    await user.type(filter, 'zzz');
    expect(await within(waiting).findByText('No case matches')).toBeInTheDocument();
  });

  it('pages through whole months', async () => {
    const api = mockApi({
      'GET /projects/3/my-work': (c: { query: URLSearchParams }) =>
        c.query.get('range') === 'month'
          ? makeMyWork({ range: 'month', from: '2026-10-01', to: '2026-10-31' })
          : makeMyWork(),
    });
    openUrl('/projects/3/my-work?range=month&date=2026-10-22');
    const { user, rerender } = renderWithProviders(<MyWorkPage />, { project });
    expect(await screen.findByText('October 2026')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Previous month' }));
    expect(urlParams()).toEqual({ range: 'month', date: '2026-09-01' });
    followUrl();
    rerender(<MyWorkPage />);
    await waitFor(() =>
      expect(api.find('GET', '/projects/3/my-work').at(-1)!.query.get('date')).toBe('2026-09-01'),
    );
  });

  it('adds hands-on, waiting and logged time in the Time spent figure of the compact strip', async () => {
    const base = makeMyWork();
    mockApi({
      'GET /projects/3/my-work': makeMyWork({
        summary: { ...base.summary, elapsedSec: 3600, waitingSec: 600, loggedSec: 1800 },
      }),
    });
    renderWithProviders(<MyWorkPage />, { project });
    const tile = (await screen.findByText('Time spent')).parentElement!;
    // One compact strip (board 2B) instead of three big cards.
    expect(tile.closest('dl')).toHaveTextContent(/Cases tested.*Time spent.*NG found/);
    expect(tile).toHaveTextContent('1h 40m');
    expect(tile).toHaveTextContent('Hands-on 1h');
    expect(tile).toHaveTextContent('Waiting 10m');
    expect(tile).toHaveTextContent('Logged 30m');
  });

  it('logs time on one of my open runs from the Waiting card', async () => {
    const api = mockApi({
      'GET /projects/3/my-work': makeMyWork(),
      'GET /projects/3/runs': paged([
        makeRun({ id: 3, code: 'R1' }),
        makeRun({ id: 4, code: 'R2' }),
      ]),
      'POST /projects/3/runs/4/time-entries': {
        id: 1,
        runId: 4,
        user: null,
        kind: 'other',
        seconds: 600,
        note: null,
        date: '2026-10-22',
        createdAt: '2026-10-22T03:00:00.000Z',
      },
    });
    const { user } = renderWithProviders(<MyWorkPage />, { project });
    await user.click(await screen.findByRole('button', { name: 'Log time' }));
    const dialog = await screen.findByRole('dialog', { name: 'Log time' });
    await user.click(within(dialog).getByRole('button', { name: 'Log time' }));
    expect(
      await within(dialog).findByText('Choose the run this time belongs to'),
    ).toBeInTheDocument();
    await user.click(within(dialog).getByRole('combobox', { name: 'Run' }));
    await user.click(await screen.findByRole('option', { name: /R2/ }));
    await user.click(within(dialog).getByRole('combobox', { name: 'Kind' }));
    await user.click(await screen.findByRole('option', { name: 'Other' }));
    await user.type(within(dialog).getByLabelText('Minutes'), '10');
    await user.click(within(dialog).getByRole('button', { name: 'Log time' }));
    await waitFor(() =>
      expect(api.find('POST', '/projects/3/runs/4/time-entries')).toHaveLength(1),
    );
    expect(api.find('POST', '/projects/3/runs/4/time-entries')[0]!.body).toEqual({
      kind: 'other',
      minutes: 10,
      note: '',
    });
    // Only my own runs of plans that are still open are offered.
    const listed = api.find('GET', '/projects/3/runs')[0]!.query;
    expect(listed.get('planStatus')).toBe('draft,in_progress');
  });

  it('hides Log time from viewers and when looking at another person', async () => {
    mockApi({ 'GET /projects/3/my-work': makeMyWork() });
    const view = renderWithProviders(<MyWorkPage />, {
      project: makeProject({ myRole: 'viewer' }),
    });
    await screen.findByRole('region', { name: 'Waiting for me' });
    expect(screen.queryByRole('button', { name: 'Log time' })).toBeNull();
    view.unmount();
    openUrl('/projects/3/my-work?user=5');
    renderWithProviders(<MyWorkPage />, { project: makeProject({ myRole: 'lead' }) });
    await screen.findByRole('region', { name: /Waiting for/ });
    expect(screen.queryByRole('button', { name: 'Log time' })).toBeNull();
  });

  it('copies the summary as text', async () => {
    mockApi({ 'GET /projects/3/my-work': makeMyWork() });
    Object.defineProperty(window, 'isSecureContext', { value: true, configurable: true });
    const { user } = renderWithProviders(<MyWorkPage />, { project });
    // user-event installs its own clipboard stub when it is set up.
    const writeText = jest.spyOn(navigator.clipboard, 'writeText');
    await user.click(await screen.findByRole('button', { name: /Copy summary/ }));
    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1));
    const text = String(writeText.mock.calls[0]![0]);
    expect(text).toContain('Work summary — Thu, Oct 22, 2026 — Tom');
    expect(text).toContain('Tested 2 cases: 1 OK · 1 NG');
    expect(text).toContain('BUG-4 Times out [Major]');
  });

  it('shows the work of the member named in the URL', async () => {
    openUrl('/projects/3/my-work?user=8');
    const api = mockApi({
      'GET /projects/3/members': [],
      'GET /projects/3/my-work': makeMyWork({
        user: { id: 8, username: 'ann', displayName: 'Ann' },
      }),
    });
    renderWithProviders(<MyWorkPage />, { project: makeProject({ myRole: 'lead' }) });
    expect(await screen.findByRole('region', { name: 'Waiting for Ann' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Defects Ann reported' })).toBeInTheDocument();
    expect(screen.getByText(/work of another member/)).toBeInTheDocument();
    expect(api.find('GET', '/projects/3/my-work').at(-1)!.query.get('userId')).toBe('8');
  });

  it('lists my topics of the release and follows the release chosen in the URL', async () => {
    openUrl('/projects/3/my-work?release=4');
    const api = mockApi({
      'GET /projects/3/my-work': makeMyWork(),
      'GET /projects/3/topics': makeTopics({
        user: { id: 5, username: 'tom', displayName: 'Tom' },
      }),
    });
    renderWithProviders(<MyWorkPage />, { project });
    const mine = await screen.findByRole('region', { name: 'My topics' });
    expect(
      await within(mine).findByRole('region', { name: 'Adapter operation test' }),
    ).toBeVisible();
    const call = api.find('GET', '/projects/3/topics').at(-1)!;
    expect(call.query.get('releaseId')).toBe('4');
    expect(call.query.get('userId')).toBe('5');
    // Testers cannot pick another person.
    expect(screen.queryByLabelText('Person')).not.toBeInTheDocument();
  });

  it('offers a way out of a release that is not there', async () => {
    openUrl('/projects/3/my-work?release=999');
    mockApi({
      'GET /projects/3/my-work': makeMyWork(),
      'GET /projects/3/topics': () => apiError(422, 'BAD_RELEASE'),
    });
    const { user } = renderWithProviders(<MyWorkPage />, { project });
    await user.click(await screen.findByRole('button', { name: 'Show the current release' }));
    expect(urlParams()).toEqual({});
  });

  it('filters my topics by topic and sub-topic and keeps the choices in the URL', async () => {
    openUrl('/projects/3/my-work?topic=Adapter%20operation%20test&suite=2');
    const api = mockApi({
      'GET /projects/3/my-work': makeMyWork(),
      'GET /projects/3/topics': makeTopics({
        user: { id: 5, username: 'tom', displayName: 'Tom' },
      }),
    });
    const { user } = renderWithProviders(<MyWorkPage />, { project });
    const mine = await screen.findByRole('region', { name: 'My topics' });
    await within(mine).findByRole('region', { name: 'Adapter operation test' });
    const call = api.find('GET', '/projects/3/topics').at(-1)!;
    expect(call.query.get('topic')).toBe('Adapter operation test');
    expect(call.query.get('suiteId')).toBe('2');

    await user.click(within(mine).getByRole('combobox', { name: 'Filter by sub-topic' }));
    await user.click(await screen.findByRole('option', { name: 'Adapter Model A' }));
    expect(urlParams()).toMatchObject({ topic: 'Adapter operation test', suite: '1' });
    followUrl();
  });

  it('says so when the filter hides every topic', async () => {
    openUrl('/projects/3/my-work?topic=Nothing');
    mockApi({
      'GET /projects/3/my-work': makeMyWork(),
      'GET /projects/3/topics': makeTopics({ topics: [] }),
    });
    renderWithProviders(<MyWorkPage />, { project });
    expect(await screen.findByText('No topic matches the filter')).toBeInTheDocument();
  });
});
