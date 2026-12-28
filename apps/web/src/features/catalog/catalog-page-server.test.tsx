import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { screen, waitFor, within } from '@testing-library/react';
import type { CatalogServerSupportDTO } from '@tmt/shared';
import { followUrl, mockApi, openUrl, urlParams } from '@/features/cases/test-utils';
import { setCurrentLocale } from '@/lib/i18n/current';
import { renderWithProviders } from '@/test/render';
import { CatalogPage } from './catalog-page';
import { makeClass, makeModel, makeServerValue, makeVersion } from './test-fixtures';

const V7 = makeVersion(7, '1.1.7', { releasedOn: '2026-12-01' });
const V8 = makeVersion(8, '1.1.8');
const V9 = makeVersion(9, '1.1.9');

const one = (id: number, code: string, overrides = {}) =>
  makeModel({
    id,
    code,
    markets: ['TH'],
    classes: [makeClass({ id: id * 10, code: code.replace('**', '25') })],
    ...overrides,
  });
const models = [
  // Classes 25 (250) and 60 (600), markets TH and TW.
  makeModel(),
  one(8, 'ACK**D'),
  one(9, 'ACM**R'),
  one(10, 'ACN**E', { classes: [] }),
  one(11, 'ACP**S', {
    classes: [makeClass({ id: 110, code: 'ACP25S', retiredAt: '2026-12-02T00:00:00.000Z' })],
  }),
];
const feature = (id: number, name: string, nameTh: string | null = null) => ({ id, name, nameTh });
const support: CatalogServerSupportDTO = {
  features: [
    feature(1, 'Air card', 'แอร์การ์ด'),
    feature(2, 'Usage tips'),
    feature(3, 'Energy'),
    feature(4, 'Alerts'),
  ],
  models: [
    {
      modelId: 7,
      values: [
        // On for class 25 only; the other class has no value.
        makeServerValue(250, V7),
        makeServerValue(250, null, { featureId: 2 }),
        makeServerValue(600, null, { featureId: 2 }),
        makeServerValue(250, V8, { featureId: 3 }),
        makeServerValue(600, V9, { featureId: 3 }),
        makeServerValue(250, 'off', { featureId: 4 }),
        makeServerValue(600, 'off', { featureId: 4 }),
      ],
    },
    { modelId: 8, values: [makeServerValue(80, 'off')] },
    { modelId: 9, values: [makeServerValue(90, V8), makeServerValue(90, V9, { featureId: 2 })] },
  ],
};

function open(url = '/catalog', extra: Record<string, unknown> = {}) {
  openUrl(url);
  const mocked = mockApi({
    'GET /catalog/models': models,
    'GET /catalog/server-support': support,
    'GET /app-versions': [V7, V8, V9],
    ...extra,
  });
  const view = renderWithProviders(<CatalogPage />);
  const sync = () => {
    followUrl();
    view.rerender(<CatalogPage />);
  };
  return { ...mocked, ...view, sync };
}

const codes = () =>
  screen
    .getAllByRole('row')
    .slice(1)
    .map((row) => within(row).getByRole('link').textContent);
/** What the column says of a model, a text for each line, hidden parts too. */
const column = async (code: string) => {
  const row = (await screen.findByRole('link', { name: code })).closest('tr')!;
  const index = screen
    .getAllByRole('columnheader')
    .findIndex((h) => h.textContent === 'Server features');
  const cell = row.cells[index]!;
  const lines = within(cell).queryAllByRole('listitem');
  return lines.length > 0 ? lines.map((l) => l.textContent) : [cell.textContent];
};

afterEach(() => {
  setCurrentLocale('en');
  localStorage.clear();
  jest.restoreAllMocks();
});

