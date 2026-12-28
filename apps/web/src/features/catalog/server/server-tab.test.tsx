import { afterEach, describe, expect, it } from '@jest/globals';
import { screen, waitFor, within } from '@testing-library/react';
import type { CatalogModelDetailDTO, CatalogServerValueDTO } from '@tmt/shared';
import { apiError, mockApi, openUrl, urlParams } from '@/features/cases/test-utils';
import { renderWithProviders } from '@/test/render';
import {
  editorAuth,
  makeFeature,
  makeModel,
  makeServerEntry,
  makeServerValue,
  makeVersion,
  serverTeamAuth,
} from '../test-fixtures';
import { ServerTab } from './server-tab';

const V7 = makeVersion(7, '1.1.7', { releasedOn: '2026-12-01' });
const V8 = makeVersion(8, '1.1.8');
const FEATURES = [
  { id: 1, name: 'Air card', nameTh: 'แอร์การ์ด' },
  { id: 2, name: 'GPS Interlock', nameTh: null },
];
/** Classes 25 (250) and 60 (600), markets TH and TW. */
const model = makeModel();

function open({
  auth,
  values = [],
  of = model,
  url = '/catalog/7?tab=server',
  api = {},
}: {
  auth?: ReturnType<typeof editorAuth>;
  values?: CatalogServerValueDTO[];
  of?: CatalogModelDetailDTO;
  url?: string;
  api?: Record<string, unknown>;
} = {}) {
  openUrl(url);
  const { calls } = mockApi({
    'GET /app-versions': [V8, V7],
    'GET /catalog/server-support': { features: FEATURES, models: [{ modelId: 7, values }] },
    'GET /catalog/server-features': [],
    'GET /catalog/history': [],
    ...api,
  });
  return { calls, ...renderWithProviders(<ServerTab model={of} />, auth ? { auth } : {}) };
}
const row = async (name: string) => (await screen.findByRole('cell', { name })).closest('tr')!;
const cells = async (name: string) =>
  within(await row(name))
    .getAllByRole('cell')
    .map((c) => c.textContent);

