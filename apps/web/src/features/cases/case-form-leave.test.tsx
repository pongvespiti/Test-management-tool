import { describe, expect, it, jest } from '@jest/globals';
import type { SuiteDTO, TestCaseDTO } from '@tmt/shared';
import { act, screen, waitFor, within } from '@testing-library/react';
import { useState } from 'react';
import { answer, clickAppLink, pressOutside, question } from '@/test/leave';
import { mockNavigation } from '@/test/navigation';
import { makeProject, renderWithProviders } from '@/test/render';
import { CaseFormDialog } from './case-form';
import { apiError, makeCase, makeSuite, makeTree, mockApi } from './test-utils';

const suite = makeSuite({
  fieldDefs: [
    { key: 'test_id', label: 'Test ID', type: 'text', showInTable: true },
    { key: 'register', label: 'Register', type: 'select', options: ['1'], showInTable: false },
  ],
});

function open({
  testCase = null,
  inSuite = suite,
  handlers = {},
}: {
  testCase?: TestCaseDTO | null;
  inSuite?: SuiteDTO;
  handlers?: Record<string, unknown>;
} = {}) {
  mockApi({ 'GET /projects/3/tags': [], 'GET /projects/3/shared-steps': [], ...handlers });
  const onClose = jest.fn<(saved?: TestCaseDTO) => void>();
  function Harness() {
    const [shown, setShown] = useState(true);
    return (
      <CaseFormDialog
        open={shown}
        formKey={1}
        projectId={3}
        suite={inSuite}
        tree={makeTree()}
        testCase={testCase}
        defaultSectionId={11}
        onClose={(saved) => {
          onClose(saved);
          setShown(false);
        }}
      />
    );
  }
  const view = renderWithProviders(<Harness />, { project: makeProject() });
  const dialog = screen.getByRole('dialog');
  return {
    ...view,
    onClose,
    dialog,
    field: (label: string) => within(dialog).getByLabelText(label),
  };
}
type View = ReturnType<typeof open>;

const ways: [string, (view: View) => Promise<unknown>][] = [
  ['Escape', (v) => v.user.keyboard('{Escape}')],
  ['Cancel', (v) => v.user.click(within(v.dialog).getByRole('button', { name: 'Cancel' }))],
  [
    'the close button',
    (v) => v.user.click(within(v.dialog).getByRole('button', { name: 'Close' })),
  ],
];

