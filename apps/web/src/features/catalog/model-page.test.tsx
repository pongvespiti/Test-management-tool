import { afterEach, describe, expect, it } from '@jest/globals';
import { screen, waitFor, within } from '@testing-library/react';
import type { CatalogModelDetailDTO } from '@tmt/shared';
import { apiError, mockApi, openUrl, userRef, type ApiCall } from '@/features/cases/test-utils';
import { setCurrentLocale } from '@/lib/i18n/current';
import { mockRouter } from '@/test/mocks/next-navigation';
import { renderWithProviders } from '@/test/render';
import { ModelPage } from './model-page';
import { editorAuth, makeClass, makeEntry, makeModel, makeSize } from './test-fixtures';

const T1 = '2026-12-20T07:05:00.000Z';
const OTHER = userRef(6, 'Demo Manager');
const retiredClass = makeClass({ size: 71, retiredAt: T1 });
const model = makeModel({ classes: [...makeModel().classes, retiredClass] });
const changedByOther = () =>
  apiError(409, 'CATALOG_CHANGED', 'Someone else changed this record first', {
    changedBy: OTHER,
    changedAt: T1,
  });

function open(
  tab = 'classes',
  { editor = false, api = {} }: { editor?: boolean; api?: Record<string, unknown> } = {},
) {
  openUrl(`/catalog/7${tab && `?tab=${tab}`}`);
  const { calls } = mockApi({
    'GET /catalog/models': [model],
    'GET /catalog/models/7': model,
    'GET /catalog/sizes': [makeSize(25, 25), makeSize(60, 60), makeSize(35, 35), makeSize(71, 71)],
    'GET /catalog/history': [],
    'GET /app-versions': [],
    'GET /catalog/server-support': {
      features: [{ id: 1, name: 'Air card', nameTh: 'แอร์การ์ด' }],
      models: [],
    },
    ...api,
  });
  return {
    calls,
    ...renderWithProviders(<ModelPage modelId={7} />, editor ? { auth: editorAuth() } : {}),
  };
}
const patches = (calls: ApiCall[]) => calls.filter((c) => c.method === 'PATCH').map((c) => c.body);
const title = () => screen.findByRole('heading', { level: 1, name: /ACU\*\*X/ });

/** The server after somebody else saved: the first PATCH fails, reads give `theirs`. */
function conflictApi(path: string, theirs: CatalogModelDetailDTO, answer: unknown) {
  let refused = false;
  return {
    'GET /catalog/models/7': () => (refused ? theirs : model),
    [`PATCH ${path}`]: () => {
      if (refused) return answer;
      refused = true;
      return changedByOther();
    },
  };
}