describe('server features on AC models', () => {
  it('counts each feature in one place and names it for a screen reader', async () => {
    open();
    expect(await column('ACU**X')).toEqual([
      '2 of 4 on: Air card, for a part of the classes or markets; Usage tips',
      '1 of 4 from 1.1.8: Energy',
      '1 of 4 off: Alerts',
    ]);
    expect(await column('ACK**D')).toEqual([
      '1 of 4 off: Air card',
      'others not recorded: Usage tips; Energy; Alerts',
    ]);
    expect(await column('ACM**R')).toEqual([
      '1 of 4 from 1.1.8: Air card',
      '1 of 4 from 1.1.9: Usage tips',
      'others not recorded: Energy; Alerts',
    ]);
  });

  it('says only "Not recorded" when nothing is, and "No classes yet" without a class in use', async () => {
    open('/catalog', { 'GET /catalog/server-support': { ...support, models: [] } });
    expect(await column('ACK**D')).toEqual(['Not recorded']);
    expect(await column('ACN**E')).toEqual(['No classes yet']);
    expect(await column('ACP**S')).toEqual(['No classes yet']);
  });

  it('counts over all markets, also with a market filter', async () => {
    open('/catalog?market=TW');
    expect((await column('ACU**X'))[0]).toMatch(/^2 of 4 on/);
  });

  it('has no column and no filter without a feature in use', async () => {
    const { user } = open('/catalog?server=1:on', {
      'GET /catalog/server-support': { features: [], models: [] },
    });
    await screen.findByRole('link', { name: 'ACU**X' });
    expect(codes()).toHaveLength(5);
    expect(screen.queryByRole('columnheader', { name: 'Server features' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Filter' }));
    expect(await screen.findByRole('menuitem', { name: 'Gen' })).toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: 'Server feature' })).not.toBeInTheDocument();
  });

  it.each([
    ['1:on', ['ACU**X']],
    ['1:will_be_on', ['ACM**R']],
    ['1:off', ['ACK**D']],
    ['2:not_recorded', ['ACK**D']],
    ['1:on,off', ['ACK**D', 'ACU**X']],
    ['3:will_be_on,not_recorded', ['ACK**D', 'ACM**R', 'ACU**X']],
    // A feature that is not in use is no filter.
    ['99:on', ['ACK**D', 'ACM**R', 'ACN**E', 'ACP**S', 'ACU**X']],
  ])('opens from an address with the filter (%s)', async (server, expected) => {
    open(`/catalog?server=${server}`);
    await screen.findAllByRole('row');
    expect(codes()).toEqual(expected);
    expect(screen.getByRole('status')).toHaveTextContent(`${expected.length} of 5 models`);
    expect(screen.getByRole('button', { name: /^All/ })).toHaveTextContent(`${expected.length}`);
  });

  it('asks for a feature, then for its places with their numbers, and is removed again', async () => {
    const { user, sync } = open('/catalog?sort=gen');
    await screen.findByRole('link', { name: 'ACU**X' });
    await user.click(screen.getByRole('button', { name: 'Filter' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Server feature' }));
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    await user.click(screen.getByRole('combobox', { name: 'Server feature' }));
    await user.click(await screen.findByRole('option', { name: 'Air card' }));
    expect(screen.getAllByRole('checkbox').map((b) => b.closest('label')!.textContent)).toEqual([
      'On1',
      'Will be on1',
      'Off1',
      'Not recorded0',
    ]);
    // A feature alone is no filter yet.
    expect(urlParams()).toEqual({ sort: 'gen' });
    await user.click(screen.getByRole('checkbox', { name: /^On/ }));
    sync();
    await waitFor(() => expect(codes()).toEqual(['ACU**X']));
    await user.click(screen.getByRole('checkbox', { name: /^Off/ }));
    sync();
    expect(urlParams()['server']).toBe('1:on,off');
    expect(codes()).toEqual(['ACK**D', 'ACU**X']);
    // Another feature keeps the places.
    await user.click(screen.getByRole('combobox', { name: 'Server feature' }));
    await user.click(await screen.findByRole('option', { name: 'Alerts' }));
    sync();
    expect(urlParams()['server']).toBe('4:on,off');
    await user.keyboard('{Escape}');
    expect(screen.getByRole('button', { name: 'Change filter Server feature' })).toHaveTextContent(
      'Server feature: Alerts, On, +1',
    );
    await user.click(screen.getByRole('button', { name: 'Clear all' }));
    sync();
    expect(urlParams()).toEqual({ sort: 'gen' });
  });

  it('gives way to a number of the strip', async () => {
    const { user } = open('/catalog?server=1:on');
    await screen.findByRole('link', { name: 'ACU**X' });
    await user.click(screen.getByRole('button', { name: /Not set/ }));
    expect(urlParams()).toEqual({ app: 'not_set' });
  });

  it('shows a failure with a way to try again, never a list that the filter emptied', async () => {
    let fail = true;
    const { user } = open('/catalog?server=1:on', {
      'GET /catalog/server-support': () => (fail ? new Response('{}', { status: 500 }) : support),
    });
    const again = await screen.findByRole('button', { name: /try again|retry/i });
    expect(screen.queryByText('No models match')).not.toBeInTheDocument();
    fail = false;
    await user.click(again);
    expect(await screen.findByRole('link', { name: 'ACU**X' })).toBeInTheDocument();
  });

  it('is in Thai', async () => {
    setCurrentLocale('th');
    localStorage.setItem('tmt.locale', 'th');
    open('/catalog?server=1:not_recorded,will_be_on');
    const cell = (await screen.findByRole('link', { name: 'ACM**R' })).closest('tr')!;
    expect(within(cell).getByText(/^จะเปิด 1 จาก 4 ใน 1\.1\.8/)).toBeInTheDocument();
    expect(within(cell).getByText(/^ที่เหลือยังไม่มีข้อมูล/)).toBeInTheDocument();
    expect(
      screen.getByRole('columnheader', { name: 'ฟีเจอร์ฝั่งเซิร์ฟเวอร์' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Air card, จะเปิด, +1')).toBeInTheDocument();
  });
});