describe('CaseFormDialog: leaving with typed text', () => {
  it.each(ways)('asks on %s, and keeps the text', async (_name, leave) => {
    const view = open();
    await view.user.type(view.field('Title'), 'Fan speed');
    await leave(view);
    expect(screen.getByRole('alertdialog')).toHaveTextContent('Close without saving?');
    await answer(view.user, 'Keep editing');
    expect(view.field('Title')).toHaveValue('Fan speed');
    expect(view.onClose).not.toHaveBeenCalled();
    await leave(view);
    await answer(view.user, 'Close without saving');
    expect(view.onClose).toHaveBeenCalledTimes(1);
  });

  it('stays open on a press outside, and asks on Back and before a link', async () => {
    const browser = mockNavigation();
    const view = open();
    await view.user.type(view.field('Title'), 'Fan speed');
    await pressOutside(view.user);
    expect(view.onClose).not.toHaveBeenCalled();
    expect(question()).not.toBeInTheDocument();
    act(() => browser.back());
    expect(screen.getByRole('alertdialog')).toHaveTextContent('Close without saving?');
    await answer(view.user, 'Keep editing');
    expect(browser.left).toBe(0);
    clickAppLink();
    expect(screen.getByRole('alertdialog')).toHaveTextContent('Leave this page?');
    await answer(view.user, 'Stay on page');
  });

  it.each(ways)('asks nothing on %s of an untouched new case', async (_name, leave) => {
    const view = open({ inSuite: makeSuite({ ...suite, defaultTemplate: 'steps' }) });
    await leave(view);
    expect(view.onClose).toHaveBeenCalledTimes(1);
    expect(question()).not.toBeInTheDocument();
  });

  it('asks nothing for the stored values of a case, nor on Back', async () => {
    const browser = mockNavigation();
    const view = open({
      testCase: makeCase({
        template: 'steps',
        steps: [{ kind: 'step', action: 'a', expected: 'b' }],
      }),
    });
    act(() => browser.back());
    expect(browser.left).toBe(1);
    await view.user.keyboard('{Escape}');
    expect(view.onClose).toHaveBeenCalledTimes(1);
    expect(question()).not.toBeInTheDocument();
  });

  it('asks nothing when the typed text is taken back', async () => {
    const view = open({ testCase: makeCase() });
    await view.user.type(view.field('Title'), 'x');
    await view.user.type(view.field('Title'), '{Backspace}');
    await view.user.type(view.field('Remark'), 'y{Backspace}');
    await view.user.keyboard('{Escape}');
    expect(view.onClose).toHaveBeenCalledTimes(1);
    expect(question()).not.toBeInTheDocument();
  });

  it('asks nothing after the case was saved, also on Back', async () => {
    const browser = mockNavigation();
    const saved = makeCase({ id: 30 });
    const view = open({ handlers: { 'POST /projects/3/suites/1/cases': saved } });
    await view.user.type(view.field('Title'), 'Fan speed');
    await view.user.click(within(view.dialog).getByRole('button', { name: 'Create case' }));
    await waitFor(() => expect(view.onClose).toHaveBeenCalledWith(saved));
    act(() => browser.back());
    clickAppLink();
    expect(browser.left).toBe(1);
    expect(question()).not.toBeInTheDocument();
  });

  it('keeps the text after a failed save and still asks', async () => {
    const view = open({
      handlers: { 'POST /projects/3/suites/1/cases': () => apiError(500, 'INTERNAL') },
    });
    await view.user.type(view.field('Title'), 'Fan speed');
    const create = within(view.dialog).getByRole('button', { name: 'Create case' });
    await view.user.click(create);
    await waitFor(() => expect(create).toBeEnabled());
    await view.user.keyboard('{Escape}');
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
    await answer(view.user, 'Keep editing');
    expect(view.field('Title')).toHaveValue('Fan speed');
    expect(view.onClose).not.toHaveBeenCalled();
  });
});

describe('CaseFormDialog: a tag typed but not added yet', () => {
  const testCase = makeCase({ tags: ['smoke'] });

  it('is typed work: Escape and Back ask, and Keep editing adds it', async () => {
    const browser = mockNavigation();
    const view = open({ testCase });
    await view.user.type(view.field('Tags'), 'wifi');
    act(() => browser.back());
    expect(screen.getByRole('alertdialog')).toHaveTextContent('Close without saving?');
    await answer(view.user, 'Keep editing');
    expect(within(view.dialog).getByText('wifi')).toBeInTheDocument();
    await view.user.type(view.field('Tags'), 'ble');
    await view.user.keyboard('{Escape}');
    expect(screen.getByRole('alertdialog')).toHaveTextContent('Close without saving?');
    await answer(view.user, 'Close without saving');
    expect(view.onClose).toHaveBeenCalledTimes(1);
  });

  it('asks on Escape when it is the only thing typed', async () => {
    const view = open({ testCase });
    await view.user.type(view.field('Tags'), 'wifi');
    await view.user.keyboard('{Escape}');
    expect(screen.getByRole('alertdialog')).toHaveTextContent('Close without saving?');
    expect(view.onClose).not.toHaveBeenCalled();
  });

  it.each([
    ['a tag the case has already', 'Smoke'],
    ['only spaces', '   '],
    ['text taken back', 'w{Backspace}'],
  ])('asks nothing for %s', async (_name, typed) => {
    const view = open({ testCase });
    await view.user.type(view.field('Tags'), typed);
    await view.user.keyboard('{Escape}');
    expect(view.onClose).toHaveBeenCalledTimes(1);
    expect(question()).not.toBeInTheDocument();
  });
});
