import { beforeEach, describe, expect, it } from '@jest/globals';
import type { TopicSummaryDTO } from '@tmt/shared';
import { act, screen, waitFor, within } from '@testing-library/react';
import { apiError, mockApi, openUrl } from '@/features/cases/test-utils';
import { answer, clickAppLink, pressOutside, question } from '@/test/leave';
import { mockRouter } from '@/test/mocks/next-navigation';
import { mockNavigation } from '@/test/navigation';
import { makeProject, renderWithProviders } from '@/test/render';
import { draftReview, makePlan } from './test-fixtures';
import { TopicSummaryBody } from './topic-summary-page';

const PUT = 'PUT /projects/3/plans/7/topic-summary/notes';
const totals = {
  configs: 0,
  checkpoints: 0,
  pass: 0,
  ng: 0,
  na: 0,
  nt: 0,
  open: 0,
  passRate: null,
  judgement: 'pass' as const,
};
const summary: TopicSummaryDTO = {
  topic: 'Unit operation',
  scopes: [{ value: 'Unit operation', number: '1', level: 1 }],
  columns: 'summary',
  groupBy: null,
  groupByOptions: [],
  project: { id: 3, key: 'ACS', name: 'Smart AC' },
  current: {
    plan: { id: 7, docNo: 'TR-7', title: 'Step 1', release: null },
    builds: [],
    commonEnvironment: [],
    totals,
    groups: [],
  },
  reference: null,
  notes: {
    docNo: '',
    devices: '',
    pic: '',
    result: '',
    planRemark: '',
    purpose: 'Confirm the unit operation',
    method: '',
    criteria: '',
    scope: '',
    remarks: '',
    // Texts taken over from an earlier plan are not typed here.
    copiedFrom: { planId: 6, docNo: 'TR-6', title: 'Step 0' },
    updatedAt: null,
    updatedBy: null,
  },
  review: draftReview('Unit operation'),
  generatedAt: '2026-11-22T03:00:00.000Z',
};

async function open(handlers: Record<string, unknown> = {}) {
  openUrl('/projects/3/plans/7/summary');
  mockApi({
    'GET /projects/3/plans': [makePlan()],
    'GET /projects/3/plans/7/topic-summary': summary,
    'GET /projects/3/plans/7/reviews': [],
    'GET /projects/3/comments': [],
    [PUT]: summary.notes,
    ...handlers,
  });
  const view = renderWithProviders(<TopicSummaryBody plan={makePlan()} />, {
    project: makeProject(),
  });
  await view.user.click(await screen.findByRole('button', { name: 'Edit texts' }));
  const dialog = await screen.findByRole('dialog');
  return { ...view, dialog, field: () => within(dialog).getByLabelText('Test method') };
}
type View = Awaited<ReturnType<typeof open>>;
const closed = () => waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

const ways: [string, (view: View) => Promise<unknown>][] = [
  ['Escape', (v) => v.user.keyboard('{Escape}')],
  ['Cancel', (v) => v.user.click(within(v.dialog).getByRole('button', { name: 'Cancel' }))],
  [
    'the close button',
    (v) => v.user.click(within(v.dialog).getByRole('button', { name: 'Close' })),
  ],
  ['a press outside', (v) => pressOutside(v.user)],
];

describe('Summary report texts: leaving with typed text', () => {
  beforeEach(() => window.localStorage.clear());

  it.each(ways)('asks on %s, and keeps the text', async (_name, leave) => {
    const view = await open();
    await view.user.type(view.field(), 'From the app');
    await leave(view);
    expect(screen.getByRole('alertdialog')).toHaveTextContent('Close without saving?');
    await answer(view.user, 'Keep editing');
    expect(view.field()).toHaveValue('From the app');
    await leave(view);
    await answer(view.user, 'Close without saving');
    await closed();
  });

  it.each(ways)('asks nothing on %s when nothing was changed', async (_name, leave) => {
    const view = await open();
    await leave(view);
    await closed();
    expect(question()).not.toBeInTheDocument();
  });

  it('asks nothing when the text is put back', async () => {
    const view = await open();
    await view.user.type(view.field(), 'x{Backspace}');
    await view.user.keyboard('{Escape}');
    await closed();
    expect(question()).not.toBeInTheDocument();
  });

  it('asks on Back and before a link', async () => {
    const browser = mockNavigation();
    const view = await open();
    await view.user.type(view.field(), 'From the app');
    act(() => browser.back());
    expect(screen.getByRole('alertdialog')).toHaveTextContent('Close without saving?');
    await answer(view.user, 'Keep editing');
    expect(browser.left).toBe(0);
    clickAppLink();
    expect(screen.getByRole('alertdialog')).toHaveTextContent('Leave this page?');
    await answer(view.user, 'Leave page');
    expect(mockRouter.push).toHaveBeenCalledWith('/projects/3/runs');
  });

  it('asks nothing after the texts were saved, also on Back', async () => {
    const browser = mockNavigation();
    const view = await open();
    await view.user.type(view.field(), 'From the app');
    await view.user.click(within(view.dialog).getByRole('button', { name: 'Save texts' }));
    await closed();
    act(() => browser.back());
    expect(browser.left).toBe(1);
    expect(question()).not.toBeInTheDocument();
  });

  it('keeps the text after a failed save and still asks', async () => {
    const view = await open({ [PUT]: () => apiError(500, 'INTERNAL') });
    await view.user.type(view.field(), 'From the app');
    const save = within(view.dialog).getByRole('button', { name: 'Save texts' });
    await view.user.click(save);
    await waitFor(() => expect(save).toBeEnabled());
    await view.user.keyboard('{Escape}');
    await answer(view.user, 'Keep editing');
    expect(view.field()).toHaveValue('From the app');
  });
});
