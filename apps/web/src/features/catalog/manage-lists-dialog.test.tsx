import { describe, expect, it, jest } from '@jest/globals';
import { screen, waitFor, within } from '@testing-library/react';
import { toast } from 'sonner';
import { apiError, mockApi } from '@/features/cases/test-utils';
import { renderWithProviders } from '@/test/render';
import { ManageListsDialog } from './manage-lists-dialog';
import { editorAuth, makeEntry, makeFunction, makeSize } from './test-fixtures';

const sizes = [
  makeSize(1, 25, { modelCount: 3 }),
  makeSize(2, 90),
  makeSize(3, 71, { retiredAt: '2026-12-10T03:00:00.000Z', modelCount: 1 }),
];
const history = [
  makeEntry({
    entityType: 'size',
    entityId: 3,
    modelId: null,
    modelCode: null,
    size: 71,
    action: 'retired',
  }),
];

async function open(extra: Record<string, unknown> = {}) {
  const { calls } = mockApi({
    'GET /catalog/sizes': sizes,
    'GET /catalog/history': history,
    'GET /catalog/functions': [],
    'GET /catalog/server-features': [],
    ...extra,
  });
  const view = renderWithProviders(<ManageListsDialog onClose={jest.fn()} />, {
    auth: editorAuth(),
  });
  await view.user.click(screen.getByRole('tab', { name: /Classes \(sizes\)/ }));
  await screen.findByRole('cell', { name: '25' });
  return { calls, ...view };
}
const sent = (calls: { method: string; path: string }[]) =>
  calls.filter((c) => c.method !== 'GET').map((c) => `${c.method} ${c.path}`);

