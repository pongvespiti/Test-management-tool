import { beforeEach, describe, expect, it } from '@jest/globals';
import { act, screen, waitFor, within } from '@testing-library/react';
import { answer, clickAppLink, pressOutside, question } from '@/test/leave';
import { mockRouter, setNavigation } from '@/test/mocks/next-navigation';
import { mockNavigation } from '@/test/navigation';
import { makeProject, renderWithProviders } from '@/test/render';
import { apiError, member, mockApi, openUrl, paged } from '../cases/test-utils';
import { makeDefect, makeDefectItem } from '../runs/test-fixtures';
import { DefectDetailPage } from './defect-detail-page';
import { DefectsPage } from './defects-page';

const shared = {
  'GET /projects/3/integrations': { jira: null },
  'GET /projects/3/members': [member(1, 'Alice Tester', 'tester')],
  'GET /projects/3/releases': [],
  'GET /projects/3/builds': [],
};

async function newDefect(handlers: Record<string, unknown> = {}) {
  openUrl('/projects/3/defects');
  mockApi({
    ...shared,
    'GET /projects/3/defects': paged([makeDefectItem()]),
    'GET /projects/3/defects/facets': {
      status: {},
      severity: {},
      priority: {},
      release: {},
      build: {},
      assignee: {},
      team: {},
      stuck: 0,
    },
    'GET /projects/3/defects/12': makeDefect({ id: 12, key: 'BUG-12' }),
    ...handlers,
  });
  const view = renderWithProviders(<DefectsPage />, { project: makeProject() });
  await view.user.click(await screen.findByRole('button', { name: 'New defect' }));
  const dialog = await screen.findByRole('dialog', { name: 'New defect' });
  return {
    ...view,
    dialog,
    field: (label: string) => within(dialog).getByRole('textbox', { name: label }),
  };
}

async function editDefect(handlers: Record<string, unknown> = {}) {
  setNavigation({
    pathname: '/projects/3/defects/12',
    params: { projectId: '3', defectId: '12' },
  });
  mockApi({
    ...shared,
    'GET /projects/3/defects/12': makeDefect(),
    'GET /projects/3/comments': [],
    'GET /projects/3/activity': [],
    ...handlers,
  });
  const view = renderWithProviders(<DefectDetailPage />, { project: makeProject() });
  await view.user.click(await screen.findByRole('button', { name: 'Edit' }));
  const dialog = await screen.findByRole('dialog', { name: 'Edit BUG-12' });
  return {
    ...view,
    dialog,
    field: (label: string) => within(dialog).getByRole('textbox', { name: label }),
  };
}
type View = Awaited<ReturnType<typeof newDefect>>;
const fail = () => apiError(500, 'INTERNAL');

const closed = () => waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

const ways: [string, (view: View) => Promise<unknown>][] = [
  ['Escape', (v) => v.user.keyboard('{Escape}')],
  ['Cancel', (v) => v.user.click(within(v.dialog).getByRole('button', { name: 'Cancel' }))],
  [
    'the close button',
    (v) => v.user.click(within(v.dialog).getByRole('button', { name: 'Close' })),
  ],
];

describe.each([
  ['New defect', newDefect],
  ['Edit of a defect', editDefect],
])('%s: leaving with typed text', (_name, start) => {
  beforeEach(() => window.localStorage.clear());

  it.each(ways)('asks on %s, and keeps the text', async (_way, leave) => {
    const view = await start();
    await view.user.type(view.field('Actual result'), 'No sound');
    await leave(view);
    expect(screen.getByRole('alertdialog')).toHaveTextContent('Close without saving?');
    await answer(view.user, 'Keep editing');
    expect((view.field('Actual result') as HTMLTextAreaElement).value).toContain('No sound');
    await leave(view);
    await answer(view.user, 'Close without saving');
    await closed();
  });

  it('stays open on a press outside, and asks on Back and before a link', async () => {
    const browser = mockNavigation();
    const view = await start();
    await view.user.type(view.field('Actual result'), 'No sound');
    await pressOutside(view.user);
    expect(question()).not.toBeInTheDocument();
    act(() => browser.back());
    expect(screen.getByRole('alertdialog')).toHaveTextContent('Close without saving?');
    await answer(view.user, 'Keep editing');
    expect(browser.left).toBe(0);
    clickAppLink();
    expect(screen.getByRole('alertdialog')).toHaveTextContent('Leave this page?');
    await answer(view.user, 'Leave page');
    expect(mockRouter.push).toHaveBeenCalledWith('/projects/3/runs');
  });

  it.each(ways)('asks nothing on %s when nothing was typed', async (_way, leave) => {
    const view = await start();
    await leave(view);
    await closed();
    expect(question()).not.toBeInTheDocument();
  });

  it('asks nothing when the typed text is taken back', async () => {
    const view = await start();
    await view.user.type(view.field('Title'), 'x{Backspace}');
    await view.user.type(view.field('Description'), 'y{Backspace}');
    await view.user.keyboard('{Escape}');
    await closed();
    expect(question()).not.toBeInTheDocument();
  });

  it('keeps the text after a failed save and still asks', async () => {
    const view = await start({
      'POST /projects/3/defects': fail,
      'PATCH /projects/3/defects/12': fail,
    });
    await view.user.type(view.field('Title'), 'Timer resets');
    const save = within(view.dialog).getByRole('button', { name: /^(Create defect|Save)$/ });
    await view.user.click(save);
    await waitFor(() => expect(save).toBeEnabled());
    await view.user.keyboard('{Escape}');
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
    await answer(view.user, 'Keep editing');
    expect((view.field('Title') as HTMLInputElement).value).toContain('Timer resets');
  });
});

describe('Defect form after saving', () => {
  it('opens the new defect without a question, also on Back', async () => {
    const browser = mockNavigation();
    const view = await newDefect({
      'POST /projects/3/defects': makeDefect({ id: 30, key: 'BUG-30' }),
    });
    await view.user.type(view.field('Title'), 'Timer resets');
    await view.user.click(within(view.dialog).getByRole('button', { name: 'Create defect' }));
    await waitFor(() => expect(mockRouter.push).toHaveBeenCalledWith('/projects/3/defects/30'));
    act(() => browser.back());
    clickAppLink();
    expect(browser.left).toBe(1);
    expect(question()).not.toBeInTheDocument();
  });

  it('closes the edit without a question, also on Back', async () => {
    const browser = mockNavigation();
    const view = await editDefect({ 'PATCH /projects/3/defects/12': makeDefect() });
    await view.user.type(view.field('Title'), ' again');
    await view.user.click(within(view.dialog).getByRole('button', { name: 'Save' }));
    await closed();
    act(() => browser.back());
    expect(browser.left).toBe(1);
    expect(question()).not.toBeInTheDocument();
  });
});
