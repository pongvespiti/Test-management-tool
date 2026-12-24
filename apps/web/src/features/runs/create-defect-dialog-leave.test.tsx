import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { answer, clickAppLink, pressOutside, question } from '@/test/leave';
import { mockRouter } from '@/test/mocks/next-navigation';
import { mockNavigation } from '@/test/navigation';
import { apiError, type ApiCall } from '../cases/test-utils';
import { wideScreen } from './run-test-setup';
import { evidence, ng, open, reference } from './step-log-defect-setup';
import { makeAttachment, makeDefect } from './test-fixtures';

async function openForm(handlers: Record<string, unknown> = {}) {
  const added = makeAttachment({ id: 'new1', entityId: 105, stepIndex: 1, fileName: 'new.png' });
  const view = open(ng(), 'tester', {
    'GET /projects/3/attachments': (c: ApiCall) =>
      c.query.get('entityType') === 'test_case' ? [reference] : [evidence],
    'POST /upload/projects/3/attachments': added,
    'DELETE /projects/3/attachments/new1': undefined,
    ...handlers,
  });
  await view.user.click(await screen.findByRole('button', { name: 'Log defect 2' }));
  const dialog = await screen.findByRole('dialog', { name: 'New defect' });
  await within(dialog).findByText(/Attachments \(\d+ selected\)/);
  return { ...view, dialog };
}
type View = Awaited<ReturnType<typeof openForm>>;

async function addFile(view: View) {
  const input = within(view.dialog).getByLabelText('Add file', { selector: 'input' });
  fireEvent.change(input, {
    target: { files: [new File(['x'], 'new.png', { type: 'image/png' })] },
  });
  await waitFor(() =>
    expect(view.api.find('POST', '/upload/projects/3/attachments')).toHaveLength(1),
  );
  // The upload has finished once the file shows as evidence of the step.
  await act(async () => {});
}
const typeText = (view: View) =>
  view.user.type(within(view.dialog).getByLabelText('Description'), 'No sound');
const closed = () =>
  waitFor(() =>
    expect(screen.queryByRole('dialog', { name: 'New defect' })).not.toBeInTheDocument(),
  );
const deletes = (view: View) => view.api.find('DELETE', '/projects/3/attachments/new1');

const ways: [string, (view: View) => Promise<unknown>][] = [
  ['Escape', (v) => v.user.keyboard('{Escape}')],
  ['Cancel', (v) => v.user.click(within(v.dialog).getByRole('button', { name: 'Cancel' }))],
  [
    'the close button',
    (v) => v.user.click(within(v.dialog).getByRole('button', { name: 'Close' })),
  ],
];

