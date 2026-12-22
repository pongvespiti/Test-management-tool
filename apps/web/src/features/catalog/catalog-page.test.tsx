import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { screen, waitFor, within } from '@testing-library/react';
import { toast } from 'sonner';
import { apiError, followUrl, mockApi, openUrl, urlParams } from '@/features/cases/test-utils';
import { setCurrentLocale } from '@/lib/i18n/current';
import { renderWithProviders } from '@/test/render';
import { CatalogPage } from './catalog-page';
import { editorAuth, makeClass, makeModel, makeSize } from './test-fixtures';

const models = [
  makeModel(),
  makeModel({
    id: 8,
    refNo: 'FAM-08',
    code: 'ACN**F',
    markets: ['VN'],
    marketStatus: 'new',
    gen: 'Gen 5',
    classes: [],
  }),
  makeModel({
    id: 9,
    refNo: 'FAM-09',
    code: 'ACR**R',
    retiredAt: '2026-12-10T03:00:00.000Z',
    classes: [makeClass({ size: 18 })],
  }),
];
const sizes = [
  makeSize(1, 25),
  makeSize(2, 35),
  makeSize(3, 71, { retiredAt: '2026-12-10T03:00:00.000Z' }),
];

const routesWith = (extra: Record<string, unknown> = {}) => ({
  'GET /catalog/models': models,
  'GET /catalog/sizes': sizes,
  ...extra,
});
const codes = () =>
  screen
    .getAllByRole('row')
    .slice(1)
    .map((row) => within(row).getByRole('link').textContent);

function open(url = '/catalog', { editor = false, api = routesWith() } = {}) {
  openUrl(url);
  const { calls } = mockApi(api);
  const view = renderWithProviders(<CatalogPage />, editor ? { auth: editorAuth() } : {});
  /** The page as it is after the router followed the address. */
  const sync = () => {
    followUrl();
    view.rerender(<CatalogPage />);
  };
  return { calls, ...view, sync };
}

