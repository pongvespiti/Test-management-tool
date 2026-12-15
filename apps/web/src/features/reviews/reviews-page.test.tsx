import { beforeEach, describe, expect, it } from '@jest/globals';
import { screen, waitFor, within } from '@testing-library/react';
import { makeProject, makeUser, renderWithProviders } from '@/test/render';
import {
  apiError,
  followUrl,
  makeCase,
  makeSuite,
  mockApi,
  openUrl,
  urlParams,
  userRef,
} from '@/features/cases/test-utils';
import { idsBySuite, ReviewsPage } from './reviews-page';

const review = {
  reviewer: null,
  requestedBy: userRef(1, 'Alice Tester'),
  requestedAt: '2026-01-02T00:00:00.000Z',
  reviewedBy: null,
  reviewedAt: null,
  note: 'Updated the steps',
};
const first = makeCase({ status: 'in_review', review });
const second = makeCase({
  id: 10,
  suiteId: 2,
  displayId: 'MB-001',
  code: null,
  title: 'Read register',
  sectionPath: [],
  status: 'in_review',
  review: { ...review, reviewer: userRef(2, 'Bob Lead'), note: null },
});

function handlers(overrides: Record<string, unknown> = {}) {
  return {
    'GET /projects/3/reviews': [first, second],
    'GET /projects/3/suites': [makeSuite(), makeSuite({ id: 2, name: 'Modbus', prefix: 'MB' })],
    ...overrides,
  };
}

