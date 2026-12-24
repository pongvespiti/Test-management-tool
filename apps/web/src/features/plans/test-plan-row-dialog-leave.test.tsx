import { describe, expect, it, jest } from '@jest/globals';
import type { TestPlanDocDTO, TestPlanItemDTO } from '@tmt/shared';
import { DEFAULT_PRINT_SETUP } from '@tmt/shared';
import { act, screen, waitFor, within } from '@testing-library/react';
import { useState } from 'react';
import { apiError, mockApi } from '@/features/cases/test-utils';
import { answer, clickAppLink, pressOutside, question } from '@/test/leave';
import { mockRouter } from '@/test/mocks/next-navigation';
import { mockNavigation } from '@/test/navigation';
import { makeProject, renderWithProviders } from '@/test/render';
import { makeRow } from './test-plan-row-test-utils';
import { TestPlanRowDialog } from './test-plan-row-dialog';

const PATCH = 'PATCH /projects/3/plans/7/test-plan/rows/11';
const docOf = (row: TestPlanItemDTO): TestPlanDocDTO => ({
  printSetup: DEFAULT_PRINT_SETUP,
  topics: [{ id: 1, no: '1', name: 'System', rows: [row] }],
  suites: [],
});

function open({
  row = makeRow(),
  handlers = {},
}: { row?: TestPlanItemDTO; handlers?: Record<string, unknown> } = {}) {
  const api = mockApi({
    'GET /projects/3/device-library': { types: [], items: [] },
    'GET /projects/3/plans/7/test-plan': docOf(row),
    [PATCH]: docOf(row),
    ...handlers,
  });
  const onClose = jest.fn<() => void>();
  function Harness() {
    const [shown, setShown] = useState<TestPlanItemDTO | null>(row);
    return (
      <TestPlanRowDialog
        row={shown}
        suites={[
          { id: 1, name: 'Unit operation test', topic: 'System' },
          { id: 2, name: 'App install', topic: 'App' },
        ]}
        planId={7}
        onClose={() => {
          onClose();
          setShown(null);
        }}
        onChanged={(doc) => setShown(doc.topics[0]!.rows[0]!)}
      />
    );
  }
  const view = renderWithProviders(<Harness />, { project: makeProject() });
  const dialog = screen.getByRole('dialog');
  return {
    ...view,
    api,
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
  ['a press outside', (v) => pressOutside(v.user)],
];

describe('TestPlanRowDialog: leaving with typed text', () => {
  it.each(ways)('asks on %s, and keeps the text', async (_name, leave) => {
    const view = open();
    await view.user.type(view.field('Remark'), 'retest');
    await leave(view);
    expect(screen.getByRole('alertdialog')).toHaveTextContent('Close without saving?');
    await answer(view.user, 'Keep editing');
    expect(view.field('Remark')).toHaveValue('retest');
    expect(view.onClose).not.toHaveBeenCalled();
    await leave(view);
    await answer(view.user, 'Close without saving');
    expect(view.onClose).toHaveBeenCalledTimes(1);
  });

  it.each(ways)('asks nothing on %s when nothing was changed', async (_name, leave) => {
    const view = open();
    await leave(view);
    expect(view.onClose).toHaveBeenCalledTimes(1);
    expect(question()).not.toBeInTheDocument();
  });

  it('asks nothing when text and ticks are put back', async () => {
    const view = open({ row: makeRow({ suiteIds: [1, 2] }) });
    await view.user.type(view.field('Remark'), 'x{Backspace}');
    const link = within(view.dialog).getByRole('checkbox', { name: 'Link Unit operation test' });
    await view.user.click(link);
    await view.user.click(link);
    await view.user.keyboard('{Escape}');
    expect(view.onClose).toHaveBeenCalledTimes(1);
    expect(question()).not.toBeInTheDocument();
  });

  it('asks on Back and before a link', async () => {
    const browser = mockNavigation();
    const view = open();
    await view.user.type(view.field('Remark'), 'retest');
    act(() => browser.back());
    expect(screen.getByRole('alertdialog')).toHaveTextContent('Close without saving?');
    await answer(view.user, 'Keep editing');
    expect(browser.left).toBe(0);
    clickAppLink();
    expect(screen.getByRole('alertdialog')).toHaveTextContent('Leave this page?');
    await answer(view.user, 'Leave page');
    expect(mockRouter.push).toHaveBeenCalledWith('/projects/3/runs');
  });

  it('asks nothing after the row was saved, also on Back', async () => {
    const browser = mockNavigation();
    const view = open();
    await view.user.type(view.field('Remark'), 'retest');
    await view.user.click(within(view.dialog).getByRole('button', { name: 'Save row' }));
    await waitFor(() => expect(view.onClose).toHaveBeenCalledTimes(1));
    act(() => browser.back());
    clickAppLink();
    expect(browser.left).toBe(1);
    expect(question()).not.toBeInTheDocument();
  });

  it('keeps the text after a failed save and still asks', async () => {
    const view = open({ handlers: { [PATCH]: () => apiError(500, 'INTERNAL') } });
    await view.user.type(view.field('Remark'), 'retest');
    const save = within(view.dialog).getByRole('button', { name: 'Save row' });
    await view.user.click(save);
    await waitFor(() => expect(save).toBeEnabled());
    await view.user.keyboard('{Escape}');
    await answer(view.user, 'Keep editing');
    expect(view.field('Remark')).toHaveValue('retest');
    expect(view.onClose).not.toHaveBeenCalled();
  });
  it('returns to the field that was typed in after Keep editing', async () => {
    const browser = mockNavigation();
    const view = open();
    const remark = view.field('Remark');
    await view.user.type(remark, 'retest');
    await view.user.keyboard('{Escape}');
    await answer(view.user, 'Keep editing');
    await waitFor(() => expect(remark).toHaveFocus());
    act(() => browser.back());
    await answer(view.user, 'Keep editing');
    await waitFor(() => expect(remark).toHaveFocus());
  });
});

/** Saving the table brings the row back from the server, where someone else may have edited it. */
describe('TestPlanRowDialog: the row is read again while it is open', () => {
  const table = { columns: [{ label: 'Device', typeId: null }], rows: [['ACU-01']] };
  const theirs = docOf(makeRow({ deviceTable: table, remark: 'by someone else' }));
  const saveTableAfter = async (type: (view: View) => Promise<unknown>) => {
    const view = open({ row: makeRow({ deviceTable: table }), handlers: { [PATCH]: theirs } });
    await type(view);
    await view.user.click(within(view.dialog).getByRole('button', { name: 'Edit table…' }));
    const editor = await screen.findByRole('dialog', { name: 'Device under test' });
    await view.user.click(within(editor).getByRole('button', { name: 'Save table' }));
    await editorClosed();
    return view;
  };

  it('shows what is new in untouched fields, and asks nothing about it', async () => {
    const view = await saveTableAfter(async () => {});
    expect(view.field('Remark')).toHaveValue('by someone else');
    await view.user.keyboard('{Escape}');
    expect(view.onClose).toHaveBeenCalledTimes(1);
    expect(question()).not.toBeInTheDocument();
  });

  it('keeps the typed fields, and saving does not take the new values back', async () => {
    const view = await saveTableAfter((v) => v.user.type(v.field('Purpose'), '!'));
    expect(view.field('Purpose')).toHaveValue('Confirm unit operation!');
    await view.user.keyboard('{Escape}');
    await answer(view.user, 'Keep editing');
    await view.user.click(within(view.dialog).getByRole('button', { name: 'Save row' }));
    await waitFor(() => expect(view.onClose).toHaveBeenCalledTimes(1));
    expect(view.api.find('PATCH', '/projects/3/plans/7/test-plan/rows/11')[1]!.body).toMatchObject({
      purpose: 'Confirm unit operation!',
      remark: 'by someone else',
    });
  });
});

const TABLE = { columns: [{ label: 'Device', typeId: null }], rows: [['ACU-01']] };

async function openTable(options: Parameters<typeof open>[0] = {}) {
  const view = open({ row: makeRow({ deviceTable: TABLE }), ...options });
  await view.user.click(within(view.dialog).getByRole('button', { name: 'Edit table…' }));
  const editor = await screen.findByRole('dialog', { name: 'Device under test' });
  return { ...view, editor, cell: () => within(editor).getByLabelText('Row 1 Device') };
}
type TableView = Awaited<ReturnType<typeof openTable>>;
const editorClosed = () =>
  waitFor(() =>
    expect(screen.queryByRole('dialog', { name: 'Device under test' })).not.toBeInTheDocument(),
  );

const tableWays: [string, (view: TableView) => Promise<unknown>][] = [
  ['Escape', (v) => v.user.keyboard('{Escape}')],
  ['Cancel', (v) => v.user.click(within(v.editor).getByRole('button', { name: 'Cancel' }))],
  [
    'the close button',
    (v) => v.user.click(within(v.editor).getByRole('button', { name: 'Close' })),
  ],
  ['a press outside', (v) => pressOutside(v.user)],
];

describe('DeviceTableEditor: leaving with typed cells', () => {
  it.each(tableWays)('asks on %s, and keeps the cells', async (_name, leave) => {
    const view = await openTable();
    await view.user.type(view.cell(), 'x');
    await leave(view);
    expect(screen.getByRole('alertdialog')).toHaveTextContent('Close without saving?');
    await answer(view.user, 'Keep editing');
    expect(view.cell()).toHaveValue('ACU-01x');
    await leave(view);
    await answer(view.user, 'Close without saving');
    await editorClosed();
    // Only the table was closed.
    expect(view.onClose).not.toHaveBeenCalled();
  });

  it.each(tableWays)('asks nothing on %s when nothing was changed', async (_name, leave) => {
    const view = await openTable();
    await leave(view);
    await editorClosed();
    expect(question()).not.toBeInTheDocument();
  });

  it('asks nothing when a cell is put back or an empty row was added', async () => {
    const view = await openTable();
    await view.user.type(view.cell(), 'x{Backspace}');
    const addRow = within(view.editor).getByRole('button', { name: 'Add row' });
    await waitFor(() => expect(addRow).toBeEnabled());
    await view.user.click(addRow);
    await view.user.keyboard('{Escape}');
    await editorClosed();
    expect(question()).not.toBeInTheDocument();
  });

  it('asks one question, about the table, when the row has typed text too', async () => {
    const browser = mockNavigation();
    const view = open({ row: makeRow({ deviceTable: TABLE }) });
    await view.user.type(view.field('Remark'), 'retest');
    await view.user.click(within(view.dialog).getByRole('button', { name: 'Edit table…' }));
    const editor = await screen.findByRole('dialog', { name: 'Device under test' });
    await view.user.type(within(editor).getByLabelText('Row 1 Device'), 'x');
    act(() => browser.back());
    expect(screen.getAllByRole('alertdialog')).toHaveLength(1);
    await answer(view.user, 'Close without saving');
    await editorClosed();
    expect(view.onClose).not.toHaveBeenCalled();
    expect(browser.left).toBe(0);
    expect(view.field('Remark')).toHaveValue('retest');
    clickAppLink();
    expect(screen.getAllByRole('alertdialog')).toHaveLength(1);
    await answer(view.user, 'Stay on page');
  });

  it('opens the next row without the table editor when Back closed the row under it', async () => {
    const browser = mockNavigation();
    const row = makeRow({ deviceTable: TABLE });
    mockApi({ 'GET /projects/3/device-library': { types: [], items: [] } });
    function Harness() {
      const [shown, setShown] = useState<TestPlanItemDTO | null>(row);
      return (
        <>
          <button type="button" onClick={() => setShown(row)}>
            Open row
          </button>
          <TestPlanRowDialog
            row={shown}
            suites={[]}
            planId={7}
            onClose={() => setShown(null)}
            onChanged={() => {}}
          />
        </>
      );
    }
    const { user } = renderWithProviders(<Harness />, { project: makeProject() });
    await user.type(screen.getByLabelText('Remark'), 'retest');
    await user.click(screen.getByRole('button', { name: 'Edit table…' }));
    await screen.findByRole('dialog', { name: 'Device under test' });
    act(() => browser.back());
    await answer(user, 'Close without saving');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await user.click(screen.getByRole('button', { name: 'Open row' }));
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
  });

  it('reopens without the library picker when Back closed the table under it', async () => {
    const browser = mockNavigation();
    const view = await openTable({
      handlers: {
        'GET /projects/3/device-library': {
          types: [{ id: 't1', label: 'Device' }],
          items: [{ id: 'i1', typeId: 't1', value: 'ACU-02', parentId: null }],
        },
        'GET /projects/3/devices': [],
      },
    });
    await view.user.type(view.cell(), 'x');
    const pick = await within(view.editor).findByRole('button', { name: 'Pick from library' });
    await waitFor(() => expect(pick).toBeEnabled());
    await view.user.click(pick);
    expect(screen.getAllByRole('dialog', { hidden: true })).toHaveLength(3);
    act(() => browser.back());
    await answer(view.user, 'Close without saving');
    await editorClosed();
    await view.user.click(within(view.dialog).getByRole('button', { name: 'Edit table…' }));
    await screen.findByRole('dialog', { name: 'Device under test' });
    expect(screen.getAllByRole('dialog', { hidden: true })).toHaveLength(2);
  });

  it('asks nothing after the table was saved, also on Back', async () => {
    const browser = mockNavigation();
    const view = await openTable();
    await view.user.type(view.cell(), 'x');
    await view.user.click(within(view.editor).getByRole('button', { name: 'Save table' }));
    await editorClosed();
    act(() => browser.back());
    expect(browser.left).toBe(1);
    expect(question()).not.toBeInTheDocument();
  });

  it('keeps the cells after a failed save and still asks', async () => {
    const view = await openTable({
      handlers: { [PATCH]: () => apiError(500, 'INTERNAL') },
    });
    await view.user.type(view.cell(), 'x');
    const save = within(view.editor).getByRole('button', { name: 'Save table' });
    await view.user.click(save);
    await waitFor(() => expect(save).toBeEnabled());
    await view.user.keyboard('{Escape}');
    await answer(view.user, 'Keep editing');
    expect(view.cell()).toHaveValue('ACU-01x');
  });
});
