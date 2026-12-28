import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, screen, waitFor, within } from '@testing-library/react';
import type {
  CatalogFunctionMatrixDTO,
  CatalogMatrixModelDTO,
  CatalogSpecValue,
} from '@tmt/shared';
import { apiError, mockApi, openUrl, testOptions, userRef } from '@/features/cases/test-utils';
import { qk } from '@/services/keys';
import { mockNavigation } from '@/test/navigation';
import type { AuthContextValue } from '@/providers/auth-provider';
import { makeUser, renderWithProviders } from '@/test/render';
import { FunctionSupportPage } from './function-support-page';
import { editorAuth, makeFunction } from './test-fixtures';

const model = (id: number, code: string, market: string, value?: CatalogSpecValue) =>
  ({
    id,
    code,
    markets: [market],
    marketStatus: 'current',
    classes: [],
    specs: value ? [{ functionId: 1, controlPath: 'app', value }] : [],
  }) as unknown as CatalogMatrixModelDTO;

const matrixOf = (second?: CatalogSpecValue): CatalogFunctionMatrixDTO => ({
  functions: [makeFunction(1, 'Eco'), makeFunction(2, 'Sleep')],
  models: [
    model(7, 'ACU**X', 'TH', 'read_write'),
    model(8, 'ACK**D', 'VN', second),
    model(9, 'ACM**R', 'TH', 'read_only'),
  ],
});

function open({
  limit,
  maxCompare,
  save,
  models,
  auth = editorAuth(),
}: {
  limit?: number;
  maxCompare?: number;
  save?: unknown;
  models?: CatalogMatrixModelDTO[];
  auth?: Partial<AuthContextValue>;
} = {}) {
  openUrl('/catalog/functions');
  let matrix = matrixOf();
  if (models) matrix = { ...matrix, models };
  const options = testOptions();
  if (limit) options.limits.catalog.maxBulkSpecChanges = limit;
  if (maxCompare) options.limits.catalog.maxCompareModels = maxCompare;
  const api = mockApi({
    'GET /options': options,
    'GET /catalog/function-matrix': () => matrix,
    'GET /catalog/server-support': { features: [], models: [] },
    'GET /app-versions': [],
    'PUT /catalog/specs': save ?? { models: 2, values: 2 },
  });
  const view = renderWithProviders(<FunctionSupportPage />, { auth });
  return {
    ...api,
    ...view,
    change: (next: CatalogFunctionMatrixDTO) => {
      matrix = next;
    },
  };
}

type View = ReturnType<typeof open>;
const box = (name: string) => screen.getByRole('checkbox', { name });
const button = (name: string | RegExp) => screen.getByRole('button', { name });

/** Ticks every model, opens the panel and gives Eco via app the value Read/Write. */
async function choose({ user }: View) {
  await screen.findByRole('grid');
  await user.click(box('Select all models shown'));
  await user.click(button('Edit spec'));
  const panel = within(await screen.findByRole('dialog'));
  await user.click(panel.getByRole('checkbox', { name: 'Eco' }));
  await user.click(panel.getByRole('button', { name: 'Use 1 function' }));
  expect(panel.getByRole('button', { name: 'Add or remove functions' })).toHaveFocus();
  await user.click(panel.getByRole('combobox', { name: 'Eco via app: new value' }));
  await user.click(await screen.findByRole('option', { name: 'Read/Write' }));
  return panel;
}

const sent = (view: View) =>
  view
    .find('PUT', '/catalog/specs')
    .map(
      (c) => (c.body as { changes: { modelId: number; seen: string; value: string }[] }).changes,
    );
const cells = (changes: { modelId: number; seen: string }[]) =>
  changes.map((c) => [c.modelId, c.seen]);

beforeEach(() => {
  // jsdom has no layout; without a height the table draws no rows.
  jest.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(600);
  window.history.replaceState(null, '');
  window.localStorage.clear();
});