describe('AC models list', () => {
  afterEach(() => setCurrentLocale('en'));

  it('lists the models in use by code, with markets, status, classes, gen and reference', async () => {
    open();
    const link = await screen.findByRole('link', { name: 'ACU**X' });
    expect(link).toHaveAttribute('href', '/catalog/7');
    expect(codes()).toEqual(['ACN**F', 'ACU**X']);
    const row = link.closest('tr')!;
    for (const text of ['TH, TW', 'Current', 'Class 60: New', '25', '60', 'Gen 4', 'FAM-07'])
      expect(within(row).getByText(text)).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('2 of 2 models');
  });

  it('gives people who only read no button to change anything', async () => {
    open();
    await screen.findByRole('link', { name: 'ACU**X' });
    expect(screen.queryByRole('button', { name: 'Add model' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Manage lists' })).not.toBeInTheDocument();
  });

  it('filters by the market in the address and counts what is left', async () => {
    open('/catalog?market=VN');
    await screen.findByRole('link', { name: 'ACN**F' });
    expect(codes()).toEqual(['ACN**F']);
    expect(screen.getByRole('status')).toHaveTextContent('1 of 2 models');
  });

  it('lists the models of any chosen market', async () => {
    const { user, sync } = open();
    await screen.findByRole('link', { name: 'ACU**X' });
    await user.click(screen.getByRole('button', { name: 'Filter' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Market' }));
    await user.click(await screen.findByRole('checkbox', { name: /TW/ }));
    sync();
    await waitFor(() => expect(codes()).toEqual(['ACU**X']));
    await user.click(screen.getByRole('checkbox', { name: /VN/ }));
    sync();
    await waitFor(() => expect(codes()).toEqual(['ACN**F', 'ACU**X']));
    expect(urlParams()['market']).toBe('TW,VN');
  });

  it('lists the models of any chosen market status', async () => {
    const { user, sync } = open();
    await screen.findByRole('link', { name: 'ACU**X' });
    await user.click(screen.getByRole('button', { name: 'Filter' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Market status' }));
    await user.click(await screen.findByRole('checkbox', { name: /New/ }));
    sync();
    await waitFor(() => expect(codes()).toEqual(['ACN**F']));
    await user.click(screen.getByRole('checkbox', { name: /Current/ }));
    sync();
    await waitFor(() => expect(codes()).toEqual(['ACN**F', 'ACU**X']));
    expect(urlParams()['status']).toBe('new,current');
  });

  it('chooses a quick view and the retired models, and puts them in the address', async () => {
    const { user, sync } = open();
    await screen.findByRole('link', { name: 'ACU**X' });
    await user.click(screen.getByRole('button', { name: /^IDs missing/ }));
    sync();
    expect(urlParams()['view']).toBe('ids_missing');
    await waitFor(() => expect(codes()).toEqual(['ACU**X']));
    await user.click(screen.getByRole('button', { name: /^All/ }));
    sync();

    await user.click(screen.getByRole('button', { name: 'Filter' }));
    await user.click(await screen.findByRole('menuitem', { name: /Retired models/ }));
    await user.click(await screen.findByRole('checkbox', { name: /Only retired models/ }));
    sync();
    await waitFor(() => expect(codes()).toEqual(['ACR**R']));
    expect(urlParams()['retired']).toBe('true');
    expect(screen.getAllByText('Retired').length).toBeGreaterThan(0);
  });

  it('says when nothing matches and clears the filters, keeping the sort', async () => {
    const { user, sync } = open('/catalog?q=zzz&sort=gen&dir=desc');
    expect(await screen.findByText('No models match')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Clear filters' }));
    sync();
    await waitFor(() => expect(codes()).toEqual(['ACN**F', 'ACU**X']));
    expect(urlParams()).toEqual({ sort: 'gen', dir: 'desc' });
  });

  it('explains an empty catalog to a reader and offers the first model to an editor', async () => {
    const api = routesWith({ 'GET /catalog/models': [] });
    const { unmount } = open('/catalog', { api });
    expect(await screen.findByText('A lead or manager adds the models.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Add model' })).not.toBeInTheDocument();
    unmount();
    open('/catalog', { api, editor: true });
    await screen.findByText('No AC models yet');
    expect(screen.getAllByRole('button', { name: 'Add model' })).toHaveLength(2);
  });

  it('shows a failure with a way to try again', async () => {
    open('/catalog', {
      api: routesWith({
        'GET /catalog/models': () => apiError(503, 'DB', 'Database is not reachable'),
      }),
    });
    expect(await screen.findByText('Database is not reachable')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });
});

describe('Add model', () => {
  const openDialog = async (extra: Record<string, unknown> = {}) => {
    const view = open('/catalog', { editor: true, api: routesWith(extra) });
    await screen.findByRole('link', { name: 'ACU**X' });
    await view.user.click(screen.getByRole('button', { name: 'Add model' }));
    const dialog = within(await screen.findByRole('dialog'));
    await dialog.findByRole('checkbox', { name: '25' });
    return { ...view, dialog };
  };
  const posts = (calls: { method: string; path: string; body: unknown }[], path: string) =>
    calls.filter((c) => c.method === 'POST' && c.path === path).map((c) => c.body);

  it('creates a model with a new market, a new gen and a new size', async () => {
    const success = jest.spyOn(toast, 'success');
    const { user, dialog, calls } = await openDialog({
      'POST /catalog/sizes': makeSize(9, 18),
      'POST /catalog/models': makeModel({ id: 10, code: 'ACK**A' }),
    });
    await user.type(dialog.getByRole('textbox', { name: /Model code/ }), 'ack**a');
    await user.click(dialog.getByRole('button', { name: 'Add market' }));
    await user.type(dialog.getByRole('textbox', { name: 'New market' }), 'jp{Enter}');
    expect(dialog.getByRole('checkbox', { name: 'JP' })).toBeChecked();
    expect(dialog.getByRole('button', { name: 'Add market' })).toHaveFocus();
    await user.click(dialog.getByRole('checkbox', { name: 'TH' }));
    await user.click(dialog.getByRole('button', { name: 'Add gen' }));
    await user.type(dialog.getByRole('textbox', { name: 'New gen' }), 'Gen 6{Enter}');
    await user.click(dialog.getByRole('radio', { name: 'New' }));
    await user.click(dialog.getByRole('checkbox', { name: '25' }));
    await user.click(dialog.getByRole('button', { name: 'Add size' }));
    await user.type(dialog.getByRole('textbox', { name: 'New size' }), '18{Enter}');
    await waitFor(() => expect(posts(calls, '/catalog/sizes')).toEqual([{ size: 18 }]));
    // Nothing of this sent the form itself.
    expect(posts(calls, '/catalog/models')).toEqual([]);
    expect(await dialog.findByText(/Creates .*ACK25A/)).toBeInTheDocument();

    await user.click(dialog.getByRole('button', { name: 'Add model' }));
    await waitFor(() =>
      expect(posts(calls, '/catalog/models')).toEqual([
        {
          code: 'ACK**A',
          markets: ['JP', 'TH'],
          marketStatus: 'new',
          gen: 'Gen 6',
          remark: null,
          sizeIds: [1, 9],
        },
      ]),
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(success).toHaveBeenCalledWith('ACK**A added.', expect.anything());
  });

  it('does not offer a retired size and says so when it is typed again', async () => {
    const { user, dialog } = await openDialog({
      'POST /catalog/sizes': () =>
        apiError(409, 'CATALOG_SIZE_TAKEN', 'Size 71 is already in the list', { size: 71 }),
    });
    expect(dialog.queryByRole('checkbox', { name: '71' })).not.toBeInTheDocument();
    await user.click(dialog.getByRole('button', { name: 'Add size' }));
    await user.type(dialog.getByRole('textbox', { name: 'New size' }), '71{Enter}');
    expect(await dialog.findByRole('alert')).toHaveTextContent(/Class 71 .* retired/);
  });

  it('closes only the small field with Escape, not the dialog', async () => {
    const { user, dialog } = await openDialog();
    await user.type(dialog.getByRole('textbox', { name: /Model code/ }), 'ACK');
    await user.click(dialog.getByRole('button', { name: 'Add market' }));
    await user.type(dialog.getByRole('textbox', { name: 'New market' }), 'x{Escape}');
    expect(dialog.queryByRole('textbox', { name: 'New market' })).not.toBeInTheDocument();
    expect(dialog.getByRole('textbox', { name: /Model code/ })).toHaveValue('ACK');
  });

  it('names what is missing and sends nothing', async () => {
    const { user, dialog, calls } = await openDialog();
    await user.type(dialog.getByRole('textbox', { name: /Model code/ }), 'ACK25A');
    await user.click(dialog.getByRole('button', { name: 'Add model' }));
    expect(
      await dialog.findByText(
        'Use letters, digits, - and /, with ** once in the place of the size',
      ),
    ).toBeInTheDocument();
    expect(dialog.getByText('Choose at least one market')).toBeInTheDocument();
    expect(posts(calls, '/catalog/models')).toEqual([]);
  });

  it('shows a taken code at the field and keeps the form', async () => {
    const { user, dialog } = await openDialog({
      'POST /catalog/models': () =>
        apiError(409, 'CATALOG_CODE_TAKEN', 'The code ACU**X exists already', { code: 'ACU**X' }),
    });
    const code = dialog.getByRole('textbox', { name: /Model code/ });
    await user.type(code, 'ACU**X');
    await user.click(dialog.getByRole('checkbox', { name: 'TH' }));
    await user.click(dialog.getByRole('combobox', { name: /Gen/ }));
    await user.click(await screen.findByRole('option', { name: 'Gen 4' }));
    await user.click(dialog.getByRole('radio', { name: 'New' }));
    await user.click(dialog.getByRole('button', { name: 'Add model' }));
    expect(await dialog.findByText('ACU**X is already in the catalog')).toBeInTheDocument();
    expect(code).toHaveValue('ACU**X');
  });
});
