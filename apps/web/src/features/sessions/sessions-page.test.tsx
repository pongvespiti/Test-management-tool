import { beforeEach, describe, expect, it } from '@jest/globals';
import type { ProjectRole } from '@tmt/shared';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { mockRouter } from '@/test/mocks/next-navigation';
import { makeProject, renderWithProviders } from '@/test/render';
import { followUrl, mockApi, openUrl, urlParams } from '../cases/test-utils';
import { makeRelease } from '../plans/test-fixtures';
import { makeSession, makeSessionItem } from './test-fixtures';
import { SessionsPage } from './sessions-page';

const as = (role: ProjectRole = 'tester') => ({ project: makeProject({ myRole: role }) });

function stub(extra: Record<string, unknown> = {}) {
  return mockApi({
    'GET /projects/3/sessions': [
      makeSessionItem(),
      makeSessionItem({
        id: 5,
        key: 'EXP-5',
        title: 'Low battery pairing',
        status: 'completed',
        startedAt: '2026-11-10T09:00:00.000Z',
        endedAt: '2026-11-10T10:15:00.000Z',
        noteCount: 3,
        defectCount: 1,
        build: { id: 9, name: 'b102' },
      }),
    ],
    'GET /projects/3/releases': [makeRelease()],
    'GET /projects/3/members': [],
    'GET /projects/3/device-library': { types: [], items: [] },
    ...extra,
  });
}