describe('tick boxes of "Function support"', () => {
  it('let somebody who cannot edit compare, without a button to edit', async () => {
    const { user } = open({ auth: {} });
    await screen.findByRole('grid');
    await user.click(box('Select ACU**X'));
    expect(button('Compare functions')).toBeDisabled();
    expect(button('Compare functions')).toHaveAccessibleDescription(
      'Tick one more model to compare.',
    );
    await user.click(box('Select ACK**D'));
    expect(screen.getByRole('link', { name: 'Compare functions' })).toHaveAttribute(
      'href',
      '/catalog/compare/functions?models=7,8'.replace(',', '%2C'),
    );
    expect(screen.queryByRole('button', { name: 'Edit spec' })).not.toBeInTheDocument();
  });

  it('take Compare functions away above the limit of the server, and say it', async () => {
    const { user } = open({ maxCompare: 2 });
    await screen.findByRole('grid');
    await user.click(box('Select all models shown'));
    expect(button('Compare functions')).toBeDisabled();
    expect(screen.getByText('At most 2 models can be compared.')).toBeVisible();
    expect(button('Edit spec')).toBeEnabled();
  });

  it('are kept for the person who ticked them, until the selection is cleared', async () => {
    const first = open();
    await screen.findByRole('grid');
    await first.user.click(box('Select ACK**D'));
    first.unmount();
    const other = open({ auth: { me: { ...editorAuth().me!, user: makeUser({ id: 99 }) } } });
    await screen.findByRole('grid');
    expect(box('Select ACK**D')).not.toBeChecked();
    other.unmount();
    const again = open();
    await screen.findByRole('grid');
    expect(box('Select ACK**D')).toBeChecked();
    await again.user.click(button('Clear selection'));
    again.unmount();
    open();
    await screen.findByRole('grid');
    expect(box('Select ACK**D')).not.toBeChecked();
  });

  it('keep the selection through a filter and select only the models shown', async () => {
    const { user } = open();
    await screen.findByRole('grid');
    await user.click(box('Select ACK**D'));
    await user.type(screen.getByRole('textbox', { name: 'Find a model' }), 'ACU');
    await waitFor(() => expect(screen.getByText('1 model selected, 1 not shown')).toBeVisible());
    await user.click(box('Select all models shown'));
    expect(screen.getByText('2 models selected, 1 not shown')).toBeVisible();
    await user.click(box('Select all models shown'));
    expect(screen.getByText('1 model selected, 1 not shown')).toBeVisible();
    await user.click(button('Clear selection'));
    expect(screen.queryByRole('region', { name: 'Selected rows' })).not.toBeInTheDocument();
  });

  it('are part of the one Tab stop of the grid, which starts where it did', async () => {
    const { user } = open();
    const grid = await screen.findByRole('grid');
    const stops = () => grid.querySelectorAll('[tabindex="0"]');
    expect(stops()).toHaveLength(1);
    expect(stops()[0]).toBe(button('ACU**X, Eco via app: Read/Write'));
    act(() => (stops()[0] as HTMLElement).focus());
    await user.keyboard('{Home}');
    expect(box('Select ACU**X')).toHaveFocus();
    await user.keyboard(' {ArrowDown}');
    expect(box('Select ACK**D')).toHaveFocus();
    expect(box('Select ACU**X')).toBeChecked();
    await user.keyboard('{Control>}{Home}{/Control}');
    expect(box('Select all models shown')).toHaveFocus();
    await user.keyboard('{ArrowRight}');
    expect(button(/^Model/)).toHaveFocus();
    expect(stops()).toHaveLength(1);
  });
});