describe('AC model page', () => {
  afterEach(() => setCurrentLocale('en'));

  it('shows the model in the head and its classes, the retired ones in a closed group', async () => {
    const { user } = open();
    expect(await title()).toBeInTheDocument();
    expect(screen.getByText('FAM-07')).toBeInTheDocument();
    expect(screen.getByText('TH, TW')).toBeInTheDocument();
    const own = screen.getByText('ACU60X').closest('tr')!;
    expect(own).toHaveTextContent('New');
    // Only a class that differs from the model shows a market status.
    expect(screen.getByText('ACU25X').closest('tr')).not.toHaveTextContent('Current');
    expect(screen.queryByText('ACU71X')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Retired/ }));
    expect(screen.getByText('ACU71X')).toBeInTheDocument();
  });

  it('shows the note under the header, away from the buttons', async () => {
    const noted = { ...model, remark: 'Check the quiet mode again.' };
    open('classes', { editor: true, api: { 'GET /catalog/models/7': noted } });
    const header = (await title()).closest('header')!;
    expect(screen.getByText('Check the quiet mode again.')).toBeInTheDocument();
    expect(header).not.toHaveTextContent('Check the quiet mode again.');
  });

  it('has no way to change anything for a reader, on any tab', async () => {
    for (const tab of ['', 'status', 'server', 'history']) {
      const { unmount } = open(tab);
      await title();
      if (tab === 'server') await screen.findByRole('cell', { name: 'Air card' });
      for (const name of [/^Actions for/, /^Add class/, /^Edit/, /^Manage/])
        expect(screen.queryByRole('button', { name })).not.toBeInTheDocument();
      unmount();
    }
  });

  it('says that a model is missing, also for an address that is no number', async () => {
    mockApi({ 'GET /catalog/models/7': () => apiError(404, 'CATALOG_MODEL_NOT_FOUND') });
    const { unmount } = renderWithProviders(<ModelPage modelId={7} />);
    expect(await screen.findByText('Model not found')).toBeInTheDocument();
    unmount();
    renderWithProviders(<ModelPage modelId={null} />);
    expect(screen.getByRole('link', { name: 'Back to AC models' })).toHaveAttribute(
      'href',
      '/catalog',
    );
  });

  it('retires a model after a question', async () => {
    const { user, calls } = open('classes', {
      editor: true,
      api: { 'POST /catalog/models/7/retire': model },
    });
    await title();
    await user.click(screen.getByRole('button', { name: 'Actions for ACU**X' }));
    expect(screen.queryByRole('menuitem', { name: 'Restore' })).not.toBeInTheDocument();
    await user.click(await screen.findByRole('menuitem', { name: 'Retire' }));
    const dialog = within(await screen.findByRole('alertdialog'));
    await user.click(dialog.getByRole('button', { name: 'Retire' }));
    await waitFor(() =>
      expect(calls.some((c) => c.path === '/catalog/models/7/retire')).toBe(true),
    );
  });

  it('gives the focus back to the menu button when a dialog closes', async () => {
    const { user } = open('classes', { editor: true });
    await title();
    for (const [name, item] of [
      ['Actions for ACU**X', 'Edit details'],
      ['Actions for ACU**X', 'Retire'],
      ['Actions for ACU25X', 'Change market status'],
    ] as const) {
      const button = screen.getByRole('button', { name });
      await user.click(button);
      await user.click(await screen.findByRole('menuitem', { name: item }));
      await screen.findByRole(item === 'Retire' ? 'alertdialog' : 'dialog');
      await user.keyboard('{Escape}');
      await waitFor(() => expect(button).toHaveFocus());
    }
  });

  it('gives the focus back to the menu button after a save', async () => {
    const { user, calls } = open('classes', {
      editor: true,
      api: { 'PATCH /catalog/models/7': model },
    });
    await title();
    const button = screen.getByRole('button', { name: 'Actions for ACU**X' });
    await user.click(button);
    await user.click(await screen.findByRole('menuitem', { name: 'Edit details' }));
    const dialog = within(await screen.findByRole('dialog'));
    await user.type(dialog.getByRole('textbox', { name: /Note/ }), 'checked');
    await user.click(dialog.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(patches(calls)).toHaveLength(1));
    await waitFor(() => expect(button).toHaveFocus());
  });

  it('moves the focus to the page when the row of the menu is gone after a retire', async () => {
    let done = false;
    openUrl('/catalog/7?tab=classes');
    const [first, ...others] = model.classes;
    mockApi({
      'GET /catalog/models/7': () =>
        done ? { ...model, classes: [{ ...first!, retiredAt: T1 }, ...others] } : model,
      [`POST /catalog/classes/${first!.id}/retire`]: () => {
        done = true;
        return first;
      },
    });
    const { user } = renderWithProviders(
      <main tabIndex={-1}>
        <ModelPage modelId={7} />
      </main>,
      { auth: editorAuth() },
    );
    await title();
    await user.click(screen.getByRole('button', { name: `Actions for ${first!.code}` }));
    await user.click(await screen.findByRole('menuitem', { name: 'Retire' }));
    const dialog = within(await screen.findByRole('alertdialog'));
    await user.click(dialog.getByRole('button', { name: 'Retire' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
    expect(screen.queryByText(first!.code)).not.toBeInTheDocument();
    expect(screen.getByRole('main')).toHaveFocus();
  });

  it('keeps the focus on the page when the menu leads to the history of a class', async () => {
    openUrl('/catalog/7?tab=classes');
    mockApi({ 'GET /catalog/models/7': model, 'GET /catalog/history': [] });
    const page = () => (
      <main tabIndex={-1}>
        <ModelPage modelId={7} />
      </main>
    );
    const { user, rerender } = renderWithProviders(page(), { auth: editorAuth() });
    await title();
    await user.click(screen.getByRole('button', { name: `Actions for ${model.classes[0]!.code}` }));
    await user.click(await screen.findByRole('menuitem', { name: 'History of this class' }));
    const href = `/catalog/${model.id}?tab=history&class=${model.classes[0]!.id}`;
    expect(mockRouter.push).toHaveBeenCalledWith(href);
    await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument());
    openUrl(href);
    rerender(page());
    await screen.findByText('No changes yet');
    await waitFor(() => expect(screen.getByRole('main')).toHaveFocus());
  });

  it('goes back to the list after a delete', async () => {
    const { user } = open('classes', {
      editor: true,
      api: { 'DELETE /catalog/models/7': undefined },
    });
    await title();
    await user.click(screen.getByRole('button', { name: 'Actions for ACU**X' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Delete' }));
    const dialog = within(await screen.findByRole('alertdialog'));
    await user.click(dialog.getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(mockRouter.push).toHaveBeenCalledWith('/catalog'));
  });
});

describe('classes', () => {
  it('adds a class whose size was not in the list yet', async () => {
    const { user, calls } = open('classes', {
      editor: true,
      api: {
        'POST /catalog/sizes': makeSize(18, 18),
        'POST /catalog/models/7/classes': makeClass({ size: 18 }),
      },
    });
    await title();
    await user.click(screen.getByRole('button', { name: 'Add class' }));
    await user.click(await screen.findByRole('button', { name: /not in the list/ }));
    await user.type(screen.getByRole('textbox', { name: /Class \(size\)/ }), '18');
    await user.click(screen.getByRole('button', { name: 'Add and choose it' }));
    expect(await screen.findByText(/Gives the class code ACU18X/)).toBeInTheDocument();
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Add class' }));
    await waitFor(() =>
      expect(calls.find((c) => c.path === '/catalog/models/7/classes')?.body).toEqual({
        sizeId: 18,
        marketStatus: null,
      }),
    );
  });

  it('offers only the sizes the model does not have, retired classes included', async () => {
    const { user } = open('classes', { editor: true });
    await title();
    await user.click(screen.getByRole('button', { name: 'Add class' }));
    const field = await screen.findByRole('combobox', { name: /^Class/ });
    await waitFor(() => expect(field).toBeEnabled());
    await user.click(field);
    const options = await screen.findAllByRole('option');
    expect(options.map((o) => o.textContent)).toEqual(['35']);
  });

  it('keeps the chosen status when somebody else saved first, and saves it again on top', async () => {
    const theirs = makeModel({
      classes: [makeClass({ marketStatus: 'discontinued', updatedAt: T1, updatedBy: OTHER })],
    });
    const { user, calls } = open('classes', {
      editor: true,
      api: conflictApi('/catalog/classes/250', theirs, makeClass({ marketStatus: 'new' })),
    });
    await title();
    await user.click(screen.getByRole('button', { name: 'Actions for ACU25X' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Change market status' }));
    await user.click(await screen.findByRole('combobox', { name: 'Market status' }));
    await user.click(await screen.findByRole('option', { name: 'New' }));
    await user.click(screen.getByRole('button', { name: 'Save' }));
    const notice = await screen.findByRole('alert');
    expect(notice).toHaveTextContent('Demo Manager saved a change');
    expect(screen.getByRole('combobox', { name: 'Market status' })).toHaveTextContent('New');
    const again = within(notice).getByRole('button', { name: 'Apply mine again' });
    await waitFor(() => expect(again).toBeEnabled());
    await user.click(within(notice).getByRole('button', { name: 'Show the new value' }));
    expect(notice).toHaveTextContent('Discontinued');
    await user.click(again);
    await waitFor(() => expect(patches(calls)[1]).toEqual({ marketStatus: 'new', updatedAt: T1 }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });
});

describe('editing the model', () => {
  const edit = async (api: Record<string, unknown> = {}) => {
    const view = open('status', { editor: true, api });
    await title();
    await view.user.click(screen.getByRole('button', { name: 'Edit ACU**X' }));
    return { ...view, dialog: within(await screen.findByRole('dialog')) };
  };

  it('sends only what changed, and nothing when nothing changed', async () => {
    const { user, dialog, calls } = await edit({ 'PATCH /catalog/models/7': model });
    await user.click(dialog.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(patches(calls)).toEqual([]);
    await user.click(screen.getByRole('button', { name: 'Edit ACU**X' }));
    await user.type(await screen.findByRole('textbox', { name: /Note/ }), 'checked');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(patches(calls)).toEqual([{ remark: 'checked', updatedAt: model.updatedAt }]),
    );
  });

  it('keeps my values after a 409, shows theirs, and applies mine on top', async () => {
    const theirs = makeModel({ gen: 'Gen 5', updatedAt: T1, updatedBy: OTHER });
    const { user, dialog, calls } = await edit(
      conflictApi('/catalog/models/7', theirs, makeModel({ remark: 'mine' })),
    );
    await user.type(dialog.getByRole('textbox', { name: /Note/ }), 'mine');
    await user.click(dialog.getByRole('button', { name: 'Save' }));
    const notice = await dialog.findByRole('alert');
    expect(notice).toHaveTextContent('Demo Manager saved a change');
    expect(dialog.getByRole('textbox', { name: /Note/ })).toHaveValue('mine');
    expect(dialog.getByRole('button', { name: 'Save' })).toBeDisabled();
    const show = within(notice).getByRole('button', { name: 'Show the new value' });
    await waitFor(() => expect(show).toBeEnabled());
    await user.click(show);
    expect(show).toHaveAttribute('aria-expanded', 'true');
    expect(notice).toHaveTextContent('GenGen 5');
    await user.click(within(notice).getByRole('button', { name: 'Apply mine again' }));
    await waitFor(() => expect(patches(calls)[1]).toEqual({ remark: 'mine', updatedAt: T1 }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });
});

describe('status and history', () => {
  const history = [
    makeEntry({ id: 3 }),
    makeEntry({
      id: 2,
      operationId: 'op-0',
      entityType: 'class',
      entityId: 250,
      classId: 250,
      size: 25,
      action: 'created',
      before: null,
      after: { code: 'ACU25X', size: 25 },
    }),
    makeEntry({
      id: 1,
      operationId: 'op-0',
      action: 'created',
      before: null,
      after: { code: 'ACU**X', markets: ['TH'], marketStatus: 'new', gen: 'Gen 4' },
    }),
  ];

  it('tells which classes differ and who changed the status last', async () => {
    open('status', { api: { 'GET /catalog/history': history } });
    expect(await screen.findByText(/^Demo Lead, /)).toBeInTheDocument();
    expect(screen.getByText('Class 25').nextElementSibling).toHaveTextContent('Same as the model');
    expect(screen.getByText('Class 60').nextElementSibling).toHaveTextContent('New');
  });

  it('shows person, value before and after, and folds what was saved together', async () => {
    const { user } = open('history', { api: { 'GET /catalog/history': history } });
    const single = (await screen.findByRole('cell', { name: /Market status/ })).closest('tr')!;
    expect(
      within(single)
        .getAllByRole('cell')
        .map((c) => c.textContent)
        .slice(1),
    ).toEqual(['ACU**XMarket status', 'New', 'Current', '—']);
    expect(single).toHaveTextContent('Demo Lead');
    expect(screen.getByText('3 changes, newest first')).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Reason or source' })).toBeInTheDocument();
    const toggle = screen.getByRole('button', { name: 'Show 2 changes' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    // Saved together: the model first, then its classes.
    expect(toggle.closest('tr')).toHaveTextContent('ACU**XAdded—ACU**X, Class 25');
    await user.click(toggle);
    expect(screen.getByRole('cell', { name: 'ACU25X' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Hide 2 changes' })).toBeInTheDocument();
  });

  it('shows the values of a small edit without a click', async () => {
    const edit = (id: number, before: object, after: object) =>
      makeEntry({ id, operationId: 'op-9', action: 'updated', before, after });
    open('history', {
      api: {
        'GET /catalog/history': [
          edit(9, { gen: 'Gen 4' }, { gen: 'Gen 5' }),
          edit(8, { marketStatus: 'new' }, { marketStatus: 'current' }),
        ],
      },
    });
    expect(await screen.findByRole('button', { name: 'Hide 2 changes' })).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: 'Gen 5' })).toBeInTheDocument();
  });
});