describe('New defect from a run case: leaving', () => {
  beforeEach(() => wideScreen());
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it.each(ways)('asks once on %s when text was typed', async (_name, leave) => {
    const view = await openForm();
    await typeText(view);
    await leave(view);
    expect(screen.getAllByRole('alertdialog')).toHaveLength(1);
    expect(screen.getByRole('alertdialog')).toHaveTextContent('Close without saving?');
    await answer(view.user, 'Keep editing');
    await leave(view);
    await answer(view.user, 'Close without saving');
    await closed();
  });

  it.each(ways)('asks nothing on %s with the prefilled values only', async (_name, leave) => {
    const view = await openForm();
    await leave(view);
    await closed();
    expect(question()).not.toBeInTheDocument();
  });

  it.each(ways)('asks one question on %s for typed text and an added file', async (_n, leave) => {
    const view = await openForm();
    await typeText(view);
    await addFile(view);
    await leave(view);
    expect(screen.getAllByRole('alertdialog')).toHaveLength(1);
    const ask = screen.getByRole('alertdialog');
    expect(ask).toHaveTextContent('Keep 1 file as evidence of Step 2?');
    expect(ask).toHaveTextContent('The defect is not created and what you typed will be lost.');
    // Enter straight after Escape must not take the typed text with it.
    expect(within(ask).getByRole('button', { name: 'Keep editing' })).toHaveFocus();
    await answer(view.user, 'Keep editing');
    expect(within(view.dialog).getByLabelText('Description')).toHaveValue('No sound');
    expect(deletes(view)).toHaveLength(0);
    await leave(view);
    await answer(view.user, 'Remove');
    await closed();
    expect(deletes(view)).toHaveLength(1);
    expect(question()).not.toBeInTheDocument();
  });

  it('returns to the field that was typed in after Keep editing', async () => {
    const view = await openForm();
    await typeText(view);
    await addFile(view);
    await view.user.keyboard('{Escape}');
    await answer(view.user, 'Keep editing');
    await waitFor(() => expect(within(view.dialog).getByLabelText('Description')).toHaveFocus());
  });

  it('asks only about the file when nothing was typed', async () => {
    const view = await openForm();
    await addFile(view);
    await view.user.keyboard('{Escape}');
    const ask = screen.getByRole('alertdialog');
    expect(ask).not.toHaveTextContent('what you typed');
    expect(within(ask).queryByRole('button', { name: 'Keep editing' })).not.toBeInTheDocument();
    await answer(view.user, 'Keep');
    await closed();
  });

  it('stays open on a press outside and takes Back as Cancel', async () => {
    const browser = mockNavigation();
    const view = await openForm();
    await typeText(view);
    await pressOutside(view.user);
    expect(question()).not.toBeInTheDocument();
    act(() => browser.back());
    expect(screen.getByRole('alertdialog')).toHaveTextContent('Close without saving?');
    await answer(view.user, 'Keep editing');
    expect(browser.left).toBe(0);
  });

  it('asks the one question about files on Back', async () => {
    const browser = mockNavigation();
    const view = await openForm();
    await addFile(view);
    act(() => browser.back());
    expect(screen.getAllByRole('alertdialog')).toHaveLength(1);
    expect(screen.getByRole('alertdialog')).toHaveTextContent('Keep 1 file');
    await answer(view.user, 'Keep');
    await closed();
    expect(browser.left).toBe(0);
  });

  it('says before a link what is lost and what stays', async () => {
    const view = await openForm();
    await typeText(view);
    await addFile(view);
    clickAppLink();
    expect(screen.getAllByRole('alertdialog')).toHaveLength(1);
    expect(screen.getByRole('alertdialog')).toHaveTextContent(
      'What you typed is not saved and will be lost. The files you added stay as evidence of Step 2.',
    );
    await answer(view.user, 'Leave page');
    expect(mockRouter.push).toHaveBeenCalledWith('/projects/3/runs');
  });

  it('does not claim that text is lost before a link when only a file was added', async () => {
    const view = await openForm();
    await addFile(view);
    clickAppLink();
    const ask = screen.getByRole('alertdialog');
    expect(ask).toHaveTextContent('The files you added stay as evidence of Step 2.');
    expect(ask).not.toHaveTextContent('What you typed');
    await answer(view.user, 'Stay on page');
  });

  it('asks nothing when the typed text is taken back', async () => {
    const view = await openForm();
    await view.user.type(within(view.dialog).getByLabelText('Description'), 'y{Backspace}');
    await view.user.keyboard('{Escape}');
    await closed();
    expect(question()).not.toBeInTheDocument();
  });

  it('asks nothing after the defect was created, also on Back', async () => {
    const browser = mockNavigation();
    const view = await openForm({
      'POST /projects/3/defects': makeDefect({ id: 40, key: 'BUG-40' }),
    });
    await typeText(view);
    await view.user.click(within(view.dialog).getByRole('button', { name: 'Create defect' }));
    await closed();
    act(() => browser.back());
    expect(browser.left).toBe(1);
    expect(question()).not.toBeInTheDocument();
  });

  it('keeps the text after a failed save and still asks', async () => {
    const view = await openForm({ 'POST /projects/3/defects': () => apiError(500, 'INTERNAL') });
    await typeText(view);
    const create = within(view.dialog).getByRole('button', { name: 'Create defect' });
    await view.user.click(create);
    await waitFor(() => expect(create).toBeEnabled());
    await view.user.keyboard('{Escape}');
    await answer(view.user, 'Keep editing');
    expect(within(view.dialog).getByLabelText('Description')).toHaveValue('No sound');
  });
});