describe('Manage lists', () => {
  it('lists the sizes with their use, and the history of the list', async () => {
    const { calls } = await open();
    expect(screen.getByRole('cell', { name: '3 models' })).toBeInTheDocument();
    expect(screen.queryByRole('cell', { name: '71' })).not.toBeInTheDocument();
    expect(await screen.findByText('Class 71 retired')).toBeInTheDocument();
    expect(
      calls.filter((c) => c.path === '/catalog/history').map((c) => c.query.get('entityType')),
    ).toContain('size');
  });

  it('offers Delete only for a size nothing uses', async () => {
    await open();
    expect(screen.getByRole('button', { name: 'Delete Class 90' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Delete Class 25' })).not.toBeInTheDocument();
  });

  it('asks in the row before it retires a size', async () => {
    const { user, calls } = await open({ 'POST /catalog/sizes/1/retire': makeSize(1, 25) });
    await user.click(screen.getByRole('button', { name: 'Retire Class 25' }));
    expect(screen.getByText(/Used by 3 models/)).toBeInTheDocument();
    expect(sent(calls)).toEqual([]);
    await user.click(screen.getAllByRole('button', { name: 'Retire Class 25' })[1]!);
    await waitFor(() => expect(sent(calls)).toEqual(['POST /catalog/sizes/1/retire']));
    await waitFor(() => expect(screen.queryByText(/Used by 3 models/)).not.toBeInTheDocument());
    expect(screen.getByRole('group', { name: 'Classes (sizes)' })).toHaveFocus();
  });

  it('gives the focus back to the button when the question is cancelled', async () => {
    const { user } = await open();
    const retire = screen.getByRole('button', { name: 'Retire Class 25' });
    await user.click(retire);
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(retire).toHaveFocus();
  });

  it('restores a size from the closed group', async () => {
    const { user, calls } = await open({ 'POST /catalog/sizes/3/restore': makeSize(3, 71) });
    await user.click(screen.getByRole('button', { name: /Retired/ }));
    await user.click(screen.getByRole('button', { name: 'Restore Class 71' }));
    await waitFor(() => expect(sent(calls)).toEqual(['POST /catalog/sizes/3/restore']));
  });

  it('says how many models use a size that was taken into use meanwhile', async () => {
    const warning = jest.spyOn(toast, 'warning');
    const { user } = await open({
      'DELETE /catalog/sizes/2': () => apiError(409, 'CATALOG_IN_USE', 'in use', { count: 2 }),
    });
    await user.click(screen.getByRole('button', { name: 'Delete Class 90' }));
    await user.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Delete' }),
    );
    await waitFor(() =>
      expect(warning).toHaveBeenCalledWith(
        'Used by 2 models. Retire it instead.',
        expect.anything(),
      ),
    );
  });

  it('adds a size, and refuses text that is no number', async () => {
    const { user, calls } = await open({ 'POST /catalog/sizes': makeSize(4, 18) });
    const field = screen.getByRole('textbox', { name: /Class \(size\)/ });
    await user.type(field, 'abc{Enter}');
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(sent(calls)).toEqual([]);
    await user.clear(field);
    await user.type(field, '18{Enter}');
    await waitFor(() => expect(calls.find((c) => c.method === 'POST')?.body).toEqual({ size: 18 }));
  });
});

describe('Manage lists: functions', () => {
  const functions = [
    makeFunction(1, 'Eco', { nameTh: 'โหมดประหยัด', modelCount: 2, deletable: false }),
    makeFunction(2, 'Eco mode'),
  ];
  const writes = (calls: { method: string; path: string; body: unknown }[]) =>
    calls.filter((c) => c.method !== 'GET').map((c) => [`${c.method} ${c.path}`, c.body]);

  async function openFunctions(extra: Record<string, unknown> = {}) {
    const { calls } = mockApi({
      'GET /catalog/functions': functions,
      'GET /catalog/server-features': [],
      'GET /catalog/sizes': [],
      'GET /catalog/history': [],
      ...extra,
    });
    const view = renderWithProviders(<ManageListsDialog tab="functions" onClose={jest.fn()} />, {
      auth: editorAuth(),
    });
    await screen.findByRole('cell', { name: 'Eco' });
    return { calls, ...view };
  }

  it('lists them by group with their use and moves one step', async () => {
    const { user, calls } = await openFunctions({
      'PATCH /catalog/functions/2': functions[1],
    });
    expect(screen.getByRole('tab', { name: 'Functions 2' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(screen.getByRole('cell', { name: '2 models' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Move Eco up' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    await user.click(screen.getByRole('button', { name: 'Move Eco mode up' }));
    await waitFor(() =>
      expect(writes(calls)).toEqual([
        ['PATCH /catalog/functions/2', { move: 'up', updatedAt: functions[1]!.updatedAt }],
      ]),
    );
  });

  it('adds to a new group and says on the name that it is taken', async () => {
    const { user, calls } = await openFunctions({
      'POST /catalog/functions': apiError(409, 'CATALOG_FUNCTION_NAME_TAKEN', 'taken', {
        functionId: 1,
        groupName: 'Comfort',
        name: 'Eco',
        retired: true,
      }),
    });
    const form = within(screen.getByRole('form', { name: 'Add a function' }));
    await user.type(form.getByRole('textbox', { name: /English name/ }), 'Eco');
    await user.click(form.getByRole('combobox', { name: /Group/ }));
    await user.click(await screen.findByRole('option', { name: 'New group…' }));
    await user.type(form.getByRole('textbox', { name: /New group name/ }), 'Comfort');
    await user.click(form.getByRole('button', { name: 'Add' }));
    expect(
      await screen.findByText('“Eco” is retired in Comfort. Restore it instead.'),
    ).toBeInTheDocument();
    expect(writes(calls)).toEqual([
      ['POST /catalog/functions', { groupName: 'Comfort', name: 'Eco', nameTh: null }],
    ]);
  });

  it('saves only the changed name', async () => {
    const { user, calls } = await openFunctions({
      'PATCH /catalog/functions/2': functions[1],
    });
    await user.click(screen.getByRole('button', { name: 'Edit Eco mode' }));
    const form = within(screen.getByRole('form', { name: 'Edit Eco mode' }));
    await user.type(form.getByRole('textbox', { name: /Thai name/ }), 'ประหยัด');
    await user.click(form.getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(writes(calls)).toEqual([
        ['PATCH /catalog/functions/2', { nameTh: 'ประหยัด', updatedAt: functions[1]!.updatedAt }],
      ]),
    );
  });

  it('merges a duplicate only after every differing value is chosen', async () => {
    const { user, calls } = await openFunctions({
      'GET /catalog/functions/1/merge-preview': {
        target: functions[0],
        duplicate: functions[1],
        movedCount: 2,
        conflicts: [
          {
            modelId: 7,
            modelCode: 'ACU**X',
            controlPath: 'app',
            targetValue: 'read_write',
            duplicateValue: 'read_only',
          },
        ],
      },
      'POST /catalog/functions/1/merge': functions[0],
    });
    await user.click(screen.getByRole('button', { name: 'Merge into Eco' }));
    await user.click(screen.getByRole('combobox', { name: 'Duplicate function' }));
    await user.click(await screen.findByRole('option', { name: 'Comfort: Eco mode' }));
    await user.click(screen.getByRole('button', { name: 'Next: check values' }));
    expect(await screen.findByText(/Moved without a question: 2 values/)).toBeInTheDocument();
    const merge = screen.getByRole('button', { name: 'Merge' });
    expect(merge).toBeDisabled();
    await user.click(screen.getByRole('radio', { name: 'Read only (from Eco mode)' }));
    await user.click(merge);
    await waitFor(() =>
      expect(writes(calls)).toEqual([
        [
          'POST /catalog/functions/1/merge',
          { fromId: 2, choices: [{ modelId: 7, controlPath: 'app', value: 'read_only' }] },
        ],
      ]),
    );
  });

  it('saves a name after a move made while the form was open, without a conflict', async () => {
    let list = functions;
    const movedAt = '2026-12-02T00:00:00.000Z';
    const { user, calls } = await openFunctions({
      'GET /catalog/functions': () => list,
      'PATCH /catalog/functions/2': () => {
        list = [functions[0]!, { ...functions[1]!, updatedAt: movedAt }];
        return list[1];
      },
    });
    await user.click(screen.getByRole('button', { name: 'Edit Eco mode' }));
    const form = within(screen.getByRole('form', { name: 'Edit Eco mode' }));
    await user.click(screen.getByRole('button', { name: 'Move Eco mode up' }));
    await waitFor(() =>
      expect(calls.filter((c) => c.path === '/catalog/functions')).toHaveLength(2),
    );
    await user.type(form.getByRole('textbox', { name: /Thai name/ }), 'ประหยัด');
    await user.click(form.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(writes(calls)).toHaveLength(2));
    expect(writes(calls)[1]![1]).toEqual({ nameTh: 'ประหยัด', updatedAt: movedAt });
  });

  it('gives the focus back to the button whose panel is cancelled', async () => {
    const { user } = await openFunctions();
    const edit = screen.getByRole('button', { name: 'Edit Eco' });
    await user.click(edit);
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(edit).toHaveFocus();

    const merge = screen.getByRole('button', { name: 'Merge into Eco' });
    await user.click(merge);
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(merge).toHaveFocus();

    const menu = screen.getByRole('button', { name: 'Actions for Eco' });
    await user.click(menu);
    await user.click(screen.getByRole('menuitem', { name: 'Retire' }));
    await user.click(await screen.findByRole('button', { name: 'Cancel' }));
    expect(menu).toHaveFocus();
  });

  it('keeps the focus in the list after it retires a function', async () => {
    const { user } = await openFunctions({ 'POST /catalog/functions/1/retire': functions[0] });
    await user.click(screen.getByRole('button', { name: 'Actions for Eco' }));
    await user.click(screen.getByRole('menuitem', { name: 'Retire' }));
    await user.click(await screen.findByRole('button', { name: 'Retire Eco' }));
    await waitFor(() => expect(screen.getByRole('group', { name: 'Functions' })).toHaveFocus());
  });

  it('moves the focus to the second step of a merge', async () => {
    const { user } = await openFunctions({
      'GET /catalog/functions/1/merge-preview': {
        target: functions[0],
        duplicate: functions[1],
        movedCount: 0,
        conflicts: [],
      },
    });
    await user.click(screen.getByRole('button', { name: 'Merge into Eco' }));
    await user.click(screen.getByRole('combobox', { name: 'Duplicate function' }));
    await user.click(await screen.findByRole('option', { name: 'Comfort: Eco mode' }));
    await user.click(screen.getByRole('button', { name: 'Next: check values' }));
    await waitFor(() =>
      expect(screen.getByRole('group', { name: 'Merge Eco mode into Eco' })).toHaveFocus(),
    );
  });

  it('retires in the row and offers no Delete for a function with a spec', async () => {
    const { user, calls } = await openFunctions({
      'POST /catalog/functions/1/retire': functions[0],
    });
    await user.click(screen.getByRole('button', { name: 'Actions for Eco' }));
    expect(screen.queryByRole('menuitem', { name: 'Delete' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('menuitem', { name: 'Retire' }));
    await user.click(await screen.findByRole('button', { name: 'Retire Eco' }));
    await waitFor(() =>
      expect(writes(calls).map(([path]) => path)).toEqual(['POST /catalog/functions/1/retire']),
    );
  });
});