describe('tab Server features', () => {
  afterEach(() => window.localStorage.removeItem('tmt.locale'));

  it('shows the whole model and the value of each class, planned and not recorded apart', async () => {
    open({ values: [makeServerValue(250, V8), makeServerValue(600, V8)] });
    expect(await cells('Air card')).toEqual([
      'Air card',
      'Will be on in 1.1.8. 1.1.8 is not released yet',
      'Will be on in 1.1.8all classes',
    ]);
    expect(await cells('GPS Interlock')).toEqual([
      'GPS Interlock',
      'Not recorded',
      'Not recordedall classes',
    ]);
    expect(
      screen.getByText('The app is now 1.1.7. 1.1.8 is planned for Jan 20, 2027.'),
    ).toBeInTheDocument();
    for (const name of [/^Edit/, /^Manage/])
      expect(screen.queryByRole('button', { name })).not.toBeInTheDocument();
    expect(screen.queryByRole('note')).not.toBeInTheDocument();
    expect(screen.queryByText(/^Last change/)).not.toBeInTheDocument();
  });

  it('joins equal classes, and lists a market that differs below them', async () => {
    open({
      values: [
        makeServerValue(250, V7),
        makeServerValue(600, 'off'),
        makeServerValue(250, 'off', { market: 'TW' }),
      ],
    });
    const lines = within(await row('Air card'))
      .getAllByRole('listitem')
      .map((li) => li.textContent);
    expect(lines).toEqual(['From 1.1.7Classes25', 'OffClasses60', 'TW: OffClasses25']);
  });

  it('shows one market from the address, and all of them for one the model does not have', async () => {
    const values = [
      makeServerValue(250, V7),
      makeServerValue(600, V7),
      makeServerValue(250, 'off', { market: 'TW' }),
      makeServerValue(600, 'off', { market: 'TW' }),
    ];
    const { user, unmount } = open({ values, url: '/catalog/7?tab=server&market=TW' });
    expect((await cells('Air card'))[1]).toBe('Off');
    const choice = screen.getByRole('radiogroup', { name: 'Show values for' });
    await user.click(within(choice).getByRole('radio', { name: 'All markets' }));
    await waitFor(() => expect(urlParams()).toEqual({ tab: 'server' }));
    unmount();
    open({ values, url: '/catalog/7?tab=server&market=XX' });
    expect((await cells('Air card'))[1]).toBe('TH only, from 1.1.7');
  });

  it('has no choice of the market for a model with one', async () => {
    open({ of: makeModel({ markets: ['TH'] }) });
    await row('Air card');
    expect(screen.queryByText('Show values for')).not.toBeInTheDocument();
  });

  it('tells the server team what it may edit, and a lead nothing', async () => {
    const { unmount } = open({ auth: serverTeamAuth() });
    expect(await screen.findByRole('note')).toHaveTextContent(
      'You can edit server features, and your changes need no approval. Everything else in Products is read only for you.',
    );
    expect(screen.getByRole('link', { name: 'See all models' })).toHaveAttribute(
      'href',
      '/catalog',
    );
    unmount();
    open({ auth: editorAuth() });
    await row('Air card');
    expect(screen.queryByRole('note')).not.toBeInTheDocument();
  });

  it('opens Manage lists with only the server features for the server team', async () => {
    const { user } = open({ auth: serverTeamAuth() });
    await user.click(await screen.findByRole('button', { name: 'Manage features' }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Manage lists' }));
    expect(dialog.getAllByRole('tab')).toHaveLength(1);
  });

  it('names the last change with its sizes and leads to all of them', async () => {
    const saved = { operationId: 'a', at: '2026-12-18T09:42:00.000Z' };
    open({
      api: {
        'GET /catalog/history': [
          makeServerEntry(5, 'nothing', V8, saved),
          makeServerEntry(4, 'nothing', V8, { ...saved, size: 60 }),
          makeServerEntry(3, V8, 'nothing', { operationId: 'b' }),
        ],
      },
    });
    expect(await screen.findByText(/^Last change/)).toHaveTextContent(
      /^Last change: Air card \(classes 25, 60\), Demo Lead, Dec 18, 2026/,
    );
    // Two classes that got the same value are one change.
    expect(screen.getByRole('link', { name: 'See all 2 changes' })).toHaveAttribute(
      'href',
      '/catalog/7?tab=history&view=server',
    );
  });

  it('says what to do without classes, and without features', async () => {
    const { unmount } = open({ of: makeModel({ classes: [] }), auth: editorAuth() });
    expect(await screen.findByText('No classes yet')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Edit/ })).not.toBeInTheDocument();
    unmount();
    const none = { 'GET /catalog/server-support': { features: [], models: [] } };
    const reader = open({ api: none });
    expect(await screen.findByText('No server features in use')).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    reader.unmount();
    open({ api: none, auth: serverTeamAuth() });
    expect(await screen.findByRole('button', { name: 'Manage features' })).toBeInTheDocument();
  });

  it('offers to try again when the values cannot be read', async () => {
    let fails = true;
    const { user } = open({
      api: {
        'GET /catalog/server-support': () =>
          fails
            ? apiError(500, 'INTERNAL', 'Broken')
            : { features: FEATURES.slice(0, 1), models: [] },
      },
    });
    const again = await screen.findByRole('button', { name: /Try again|Retry/ });
    fails = false;
    await user.click(again);
    expect(await row('Air card')).toBeInTheDocument();
  });

  it('speaks Thai, with the Thai name beside the English one', async () => {
    window.localStorage.setItem('tmt.locale', 'th');
    open({ values: [makeServerValue(250, V8)] });
    const texts = await cells('Air card แอร์การ์ด');
    expect(texts[1]).toMatch(/^บางคลาส 1 จาก 2 ใน 1\.1\.8/);
    expect(
      screen.getByText('แอปตอนนี้คือ 1.1.7 ส่วน 1.1.8 กำหนดออก 20 ม.ค. 2027'),
    ).toBeInTheDocument();
  });
});