describe('edit the spec of several models', () => {
  it('sends the values the person saw when the panel opened, not the newest ones', async () => {
    const view = open();
    const panel = await choose(view);
    view.change(matrixOf('not_supported'));
    await act(() => view.queryClient.invalidateQueries({ queryKey: qk.catalog }));
    await view.user.click(panel.getByRole('button', { name: 'Check 2 changes' }));
    await view.user.click(panel.getByRole('button', { name: 'Save 2 changes' }));
    await waitFor(() => expect(sent(view)).toHaveLength(1));
    // The changes and then the cell that is the same already.
    expect(cells(sent(view)[0]!)).toEqual([
      [8, 'unknown'],
      [9, 'read_only'],
      [7, 'read_write'],
    ]);
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.getByText('3 models selected')).toBeVisible();
  });

  it('leaves an unticked value out', async () => {
    const view = open();
    const panel = await choose(view);
    await view.user.click(panel.getByRole('button', { name: 'Check 2 changes' }));
    await view.user.click(panel.getByRole('checkbox', { name: 'Change ACK**D, Eco via app' }));
    await view.user.click(panel.getByRole('button', { name: 'Save 1 change' }));
    await waitFor(() => expect(sent(view)).toHaveLength(1));
    expect(sent(view)[0]!.map((c) => c.modelId)).toEqual([9, 7]);
  });

  it('keeps the way back to the check step when everything is unticked', async () => {
    const view = open();
    const panel = await choose(view);
    await view.user.click(panel.getByRole('button', { name: 'Check 2 changes' }));
    await view.user.click(
      panel.getByRole('checkbox', { name: 'Fills in a spec that was not known: 1' }),
    );
    await view.user.click(panel.getByRole('checkbox', { name: 'Overwrites a known value: 1' }));
    expect(panel.getByRole('button', { name: 'Save 0 changes' })).toBeDisabled();
    await view.user.click(panel.getByRole('button', { name: 'Back to the values' }));
    await view.user.click(panel.getByRole('button', { name: 'Check 2 changes' }));
    await view.user.click(panel.getByRole('checkbox', { name: 'Change ACK**D, Eco via app' }));
    expect(panel.getByRole('button', { name: 'Save 1 change' })).toBeEnabled();
  });

  it('after a conflict renews only what was shown, keeps the choices and saves again', async () => {
    let calls = 0;
    const view = open({
      save: () =>
        ++calls === 1
          ? apiError(409, 'CATALOG_CHANGED', 'changed', {
              changedBy: userRef(5, 'Demo Lead'),
              changedAt: '2026-12-22T07:05:00.000Z',
              modelCells: [
                {
                  modelId: 9,
                  modelCode: 'ACM**R',
                  functionId: 1,
                  controlPath: 'app',
                  value: 'not_supported',
                  changedBy: userRef(5, 'Demo Lead'),
                  changedAt: '2026-12-22T07:05:00.000Z',
                },
              ],
            })
          : { models: 2, values: 2 },
    });
    const panel = await choose(view);
    await view.user.click(panel.getByRole('button', { name: 'Check 2 changes' }));
    await view.user.click(panel.getByRole('button', { name: 'Save 2 changes' }));
    await panel.findByText('Changed by somebody else: 1 of your 2 values');
    expect(panel.getByText(/Demo Lead saved on/)).toBeInTheDocument();
    expect(panel.getByText(/^Your other 1 value did not change/)).toBeInTheDocument();
    await view.user.click(panel.getByRole('button', { name: 'Check again with the values now' }));
    await view.user.click(panel.getByRole('button', { name: 'Save 2 changes' }));
    await waitFor(() => expect(sent(view)).toHaveLength(2));
    expect(cells(sent(view)[1]!)).toEqual([
      [8, 'unknown'],
      [9, 'not_supported'],
      [7, 'read_write'],
    ]);
  });

  it('offers no save when somebody else has saved every chosen value', async () => {
    const cell = (modelId: number, modelCode: string) => ({
      modelId,
      modelCode,
      functionId: 1,
      controlPath: 'app',
      value: 'read_write',
      changedBy: userRef(5, 'Demo Lead'),
      changedAt: '2026-12-22T07:05:00.000Z',
    });
    const view = open({
      save: () =>
        apiError(409, 'CATALOG_CHANGED', 'changed', {
          changedBy: userRef(5, 'Demo Lead'),
          changedAt: '2026-12-22T07:05:00.000Z',
          modelCells: [cell(8, 'ACK**D'), cell(9, 'ACM**R')],
        }),
    });
    const panel = await choose(view);
    await view.user.click(panel.getByRole('button', { name: 'Check 2 changes' }));
    await view.user.click(panel.getByRole('button', { name: 'Save 2 changes' }));
    await view.user.click(
      await panel.findByRole('button', { name: 'Check again with the values now' }),
    );
    expect(panel.getByText('All models have these values already')).toBeVisible();
    expect(panel.queryByText('Only the ticked values are saved.')).not.toBeInTheDocument();
    expect(panel.queryByRole('button', { name: /^Save/ })).not.toBeInTheDocument();
    await view.user.click(panel.getAllByRole('button', { name: 'Close' })[0]!);
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('blocks a save above the limit of the server and says why', async () => {
    const view = open({ limit: 2 });
    const panel = await choose(view);
    expect(panel.getByText(/^One save takes at most 2 values, and this one has 3/)).toBeVisible();
    expect(panel.getByRole('button', { name: 'Check 2 changes' })).toBeDisabled();
  });

  it('leaves out models retired or deleted meanwhile, also one with nothing to change', async () => {
    let calls = 0;
    const view = open({
      save: () =>
        ++calls === 1
          ? apiError(422, 'CATALOG_MODEL_RETIRED', 'Model ACU**X is retired: restore it first')
          : { models: 1, values: 1 },
    });
    const panel = await choose(view);
    await view.user.click(panel.getByRole('button', { name: 'Check 2 changes' }));
    // ACU**X has the value already; it and ACK**D are retired by somebody else.
    view.change({ ...matrixOf(), models: matrixOf().models.slice(2) });
    await view.user.click(panel.getByRole('button', { name: 'Save 2 changes' }));
    expect(
      await panel.findByText(/nothing can be saved for them: ACU\*\*X, ACK\*\*D\./),
    ).toBeVisible();
    expect(panel.getByRole('button', { name: 'Save 2 changes' })).toBeDisabled();
    await view.user.click(panel.getByRole('button', { name: 'Leave out of this save' }));
    await view.user.click(panel.getByRole('button', { name: 'Save 1 change' }));
    await waitFor(() => expect(sent(view)).toHaveLength(2));
    expect(cells(sent(view)[1]!)).toEqual([[9, 'read_only']]);
  });

  it('draws the cells somebody else changed in parts', async () => {
    const many = Array.from({ length: 201 }, (_, i) => model(100 + i, `ACU${i}**X`, 'TH'));
    const view = open({
      models: many,
      save: () =>
        apiError(409, 'CATALOG_CHANGED', 'changed', {
          changedBy: null,
          changedAt: '2026-12-22T07:05:00.000Z',
          modelCells: many.map((m) => ({
            modelId: m.id,
            modelCode: m.code,
            functionId: 1,
            controlPath: 'app',
            value: 'read_only',
            changedBy: null,
            changedAt: '2026-12-22T07:05:00.000Z',
          })),
        }),
    });
    const panel = await choose(view);
    await view.user.click(panel.getByRole('button', { name: 'Check 201 changes' }));
    await view.user.click(panel.getByRole('button', { name: 'Save 201 changes' }));
    await panel.findByText('Changed by somebody else: 201 of your 201 values');
    expect(panel.getAllByRole('region')).toHaveLength(200);
    await view.user.click(panel.getByRole('button', { name: 'Show more (1 left)' }));
    expect(panel.getAllByRole('region')).toHaveLength(201);
  }, 60_000);

  it('asks before it closes with choices', async () => {
    const view = open();
    const panel = await choose(view);
    await view.user.click(panel.getByRole('button', { name: 'Cancel' }));
    const ask = within(await screen.findByRole('alertdialog'));
    await view.user.click(ask.getByRole('button', { name: 'Keep editing' }));
    await view.user.keyboard('{Escape}');
    await view.user.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', {
        name: 'Close without saving',
      }),
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(sent(view)).toEqual([]);
  });

  it('closes the panel on Back after the same question, and the next Back leaves the page', async () => {
    const browser = mockNavigation();
    const view = open();
    await choose(view);
    act(() => browser.back());
    const first = within(await screen.findByRole('alertdialog'));
    expect(first.getByText(/is not saved and will be lost/)).toBeInTheDocument();
    await view.user.click(first.getByRole('button', { name: 'Keep editing' }));
    act(() => browser.back());
    await view.user.click(await screen.findByRole('button', { name: 'Close without saving' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(browser.left).toBe(0);
    act(() => browser.back());
    expect(browser.left).toBe(1);
  });

  it('lets one Back leave the page after a save', async () => {
    const browser = mockNavigation();
    const view = open();
    const panel = await choose(view);
    await view.user.click(panel.getByRole('button', { name: /^Check/ }));
    await view.user.click(await panel.findByRole('button', { name: /^Save/ }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    act(() => browser.back());
    expect(browser.left).toBe(1);
  });
});