describe('ReviewsPage', () => {
  beforeEach(() => openUrl('/projects/3/reviews'));

  it('lists the cases by suite with who asked, who reviews and the case in the side card', async () => {
    const api = mockApi(handlers());
    renderWithProviders(<ReviewsPage />, { project: makeProject({ requireCaseReview: true }) });
    const list = await screen.findByRole('list', { name: 'Cases waiting for review' });
    expect(within(list).getByText('Unit operation test')).toBeInTheDocument();
    expect(within(list).getByText('Modbus')).toBeInTheDocument();
    expect(within(list).getByText('UOT-001 · Power · Alice Tester · Any lead')).toBeInTheDocument();
    expect(within(list).getByText(/MB-001 · Alice Tester · Bob Lead/)).toBeInTheDocument();
    expect(screen.getByText('2 waiting')).toBeInTheDocument();
    expect(screen.getByText('2 cases')).toBeInTheDocument();
    expect(screen.getByText(/Only approved cases become Ready/)).toBeInTheDocument();
    // The oldest request is open in the side card, with a way into the library.
    const aside = screen.getByLabelText('Selected case');
    expect(within(aside).getByText('Power on the unit')).toBeInTheDocument();
    expect(aside).toHaveTextContent('Requested by Alice Tester');
    expect(aside).toHaveTextContent('Updated the steps');
    expect(within(aside).getByRole('link', { name: /Open in the library/ })).toHaveAttribute(
      'href',
      '/projects/3/cases?suite=1&case=9',
    );
    expect(api.find('GET', '/projects/3/reviews')[0]!.query.get('mine')).toBe('false');
    expect(api.find('GET', '/projects/3/suites')[0]!.query.get('includeArchived')).toBe('true');
  });

  it('shows what changed in the newest version of the picked case', async () => {
    mockApi(
      handlers({
        'GET /projects/3/cases/10/versions': [
          {
            version: 3,
            data: { title: 'Read register 4', precondition: 'Unit is on' },
            changedBy: null,
            changedAt: '2026-01-02T00:00:00.000Z',
          },
          {
            version: 2,
            data: { title: 'Read register 3', precondition: 'Unit is on' },
            changedBy: null,
            changedAt: '2026-01-01T00:00:00.000Z',
          },
        ],
      }),
    );
    const { user } = renderWithProviders(<ReviewsPage />, { project: makeProject() });
    await user.click(await screen.findByRole('button', { name: /Read register/ }));
    const aside = screen.getByLabelText('Selected case');
    expect(await within(aside).findByText('Title')).toBeInTheDocument();
    expect(within(aside).getByText('3')).toHaveClass('line-through');
    expect(within(aside).getByText('4')).toHaveClass('bg-success/15');
  });

  const stepsCase = makeCase({
    status: 'in_review',
    review,
    template: 'steps',
    steps: [
      { kind: 'step', action: 'Switch on the unit', expected: 'Cool mode' },
      { kind: 'step', action: 'Press MODE twice', expected: 'Heat' },
      { kind: 'step', action: 'Set swing to Auto', expected: 'Louver moves' },
    ],
  });
  const stepVersions = [
    {
      version: 3,
      data: { title: stepsCase.title, template: 'steps' },
      changedBy: null,
      changedAt: '2026-01-02T00:00:00.000Z',
    },
    {
      version: 2,
      data: {
        title: stepsCase.title,
        template: 'steps',
        steps: [
          { kind: 'step', action: 'Switch on the unit', expected: 'Cool mode' },
          { kind: 'step', action: 'Press MODE once', expected: 'Heat' },
        ],
      },
      changedBy: null,
      changedAt: '2026-01-01T00:00:00.000Z',
    },
  ];

  it('reads the whole case with the changed steps marked, in three ways', async () => {
    mockApi(
      handlers({
        'GET /projects/3/reviews': [stepsCase, second],
        'GET /projects/3/cases/9/versions': stepVersions,
      }),
    );
    const { user } = renderWithProviders(<ReviewsPage />, { project: makeProject() });
    const aside = await screen.findByLabelText('Selected case');
    expect(await within(aside).findByText('2 changes since v2')).toBeInTheDocument();
    // Full case: unchanged line plain, edited and new lines marked.
    expect(within(aside).getByText('Switch on the unit')).toBeInTheDocument();
    expect(within(aside).getByText('once')).toHaveClass('line-through');
    expect(within(aside).getByText('twice')).toHaveClass('bg-success/15');
    expect(within(aside).getByText('Edited')).toBeInTheDocument();
    expect(within(aside).getByText('New')).toBeInTheDocument();
    // Changes only: the unchanged line is gone.
    await user.click(within(aside).getByRole('tab', { name: 'Changes only' }));
    expect(within(aside).queryByText('Switch on the unit')).not.toBeInTheDocument();
    expect(within(aside).getByText('Set swing to Auto')).toBeInTheDocument();
    // Side by side: the older version has its own column.
    await user.click(within(aside).getByRole('tab', { name: 'Side by side' }));
    expect(within(aside).getByRole('columnheader', { name: /^v2 · / })).toBeInTheDocument();
    expect(
      within(aside).getByRole('columnheader', { name: 'Current version' }),
    ).toBeInTheDocument();
  });

  it('expands into the reader, moves with J and approves with the note, then shows the next case', async () => {
    const api = mockApi(
      handlers({
        'GET /projects/3/reviews': [stepsCase, second],
        'GET /projects/3/cases/9/versions': stepVersions,
        'POST /projects/3/cases/9/review': makeCase({ status: 'ready' }),
      }),
    );
    const { user } = renderWithProviders(<ReviewsPage />, {
      project: makeProject(),
      auth: { user: makeUser({ id: 2 }) },
    });
    await user.click(
      await within(await screen.findByLabelText('Selected case')).findByRole('button', {
        name: /Expand/,
      }),
    );
    const reader = await screen.findByRole('dialog', { name: 'Case reviews' });
    expect(within(reader).getByText('Case 1 of 2')).toBeInTheDocument();
    // The Review column lists the changes and compares with the version before.
    const column = within(reader).getByRole('complementary', { name: 'Review' });
    expect(await within(column).findByText('2 changes')).toBeInTheDocument();
    expect(within(column).getByText(/Step 2 edited/)).toHaveTextContent('“once” → “twice”');
    await user.keyboard('j');
    expect(within(reader).getByText('Case 2 of 2')).toBeInTheDocument();
    await user.keyboard('k');
    // The case changed, so the Review column was drawn again.
    const again = within(reader).getByRole('complementary', { name: 'Review' });
    // Sending back needs a note; approving does not.
    await user.click(within(again).getByRole('button', { name: 'Send back with a note' }));
    expect(await within(again).findByText('Say what needs to change')).toBeInTheDocument();
    await user.type(within(again).getByLabelText(/Note to the requester/), 'Check step 2');
    await user.click(within(again).getByRole('button', { name: 'Approve' }));
    await waitFor(() =>
      expect(api.find('POST', '/projects/3/cases/9/review')[0]!.body).toEqual({
        decision: 'approve',
        note: 'Check step 2',
      }),
    );
  });

  it('compares with the newest older version that differs in content, not a status-only one', async () => {
    mockApi(
      handlers({
        'GET /projects/3/reviews': [stepsCase, second],
        'GET /projects/3/cases/9/versions': [
          stepVersions[0],
          // Same content, only the status moved: nothing for a reviewer to read.
          {
            ...stepVersions[0]!,
            version: 2,
            data: { ...stepVersions[0]!.data, steps: stepsCase.steps, status: 'draft' },
          },
          { ...stepVersions[1]!, version: 1 },
        ],
      }),
    );
    renderWithProviders(<ReviewsPage />, { project: makeProject() });
    const aside = await screen.findByLabelText('Selected case');
    expect(await within(aside).findByText('2 changes since v1')).toBeInTheDocument();
  });

  it('shows a text case side by side with the older text on the left', async () => {
    mockApi(
      handlers({
        'GET /projects/3/cases/9/versions': [
          {
            version: 3,
            data: { procedure: 'Press MODE twice' },
            changedBy: null,
            changedAt: '2026-01-02T00:00:00.000Z',
          },
          {
            version: 2,
            data: { procedure: 'Press MODE once' },
            changedBy: null,
            changedAt: '2026-01-01T00:00:00.000Z',
          },
        ],
      }),
    );
    const { user } = renderWithProviders(<ReviewsPage />, { project: makeProject() });
    const aside = await screen.findByLabelText('Selected case');
    await user.click(await within(aside).findByRole('tab', { name: 'Side by side' }));
    expect(await within(aside).findAllByText(/^v2 · /)).toHaveLength(2);
    expect(within(aside).getAllByText('Current version').length).toBeGreaterThan(0);
  });

  it('filters by who the review was asked of, in the browser', async () => {
    const api = mockApi(handlers());
    const { user, rerender } = renderWithProviders(<ReviewsPage />, {
      project: makeProject(),
      auth: { user: makeUser({ id: 2 }) },
    });
    await screen.findByRole('list', { name: 'Cases waiting for review' });
    await user.click(screen.getByRole('radio', { name: /Assigned to me/ }));
    expect(urlParams()).toEqual({ scope: 'mine' });
    followUrl();
    rerender(<ReviewsPage />);
    expect(await screen.findByText('1 case')).toBeInTheDocument();
    expect(screen.queryByText('Power on the unit', { selector: 'span' })).not.toBeInTheDocument();
    expect(screen.getByText('Read register', { selector: 'span' })).toBeInTheDocument();
    // One request for the queue: the scopes are told apart in the page.
    expect(
      api.find('GET', '/projects/3/reviews').every((c) => c.query.get('mine') === 'false'),
    ).toBe(true);
    await user.click(screen.getByRole('radio', { name: /^All/ }));
    expect(urlParams()).toEqual({});
  });

  it('searches the queue by title, ID or note', async () => {
    mockApi(handlers());
    const { user } = renderWithProviders(<ReviewsPage />, { project: makeProject() });
    await screen.findByRole('list', { name: 'Cases waiting for review' });
    await user.type(screen.getByLabelText('Search cases'), 'register');
    expect(screen.getByText('1 case')).toBeInTheDocument();
    expect(screen.queryByText('Power on the unit', { selector: 'span' })).not.toBeInTheDocument();
  });

  it('shows read-only rows to testers', async () => {
    mockApi(handlers());
    renderWithProviders(<ReviewsPage />, { project: makeProject({ myRole: 'tester' }) });
    await screen.findByRole('list', { name: 'Cases waiting for review' });
    expect(screen.queryByRole('button', { name: /^Approve/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Send back with a note' })).not.toBeInTheDocument();
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    expect(screen.getByText(/waiting for a lead’s approval\.$/)).toBeInTheDocument();
  });

  it('approves one case and requests changes on another', async () => {
    const api = mockApi(
      handlers({
        'POST /projects/3/cases/9/review': makeCase({ status: 'ready' }),
        'POST /projects/3/cases/10/review': makeCase({ id: 10, status: 'draft' }),
      }),
    );
    const { user } = renderWithProviders(<ReviewsPage />, { project: makeProject() });
    await user.click(
      within(await screen.findByLabelText('Selected case')).getByRole('button', {
        name: 'Approve',
      }),
    );
    let dialog = await screen.findByRole('dialog', { name: 'Approve test case' });
    expect(within(dialog).getByText('Power on the unit')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Approve' }));
    await waitFor(() => expect(api.find('POST', '/projects/3/cases/9/review')).toHaveLength(1));
    expect(api.find('POST', '/projects/3/cases/9/review')[0]!.body).toEqual({
      decision: 'approve',
      note: '',
    });

    await user.click(screen.getByRole('button', { name: /Read register/ }));
    await user.click(
      within(screen.getByLabelText('Selected case')).getByRole('button', {
        name: 'Send back with a note',
      }),
    );
    dialog = await screen.findByRole('dialog', { name: 'Request changes' });
    await user.type(within(dialog).getByLabelText('What needs to change?'), 'Wrong register');
    await user.click(within(dialog).getByRole('button', { name: 'Request changes' }));
    await waitFor(() => expect(api.find('POST', '/projects/3/cases/10/review')).toHaveLength(1));
    expect(api.find('POST', '/projects/3/cases/10/review')[0]!.body).toEqual({
      decision: 'request_changes',
      note: 'Wrong register',
    });
  });

  it('closes the dialog when the case is no longer in review', async () => {
    mockApi(
      handlers({
        'POST /projects/3/cases/9/review': () =>
          apiError(409, 'INVALID_REVIEW_STATE', 'Not in review'),
      }),
    );
    const { user } = renderWithProviders(<ReviewsPage />, { project: makeProject() });
    await user.click(
      within(await screen.findByLabelText('Selected case')).getByRole('button', {
        name: 'Approve',
      }),
    );
    const dialog = await screen.findByRole('dialog', { name: 'Approve test case' });
    await user.click(within(dialog).getByRole('button', { name: 'Approve' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('approves the selected cases suite by suite', async () => {
    const api = mockApi(
      handlers({
        'POST /projects/3/suites/1/cases/bulk': { affected: 1 },
        'POST /projects/3/suites/2/cases/bulk': { affected: 1 },
      }),
    );
    const { user } = renderWithProviders(<ReviewsPage />, { project: makeProject() });
    await user.click(await screen.findByRole('checkbox', { name: 'Select UOT-001' }));
    // The light-blue bar takes the place of the "Select all" row, with its own tick box.
    const barBox = within(screen.getByRole('region', { name: 'Selected rows' })).getByRole(
      'checkbox',
      { name: 'Select all' },
    );
    expect(barBox).toHaveAttribute('data-state', 'indeterminate');
    await user.click(barBox);
    expect(screen.getByText('2 selected')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Approve selected' }));
    const confirm = await screen.findByRole('alertdialog', { name: 'Approve 2 cases?' });
    await user.click(within(confirm).getByRole('button', { name: 'Approve' }));
    await waitFor(() => expect(screen.queryByText('2 selected')).not.toBeInTheDocument());
    expect(api.find('POST', '/projects/3/suites/1/cases/bulk')[0]!.body).toEqual({
      ids: [9],
      action: 'approve',
    });
    expect(api.find('POST', '/projects/3/suites/2/cases/bulk')[0]!.body).toEqual({
      ids: [10],
      action: 'approve',
    });
  });

  it('sends the selected cases back with one note', async () => {
    const api = mockApi(
      handlers({
        'POST /projects/3/cases/9/review': makeCase({ status: 'draft' }),
        'POST /projects/3/cases/10/review': makeCase({ id: 10, status: 'draft' }),
      }),
    );
    const { user } = renderWithProviders(<ReviewsPage />, { project: makeProject() });
    await user.click(
      await screen.findByRole('checkbox', { name: 'Select all cases in the queue' }),
    );
    await user.click(
      within(screen.getByRole('region', { name: 'Selected rows' })).getByRole('button', {
        name: 'Send back with a note',
      }),
    );
    const dialog = await screen.findByRole('dialog', { name: 'Send back 2 cases with a note' });
    await user.click(within(dialog).getByRole('button', { name: 'Send back with a note' }));
    expect(await within(dialog).findByText('Say what needs to change')).toBeInTheDocument();
    expect(api.find('POST', '/projects/3/cases/9/review')).toHaveLength(0);
    await user.type(within(dialog).getByLabelText('What needs to change?'), 'Use the new template');
    await user.click(within(dialog).getByRole('button', { name: 'Send back with a note' }));
    await waitFor(() => expect(api.find('POST', '/projects/3/cases/10/review')).toHaveLength(1));
    expect(api.find('POST', '/projects/3/cases/9/review')[0]!.body).toEqual({
      decision: 'request_changes',
      note: 'Use the new template',
    });
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('keeps the selection when approving fails and can clear it', async () => {
    const api = mockApi(
      handlers({ 'POST /projects/3/suites/1/cases/bulk': () => apiError(500, 'BOOM') }),
    );
    const { user } = renderWithProviders(<ReviewsPage />, { project: makeProject() });
    await user.click(await screen.findByRole('checkbox', { name: 'Select UOT-001' }));
    await user.click(screen.getByRole('button', { name: 'Approve selected' }));
    await user.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Approve' }),
    );
    await waitFor(() =>
      expect(api.find('POST', '/projects/3/suites/1/cases/bulk')).toHaveLength(1),
    );
    expect(screen.getByText('1 selected')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Clear' }));
    expect(screen.queryByText('1 selected')).not.toBeInTheDocument();
  });

  it('explains an empty queue and a failed load', async () => {
    openUrl('/projects/3/reviews?scope=mine');
    let fail = false;
    mockApi(
      handlers({
        'GET /projects/3/reviews': () => (fail ? apiError(500, 'BOOM', 'Server down') : []),
      }),
    );
    const { unmount } = renderWithProviders(<ReviewsPage />, { project: makeProject() });
    expect(await screen.findByText('No test cases are waiting for review')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Open the test case library' })).toHaveAttribute(
      'href',
      '/projects/3/cases',
    );
    unmount();
    fail = true;
    renderWithProviders(<ReviewsPage />, { project: makeProject() });
    expect(await screen.findByText('Reviews could not be loaded')).toBeInTheDocument();
    expect(screen.getByText('Server down')).toBeInTheDocument();
  });

  it('groups case ids by suite', () => {
    expect([
      ...idsBySuite([
        { id: 1, suiteId: 2 },
        { id: 3, suiteId: 1 },
        { id: 4, suiteId: 2 },
      ]),
    ]).toEqual([
      [2, [1, 4]],
      [1, [3]],
    ]);
  });
});