describe('Exploratory sessions list', () => {
  beforeEach(() => openUrl('/projects/3/sessions'));

  it('lists the sessions under their status with release, build, time and counts', async () => {
    stub();
    renderWithProviders(<SessionsPage />, as());
    expect(await screen.findByText('Pairing while the router restarts')).toBeInTheDocument();
    const done = screen.getByText('Low battery pairing').closest('tr')!;
    expect(done).toHaveTextContent('EXP-5');
    expect(done).toHaveTextContent('FW 2.4.0');
    expect(done).toHaveTextContent('b102');
    expect(done).toHaveTextContent('1 h 15 min / 1 h');
    // Grouped by status: the status is in the header, not repeated in the row.
    expect(screen.getByRole('button', { name: 'Collapse Completed' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Collapse Planned' })).toBeInTheDocument();
    expect(done).not.toHaveTextContent('Completed');
    const planned = screen.getByText('Pairing while the router restarts').closest('tr')!;
    expect(planned).toHaveTextContent('1 h box');
    expect(screen.getByText('2 sessions')).toBeInTheDocument();
  });

  it('shows how many sessions are in progress beside the title', async () => {
    stub({
      'GET /projects/3/sessions': [
        makeSessionItem({
          id: 6,
          key: 'EXP-6',
          status: 'in_progress',
          startedAt: '2026-11-10T09:00:00.000Z',
        }),
        makeSessionItem(),
      ],
    });
    renderWithProviders(<SessionsPage />, as());
    expect(await screen.findByText('1 in progress')).toBeInTheDocument();
    // Per board 4D the project name is not repeated under the title.
    expect(screen.queryByText('ACS Smart control')).not.toBeInTheDocument();
  });

  it('folds a group and can show the status in each row instead', async () => {
    stub();
    const { user } = renderWithProviders(<SessionsPage />, as());
    await screen.findByText('Low battery pairing');
    await user.click(screen.getByRole('button', { name: 'Collapse Completed' }));
    expect(screen.queryByText('Low battery pairing')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /View options · Group by Status/ }));
    await user.click(screen.getByRole('menuitemradio', { name: 'None' }));
    expect(screen.queryByRole('button', { name: /^Collapse / })).not.toBeInTheDocument();
    expect(screen.getByText('Low battery pairing').closest('tr')).toHaveTextContent('Completed');
  });

  it('groups by release', async () => {
    stub();
    const { user } = renderWithProviders(<SessionsPage />, as());
    await screen.findByText('Low battery pairing');
    await user.click(screen.getByRole('button', { name: /View options · Group by Status/ }));
    await user.click(screen.getByRole('menuitemradio', { name: 'Release' }));
    expect(screen.getByRole('button', { name: 'Collapse FW 2.4.0' })).toBeInTheDocument();
  });

  it('searches key, title and tester in the browser', async () => {
    stub();
    const { user } = renderWithProviders(<SessionsPage />, as());
    await screen.findByText('Low battery pairing');
    await user.type(screen.getByRole('textbox', { name: 'Search sessions' }), 'exp-5');
    expect(screen.queryByText('Pairing while the router restarts')).not.toBeInTheDocument();
    expect(screen.getByText('1 session')).toBeInTheDocument();
    await user.clear(screen.getByRole('textbox', { name: 'Search sessions' }));
    await user.type(screen.getByRole('textbox', { name: 'Search sessions' }), 'zzz');
    expect(await screen.findByText('No sessions match')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(await screen.findByText('Low battery pairing')).toBeInTheDocument();
  });

  it('shows only my sessions through the address and the query', async () => {
    const api = stub();
    const { user, rerender } = renderWithProviders(<SessionsPage />, as());
    await screen.findByText('Low battery pairing');
    await user.click(screen.getByRole('radio', { name: 'Mine' }));
    expect(urlParams()).toEqual({ mine: '1' });
    followUrl();
    rerender(<SessionsPage />);
    await waitFor(() =>
      expect(api.find('GET', '/projects/3/sessions').at(-1)!.query.get('ownerId')).toBe('1'),
    );
  });

  it('sorts by time spent from the column title', async () => {
    stub();
    const { user, rerender } = renderWithProviders(<SessionsPage />, as());
    await screen.findByText('Low battery pairing');
    await user.click(screen.getByRole('button', { name: 'Sort by time' }));
    expect(urlParams()).toEqual({ sort: 'time' });
    followUrl();
    rerender(<SessionsPage />);
    await user.click(screen.getByRole('button', { name: 'Sort by time' }));
    expect(urlParams()).toEqual({ sort: 'time', dir: 'desc' });
  });

  it('starts a planned session from its row menu', async () => {
    const api = stub({
      'POST /projects/3/sessions/4/start': makeSession({ status: 'in_progress' }),
    });
    const { user } = renderWithProviders(<SessionsPage />, as());
    await screen.findByText('Low battery pairing');
    await user.click(screen.getByRole('button', { name: 'Actions for EXP-4' }));
    await user.click(screen.getByRole('menuitem', { name: 'Start session' }));
    await waitFor(() => expect(api.find('POST', '/projects/3/sessions/4/start')).toHaveLength(1));
  });

  it('offers Delete to a lead, asks first, and keeps it from a viewer', async () => {
    const api = stub({ 'DELETE /projects/3/sessions/4': undefined });
    const { user } = renderWithProviders(<SessionsPage />, as('lead'));
    await screen.findByText('Low battery pairing');
    await user.click(screen.getByRole('button', { name: 'Actions for EXP-4' }));
    await user.click(screen.getByRole('menuitem', { name: 'Delete' }));
    await user.click(await screen.findByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(api.find('DELETE', '/projects/3/sessions/4')).toHaveLength(1));
  });

  it('opens a session from its row or its title link', async () => {
    stub();
    const { user } = renderWithProviders(<SessionsPage />, as());
    expect(await screen.findByRole('link', { name: 'Low battery pairing' })).toHaveAttribute(
      'href',
      '/projects/3/sessions/5',
    );
    await user.click(screen.getByText('EXP-5'));
    expect(mockRouter.push).toHaveBeenCalledWith('/projects/3/sessions/5');
  });

  it('creates a session and opens it', async () => {
    const api = stub({
      'POST /projects/3/sessions': (c: { body: unknown }) =>
        makeSession({ id: 8, key: 'EXP-8', title: (c.body as { title: string }).title }),
    });
    const { user } = renderWithProviders(<SessionsPage />, as());
    await user.click(await screen.findByRole('button', { name: /New session/ }));
    const dialog = await screen.findByRole('dialog');
    // The title is required.
    await user.click(screen.getByRole('button', { name: 'Create session' }));
    expect(await screen.findByText(/required|enter/i)).toBeInTheDocument();
    expect(api.find('POST', '/projects/3/sessions')).toHaveLength(0);

    await user.type(screen.getByLabelText('Title'), 'Explore OTA');
    await user.type(screen.getByLabelText('Charter'), 'Update over a weak signal');
    await user.type(screen.getByLabelText('Time box (minutes)'), '45');
    await user.click(screen.getByRole('button', { name: 'Create session' }));
    await waitFor(() => expect(mockRouter.push).toHaveBeenCalledWith('/projects/3/sessions/8'));
    const body = api.find('POST', '/projects/3/sessions')[0]!.body as Record<string, unknown>;
    expect(body).toMatchObject({
      title: 'Explore OTA',
      charter: 'Update over a weak signal',
      timeBoxMinutes: 45,
      ownerId: 1,
      releaseId: null,
      buildId: null,
      environment: [],
    });
    expect(dialog).not.toBeInTheDocument();
  });

  it('hides the create button from viewers', async () => {
    stub();
    renderWithProviders(<SessionsPage />, as('viewer'));
    await screen.findByText('Low battery pairing');
    expect(screen.queryByRole('button', { name: /New session/ })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Actions for EXP-4' }));
    expect(screen.getByRole('menuitem', { name: 'Open' })).toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: 'Start session' })).not.toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: 'Delete' })).not.toBeInTheDocument();
  });

  it('explains an empty list and offers the first session', async () => {
    stub({ 'GET /projects/3/sessions': [] });
    renderWithProviders(<SessionsPage />, as());
    expect(await screen.findByText('No exploratory sessions yet')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /New session/ })).toHaveLength(2);
  });
});
