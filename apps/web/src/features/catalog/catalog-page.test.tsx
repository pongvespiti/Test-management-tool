import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { screen, waitFor, within } from '@testing-library/react';
import { toast } from 'sonner';
import { apiError, followUrl, mockApi, openUrl, urlParams } from '@/features/cases/test-utils';
import { setCurrentLocale } from '@/lib/i18n/current';
import { renderWithProviders } from '@/test/render';
import { CatalogPage } from './catalog-page';
import {
  editorAuth,
  makeClass,
  makeClassWithSets,
  makeModel,
  makePeriod,
  makeSet,
  makeSize,
  makeSupport,
  makeVersion,
} from './test-fixtures';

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
  'GET /catalog/server-support': { features: [], models: [] },
  'GET /app-versions': [],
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
    expect(screen.queryByRole('link', { name: 'Import from Excel' })).not.toBeInTheDocument();
  });

  it('gives editors the import, also for an empty list', async () => {
    const { unmount } = open('/catalog', { editor: true });
    const link = await screen.findByRole('link', { name: 'Import from Excel' });
    expect(link).toHaveAttribute('href', '/catalog/import');
    unmount();
    open('/catalog', { editor: true, api: routesWith({ 'GET /catalog/models': [] }) });
    expect(await screen.findByText('No AC models yet')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Import from Excel' })).toBeInTheDocument();
  });

  it('names the last import and flags the models it did not have', async () => {
    const last = { id: 3, fileName: 'spec.xlsx', importedAt: '2026-12-18T04:00:00.000Z' };
    open('/catalog', {
      api: routesWith({
        'GET /catalog/imports': [last],
        'GET /catalog/models': [
          makeModel(),
          makeModel({ id: 8, code: 'ACN**F', missingSince: last }),
        ],
      }),
    });
    expect(await screen.findByText(/Last import Dec 18, 2026/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'See what changed' })).toHaveAttribute(
      'href',
      '/catalog/imports?import=3',
    );
    const row = screen.getByRole('link', { name: 'ACN**F' }).closest('tr')!;
    expect(within(row).getByText('Not in the last file')).toBeInTheDocument();
    expect(screen.getAllByText('Not in the last file')).toHaveLength(1);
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

  it('shows what waits for approval above the list, in the row and as a quick view', async () => {
    const [ac, other, retired] = models;
    const asked = [{ ...ac!, waiting: 2 }, other!, { ...retired!, waiting: 1 }];
    const { user, sync } = open('/catalog?market=VN', {
      api: routesWith({ 'GET /catalog/models': asked }),
    });
    const work = await screen.findByRole('group', { name: 'Work to do, items' });
    // The number of the menu: the request of the retired model counts.
    const total = within(work).getByRole('button', { name: '3 Waiting for approval' });
    expect(within(work).getAllByRole('button')).toHaveLength(1);
    await user.click(total);
    sync();
    expect(urlParams()).toEqual({ view: 'waiting' });
    await waitFor(() => expect(codes()).toEqual(['ACR**R', 'ACU**X']));
    expect(screen.getByRole('status')).toHaveTextContent('2 of 3 models');
    expect(screen.getByRole('button', { name: 'Waiting for approval 2' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    const row = screen.getByRole('link', { name: 'ACU**X' }).closest('tr')!;
    expect(within(row).getByText('Waiting for approval 2')).toBeInTheDocument();
  });

  it('has no block and no pill when nothing waits', async () => {
    open();
    await screen.findByRole('link', { name: 'ACU**X' });
    expect(screen.queryByText('Work to do, items')).not.toBeInTheDocument();
    const table = screen.getByRole('table');
    expect(within(table).queryByText(/Waiting for approval/)).not.toBeInTheDocument();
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

describe('SW/EEPROM IDs in the list', () => {
  afterEach(() => {
    localStorage.clear();
    setCurrentLocale('en');
  });

  const all = makePeriod();
  const partly = makePeriod({ set: makeSet({ id: 42, eepromOutdoor: '', swOutdoor: 'SW-4120' }) });
  const withIds = [
    makeModel({
      classes: [
        makeClassWithSets([all]),
        makeClassWithSets([all], { size: 35 }),
        makeClassWithSets([partly], { size: 50 }),
        makeClass({ size: 60 }),
      ],
    }),
    makeModel({ id: 8, code: 'ACN**F', markets: ['VN'], classes: [makeClass({ size: 18 })] }),
  ];
  const api = routesWith({ 'GET /catalog/models': withIds });
  const chips = async () => {
    const row = (await screen.findByRole('link', { name: 'ACU**X' })).closest('tr')!;
    return { row, items: within(within(row).getByRole('list', { name: 'Classes' })) };
  };

  it('says for each class in words whether its IDs are complete, and counts them', async () => {
    open('/catalog', { api });
    const { row, items } = await chips();
    expect(items.getAllByRole('listitem').map((c) => c.textContent)).toEqual([
      '25: all 4 IDs recorded',
      '35: all 4 IDs recorded',
      '50: IDs missing',
      '60: IDs missing',
    ]);
    expect(row).toHaveTextContent('2 of 4 with all 4 IDs');
    const key = within(screen.getByRole('list', { name: 'Key' }));
    expect(key.getAllByRole('listitem')).toHaveLength(2);
  });

  it('finds models by an ID, says which class has it and where, and what it cannot find', async () => {
    const { user, sync } = open('/catalog', { api });
    await screen.findByRole('link', { name: 'ACU**X' });
    await user.click(screen.getByRole('button', { name: 'Filter' }));
    await user.click(await screen.findByRole('menuitem', { name: 'SW/EEPROM' }));
    await user.type(await screen.findByRole('textbox', { name: 'SW/EEPROM' }), 'sw-4120{Enter}');
    sync();
    expect(urlParams()).toEqual({ ids: 'sw-4120' });
    await waitFor(() => expect(codes()).toEqual(['ACU**X']));
    const { row } = await chips();
    expect(row).toHaveTextContent('Classes 25, 35, 50: SW indoor SW-4120');
    // The ID is one box, so that a narrow column does not break it at its hyphen.
    expect(within(row).getAllByText('SW-4120')[0]).toHaveClass('inline-block');
    expect(row).toHaveTextContent('Class 50: SW outdoor SW-4120');
    expect(
      screen.getByText('2 classes have no IDs recorded, so this filter cannot find them.'),
    ).toBeInTheDocument();
    expect(screen.getByText('found by the ID filter')).toBeInTheDocument();
  });

  it('takes the text at once, then closes and gives the focus back', async () => {
    const { user, sync } = open('/catalog', { api });
    await screen.findByRole('link', { name: 'ACU**X' });
    const add = screen.getByRole('button', { name: 'Filter' });
    await user.click(add);
    (await screen.findByRole('menuitem', { name: 'SW/EEPROM' })).focus();
    await user.keyboard('{Enter}');
    await user.keyboard('sw-41{Enter}');
    sync();
    expect(urlParams()).toEqual({ ids: 'sw-41' });
    const typed = () => screen.queryByRole('textbox', { name: 'SW/EEPROM' });
    await waitFor(() => expect(typed()).not.toBeInTheDocument());
    await waitFor(() => expect(add).toHaveFocus());

    const chip = screen.getByRole('button', { name: 'Change filter SW/EEPROM' });
    await user.click(chip);
    await waitFor(() => expect(typed()).toHaveFocus());
    expect(typed()).toHaveValue('sw-41');
    await user.keyboard('20');
    await user.click(screen.getByRole('button', { name: 'Show matches' }));
    sync();
    expect(urlParams()).toEqual({ ids: 'sw-4120' });
    await waitFor(() => expect(typed()).not.toBeInTheDocument());
    await waitFor(() => expect(chip).toHaveFocus());

    // Without text the filter and its chip go; the focus moves to "+ Filter".
    await user.click(chip);
    await user.clear(typed()!);
    await user.keyboard('{Enter}');
    sync();
    await waitFor(() => expect(chip).not.toBeInTheDocument());
    await waitFor(() => expect(add).toHaveFocus());
  });

  it('opens from an address with the filter and removes it with its chip', async () => {
    const { user, sync } = open('/catalog?ids=ee-1180&market=TH', { api });
    await screen.findByRole('link', { name: 'ACU**X' });
    // The model of another market is not part of the count.
    expect(screen.getByText(/^1 class has no IDs recorded/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^Remove.*SW\/EEPROM/ }));
    sync();
    expect(urlParams()).toEqual({ market: 'TH' });
    expect(screen.queryByText(/no IDs recorded/)).not.toBeInTheDocument();
  });

  it('does not look for an ID in the plain search', async () => {
    open('/catalog?q=SW-4120', { api });
    expect(await screen.findByText('No models match')).toBeInTheDocument();
  });

  it('words the chips and the match in Thai', async () => {
    setCurrentLocale('th');
    localStorage.setItem('tmt.locale', 'th');
    open('/catalog?ids=EE-2214', { api });
    const row = (await screen.findByRole('link', { name: 'ACU**X' })).closest('tr')!;
    expect(row).toHaveTextContent('2 จาก 4');
    expect(row).toHaveTextContent('คลาส 25, 35, 50: EEPROM คอยล์เย็น EE-2214');
  });
});

describe('App support in the list', () => {
  afterEach(() => {
    localStorage.clear();
    setCurrentLocale('en');
  });

  const at = '2026-12-01T00:00:00.000Z';
  const out = makeVersion(7, '1.1.7', { releasedOn: '2026-12-01' });
  const next = makeVersion(8, '1.1.8', { targetOn: '2027-01-20' });
  const partly = makePeriod({ set: makeSet({ id: 42, eepromOutdoor: '' }) });
  const planned = [
    makeModel({
      id: 1,
      code: 'ACA**H',
      appSupport: makeSupport('supported', out, at),
      classes: [makeClassWithSets([makePeriod()]), makeClass({ size: 60 })],
    }),
    makeModel({
      id: 2,
      code: 'ACB**H',
      markets: ['VN'],
      appSupport: makeSupport('planned', next, at),
      classes: [makeClassWithSets([makePeriod()])],
    }),
    makeModel({
      id: 3,
      code: 'ACC**H',
      appSupport: makeSupport('planned', out, at),
      classes: [makeClassWithSets([partly])],
    }),
    makeModel({ id: 4, code: 'ACD**H', appSupport: null, classes: [] }),
    // Out of use: in no number of the strip.
    makeModel({ id: 5, code: 'ACE**H', retiredAt: at, appSupport: null }),
  ];
  const api = routesWith({ 'GET /catalog/models': planned });
  const strip = (name: string) => within(screen.getByRole('group', { name }));
  const texts = (group: ReturnType<typeof strip>) =>
    group.getAllByText(/^[0-9]+$/).map((n) => n.parentElement!.textContent);

  it('shows the app support of each model after its market status', async () => {
    open('/catalog', { api });
    await screen.findByRole('link', { name: 'ACA**H' });
    const heads = screen.getAllByRole('columnheader').map((h) => h.textContent);
    expect(heads.slice(1, 4)).toEqual(['Market status', 'App support', 'Classes with IDs']);
    const cells = screen
      .getAllByRole('row')
      .slice(1)
      .map((row) => within(row).getAllByRole('cell')[2]!.textContent);
    expect(cells).toEqual([
      'Supported since 1.1.7',
      'Planned for 1.1.8',
      '1.1.7 is out, confirm support',
      'Not set',
    ]);
  });

  it('counts the models and classes in use, whatever the filters are', async () => {
    open('/catalog?market=VN&app=planned', { api });
    await screen.findByRole('link', { name: 'ACB**H' });
    expect(codes()).toEqual(['ACB**H']);
    expect(texts(strip('App support, models'))).toEqual([
      '1 Supported',
      '2 Planned',
      '0 Not planned',
      '1 Not set',
    ]);
    expect(texts(strip('SW/EEPROM IDs, 4 classes'))).toEqual([
      '2 with all 4',
      '1 with some',
      '1 with none',
    ]);
  });

  it('opens exactly the models of a number, in the place of the other filters', async () => {
    const { user, sync } = open('/catalog?market=VN&q=zzz&sort=gen', { api });
    await screen.findByText('No models match');
    await user.click(screen.getByRole('button', { name: '2 Planned' }));
    sync();
    expect(urlParams()).toEqual({ app: 'planned', sort: 'gen' });
    await waitFor(() => expect(codes()).toEqual(['ACB**H', 'ACC**H']));

    const ids = strip('SW/EEPROM IDs, 4 classes');
    expect(ids.getAllByRole('button').map((b) => b.textContent)).toEqual([
      '1 with some',
      '1 with none',
    ]);
    for (const name of ['1 with some', '1 with none']) {
      await user.click(ids.getByRole('button', { name }));
      sync();
      expect(urlParams()).toEqual({ view: 'ids_missing', sort: 'gen' });
    }
    await waitFor(() => expect(codes()).toEqual(['ACA**H', 'ACC**H']));
  });

  it('filters by several places in the plan, with the numbers of the strip', async () => {
    const { user, sync } = open('/catalog', { api });
    await screen.findByRole('link', { name: 'ACA**H' });
    await user.click(screen.getByRole('button', { name: 'Filter' }));
    await user.click(await screen.findByRole('menuitem', { name: 'App support' }));
    const menu = within(await screen.findByRole('group', { name: 'Filter by app support' }));
    expect(menu.getAllByRole('listitem').map((o) => o.textContent)).toEqual([
      'Supported1',
      'Planned2',
      'Not planned0',
      'Not set1',
    ]);
    await user.click(menu.getByRole('checkbox', { name: /^Not set/ }));
    sync();
    await user.click(menu.getByRole('checkbox', { name: /^Supported/ }));
    sync();
    expect(urlParams()).toEqual({ app: 'supported,not_set' });
    await waitFor(() => expect(codes()).toEqual(['ACA**H', 'ACD**H']));
    await user.keyboard('{Escape}');
    const chip = screen.getByRole('button', { name: 'Change filter App support' });
    expect(chip).toHaveTextContent('Supported, +1');
    await user.click(screen.getByRole('button', { name: /^Remove.*App support/ }));
    sync();
    expect(urlParams()).toEqual({});
  });

  it('clears the filter App support with the others', async () => {
    const { user, sync } = open('/catalog?app=not_planned', { api });
    await screen.findByText('No models match');
    await user.click(screen.getByRole('button', { name: 'Clear filters' }));
    sync();
    expect(urlParams()).toEqual({});
  });

  it('shows no numbers without models', async () => {
    open('/catalog', { api: routesWith({ 'GET /catalog/models': [] }) });
    await screen.findByText('No AC models yet');
    expect(screen.queryByRole('group', { name: 'App support, models' })).not.toBeInTheDocument();
  });

  it('is in Thai', async () => {
    setCurrentLocale('th');
    localStorage.setItem('tmt.locale', 'th');
    open('/catalog?app=not_set,planned', { api });
    await screen.findByRole('link', { name: 'ACB**H' });
    expect(texts(strip('รองรับในแอป (รุ่น)'))).toEqual([
      '1 รองรับแล้ว',
      '2 มีแผน',
      '0 ไม่อยู่ในแผน',
      '1 ยังไม่ระบุ',
    ]);
    expect(texts(strip('SW/EEPROM (4 คลาส)'))).toEqual([
      '2 ครบ 4 เลข',
      '1 มีบางเลข',
      '1 ยังไม่มีเลข',
    ]);
    expect(screen.getByText('มีแผน, +1')).toBeInTheDocument();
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
          fitment: 'unknown',
          remoteCode: null,
          manualUrl: null,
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

describe('?lists=functions, the link for a missing function', () => {
  const api = routesWith({ 'GET /catalog/functions': [] });

  it('opens Manage lists for an editor and leaves the address with it', async () => {
    const { user, sync } = open('/catalog?lists=functions', { editor: true, api });
    await screen.findByRole('dialog', { name: 'Manage lists' });
    await user.keyboard('{Escape}');
    expect(urlParams()).toEqual({});
    sync();
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('does nothing for a reader', async () => {
    open('/catalog?lists=functions', { api });
    await screen.findByRole('link', { name: 'ACU**X' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
