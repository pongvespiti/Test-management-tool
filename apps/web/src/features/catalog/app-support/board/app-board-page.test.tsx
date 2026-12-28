import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { screen, waitFor, within } from '@testing-library/react';
import type { AppVersionRefDTO, CatalogModelDTO } from '@tmt/shared';
import { apiError, followUrl, mockApi, openUrl, userRef } from '@/features/cases/test-utils';
import { setCurrentLocale } from '@/lib/i18n/current';
import { renderWithProviders } from '@/test/render';
import { editorAuth, freezeToday, makeModel, makeSupport, makeVersion } from '../../test-fixtures';
import { AppBoardPage } from './app-board-page';

const T1 = '2026-12-20T07:05:00.000Z';
const V6 = makeVersion(6, '1.1.6', { targetOn: '2026-09-01', releasedOn: '2026-09-15' });
const V7 = makeVersion(7, '1.1.7', { targetOn: '2026-12-01', releasedOn: '2026-12-22' });
const V8 = makeVersion(8, '1.1.8', { targetOn: '2027-01-20' });
const V9 = makeVersion(9, '1.1.9', { targetOn: '2027-03-31' });
const VERSIONS = [V6, V7, V8, V9];

let nextId = 1;
const model = (code: string, support: CatalogModelDTO['appSupport'], more = {}) =>
  makeModel({ id: nextId++, code, appSupport: support, classes: [], ...more });
const since = (v: AppVersionRefDTO, at?: string) => makeSupport('supported', v, at);
const planned = (v: AppVersionRefDTO, at?: string) => makeSupport('planned', v, at);

const SUPPORTED = ['ACA**H', 'ACB**H', 'ACC**H', 'ACD**H', 'ACE**H'].map((code, i) =>
  model(code, since(i === 4 ? V6 : V7)),
);
/** 1.1.7 is out: two wait for it, five are Supported, four of them since it. */
const OUT = [
  model('ACQ**X', planned(V7, '2026-12-05T00:00:00.000Z'), { markets: ['VN'] }),
  model('ACR**X', planned(V7, '2026-12-06T00:00:00.000Z')),
];
const LATER = [model('ACU**X', planned(V8, '2026-12-07T00:00:00.000Z'))];
const NOT_PLANNED = [model('ACV**N', makeSupport('not_planned'))];
const NOT_SET = [model('ACW**J', null), model('ACY**J', null, { marketStatus: 'new' })];
const RETIRED = model('ACZ**Z', planned(V8), { retiredAt: T1 });
const MODELS = [...SUPPORTED, ...OUT, ...LATER, ...NOT_PLANNED, ...NOT_SET, RETIRED];
const id = (code: string) => MODELS.find((m) => m.code === code)!.id;

function open({ url = '/catalog/app-support', editor = true, api = {} } = {}) {
  openUrl(url);
  const mock = mockApi({
    'GET /catalog/models': MODELS,
    'GET /catalog/history': [],
    'GET /app-versions': VERSIONS,
    'PUT /catalog/app-support': [],
    ...api,
  });
  const auth = editor ? { auth: editorAuth() } : {};
  return { ...mock, ...renderWithProviders(<AppBoardPage />, auth) };
}
type Page = ReturnType<typeof open>;
/** The page after it changed its own address. */
const follow = ({ rerender }: Page) => {
  followUrl();
  rerender(<AppBoardPage />);
};
const sent = ({ find }: Page) => find('PUT', '/catalog/app-support').map((c) => c.body);

const column = (name: string) => screen.findByRole('region', { name });
const cardsOf = async (name: string) =>
  within(await column(name))
    .queryAllByRole('link')
    .map((a) => a.textContent);
const heads = () => screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
const view = (name: RegExp) =>
  within(screen.getByRole('group', { name: 'Quick views' })).getByRole('button', { name });
const bar = () => screen.getByRole('region', { name: 'Selected rows' });
const tick = (page: Page, code: string) =>
  page.user.click(screen.getByRole('checkbox', { name: `Select ${code}` }));

describe('App support plan', () => {
  beforeEach(() => {
    freezeToday();
  });
  afterEach(() => {
    jest.useRealTimers();
    window.localStorage.clear();
    window.sessionStorage.clear();
    setCurrentLocale('en');
  });

  it('has a column per place in the plan, with what its head says', async () => {
    open();
    expect(await column('Supported')).toHaveTextContent('Supported5From 1.1.6 to 1.1.7');
    expect(heads()).toEqual(['Supported', '1.1.7', '1.1.8', '1.1.9', 'Not planned', 'Not set']);
    expect(await column('1.1.7')).toHaveTextContent('Released today, Dec 22, 2026');
    expect(await column('1.1.8')).toHaveTextContent('Target Jan 20, 2027');
    expect(await column('Not set')).toHaveTextContent('Nobody has decided yet');
    // A version nobody is planned for keeps its column; a retired model is nowhere.
    expect(await cardsOf('1.1.9')).toEqual([]);
    expect(await cardsOf('1.1.8')).toEqual(['ACU**X']);
    expect(screen.queryByText('ACZ**Z')).not.toBeInTheDocument();
    expect(within(await column('Supported')).getAllByText('Since 1.1.7')).toHaveLength(4);
  });

  it('shows the first cards of Supported, and all of them on request', async () => {
    const { user } = open();
    expect(await cardsOf('Supported')).toEqual(['ACA**H', 'ACB**H', 'ACC**H', 'ACD**H']);
    await user.click(screen.getByRole('button', { name: 'Show all 5' }));
    expect(await cardsOf('Supported')).toHaveLength(5);
    const fewer = screen.getByRole('button', { name: 'Show fewer' });
    expect(fewer).toHaveFocus();
    await user.click(fewer);
    expect(await cardsOf('Supported')).toHaveLength(4);
  });

  it('counts the quick views, which add up to All, and shows only the columns of one', async () => {
    const page = open();
    const { user, find } = page;
    await column('Supported');
    const texts = within(screen.getByRole('group', { name: 'Quick views' }))
      .getAllByRole('button')
      .map((b) => b.textContent);
    expect(texts).toEqual(['All11', 'Supported5', 'Planned3', 'Not planned1', 'Not set2']);
    await user.click(view(/^Planned/));
    follow(page);
    expect(heads()).toEqual(['1.1.7', '1.1.8', '1.1.9']);
    expect(view(/^All/)).toHaveTextContent('All11');
    expect(window.location.search).toBe('?view=planned');
    expect(find('GET', '/catalog/models')).toHaveLength(1);
  });

  it('reads search and filters from the address; they change cards and every count', async () => {
    const page = open({ url: '/catalog/app-support?market=VN&q=acq' });
    expect(await cardsOf('1.1.7')).toEqual(['ACQ**X']);
    expect(view(/^All/)).toHaveTextContent('All1');
    expect(screen.getByRole('textbox', { name: 'Search models' })).toHaveValue('acq');
    // The columns stay, whatever the filters leave.
    expect(heads()).toHaveLength(6);
    await page.user.click(screen.getByRole('button', { name: 'Clear all' }));
    follow(page);
    expect(view(/^All/)).toHaveTextContent('All11');
  });

  it('says that nothing matches and offers to clear the filters', async () => {
    const page = open({ url: '/catalog/app-support?q=nothing' });
    expect(await screen.findByText('No models match')).toBeInTheDocument();
    await page.user.click(screen.getByRole('button', { name: 'Clear filters' }));
    follow(page);
    expect(await column('Supported')).toBeInTheDocument();
  });

  it('says that the plan could not be loaded, also when only the versions fail', async () => {
    open({ api: { 'GET /app-versions': () => apiError(500, 'INTERNAL') } });
    expect(await screen.findByRole('button', { name: 'Try again' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Not set' })).not.toBeInTheDocument();
  });

  it('gives a person who may only read no tick box, button or menu', async () => {
    open({ editor: false });
    await column('Supported');
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    for (const name of [/Change plan/, /Choose version/, /Confirm/, /Actions for/])
      expect(screen.queryByRole('button', { name })).not.toBeInTheDocument();
    expect(await column('1.1.7')).toHaveTextContent('4 of 6 are confirmed.');
    expect(screen.getByRole('button', { name: 'App versions' })).toBeInTheDocument();
  });

  it('leads an editor to AC models while there is no model', async () => {
    open({ api: { 'GET /catalog/models': [RETIRED] } });
    expect(
      await screen.findByText('Add the first model. Every project can then use it.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'AC models' })).toHaveAttribute('href', '/catalog');
  });

  it('opens the change panel of a card, also from the menu in Supported', async () => {
    const { user } = open();
    await user.click(await screen.findByRole('button', { name: 'Choose version for ACW**J' }));
    expect(screen.getByRole('dialog')).toHaveAccessibleName('Change the plan of ACW**J');
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    await user.click(screen.getByRole('button', { name: 'Actions for ACA**H' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Change plan' }));
    expect(await screen.findByRole('dialog')).toHaveAccessibleName('Change the plan of ACA**H');
  });

  describe('confirm after a release', () => {
    const ask = async ({ user }: Page, name: string) => {
      await user.click(await screen.findByRole('button', { name }));
      return screen.findByRole('alertdialog');
    };
    const yes = (page: Page) =>
      page.user.click(
        within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Confirm support' }),
      );

    it('confirms all cards of the version with what the person saw', async () => {
      const page = open();
      expect(await column('1.1.7')).toHaveTextContent(
        'Confirm that the app supports these 2 models. 4 of 6 are confirmed.',
      );
      const question = await ask(page, 'Confirm all 2 for 1.1.7');
      expect(question).toHaveTextContent('Confirm support for 2 models?');
      expect(question).toHaveTextContent('ACQ**XACR**X');
      expect(within(question).queryByRole('textbox')).not.toBeInTheDocument();
      expect(sent(page)).toEqual([]);
      await yes(page);
      await waitFor(() =>
        expect(sent(page)).toEqual([
          {
            models: [
              { modelId: id('ACQ**X'), updatedAt: '2026-12-05T00:00:00.000Z' },
              { modelId: id('ACR**X'), updatedAt: '2026-12-06T00:00:00.000Z' },
            ],
            status: 'supported',
            versionId: 7,
          },
        ]),
      );
    });

    it('takes the question away with the page, so that Back does not leave it behind', async () => {
      const page = open();
      await ask(page, 'Confirm all 2 for 1.1.7');
      page.rerender(<p>Another page</p>);
      await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
    });

    it('covers only the cards a filter leaves, while "of 6" counts all', async () => {
      const page = open({ url: '/catalog/app-support?market=VN' });
      expect(await column('1.1.7')).toHaveTextContent(
        'Confirm that the app supports this model. 4 of 6 are confirmed.',
      );
      await ask(page, 'Confirm all 1 for 1.1.7');
      await yes(page);
      await waitFor(() => expect(sent(page)).toHaveLength(1));
      expect(sent(page)[0]).toMatchObject({ models: [{ modelId: id('ACQ**X') }] });
    });

    it('offers nothing to confirm when a filter hides every card of the version', async () => {
      open({ url: '/catalog/app-support?market=TW' + '&q=acw' });
      expect(await column('1.1.7')).toHaveTextContent('4 of 6 are confirmed.');
      expect(screen.queryByRole('button', { name: /Confirm all/ })).not.toBeInTheDocument();
    });

    it('confirms one card', async () => {
      const page = open();
      expect(await ask(page, 'Confirm support of ACR**X')).toHaveTextContent(
        'The app supports ACR**X since 1.1.7.',
      );
      await yes(page);
      await waitFor(() => expect(sent(page)).toHaveLength(1));
      expect(sent(page)[0]).toMatchObject({ models: [{ modelId: id('ACR**X') }] });
    });

    it('lists what somebody else changed, and reads the board again', async () => {
      const moved = MODELS.map((m) =>
        m.code === 'ACQ**X' ? { ...m, appSupport: planned(V9, T1) } : m,
      );
      let refused = false;
      const page = open({
        api: {
          'GET /catalog/models': () => (refused ? moved : MODELS),
          'PUT /catalog/app-support': () => {
            refused = true;
            return apiError(409, 'CATALOG_CHANGED', 'changed', {
              changedBy: userRef(6, 'Demo Manager'),
              changedAt: T1,
              appSupports: [
                {
                  modelId: id('ACQ**X'),
                  code: 'ACQ**X',
                  changedBy: userRef(6, 'Demo Manager'),
                  changedAt: T1,
                },
              ],
            });
          },
        },
      });
      await ask(page, 'Confirm all 2 for 1.1.7');
      await yes(page);
      const answer = await screen.findByText(/^Planned for 1\.1\.9 \(Demo Manager, /);
      const dialog = answer.closest('[role=alertdialog]') as HTMLElement;
      expect(dialog).toHaveAccessibleName('Nothing was saved');
      expect(within(dialog).queryByRole('button', { name: 'Cancel' })).not.toBeInTheDocument();
      await page.user.click(within(dialog).getByRole('button', { name: 'Close' }));
      expect(await cardsOf('1.1.9')).toEqual(['ACQ**X']);
      expect(sent(page)).toHaveLength(1);
    });
  });

  describe('ticked models', () => {
    it('ticks the cards shown in a column and says how many are not shown', async () => {
      const page = open();
      const all = await screen.findByRole('checkbox', {
        name: 'Select the models shown in Supported',
      });
      await page.user.click(all);
      expect(bar()).toHaveTextContent('4 models selected');
      expect(bar()).not.toHaveTextContent('not shown');
      await page.user.click(screen.getByRole('button', { name: 'Show all 5' }));
      expect(all).toHaveAttribute('aria-checked', 'mixed');
      await tick(page, 'ACE**H');
      expect(all).toBeChecked();
      await page.user.click(screen.getByRole('button', { name: 'Show fewer' }));
      expect(bar()).toHaveTextContent('5 models selected, 1 not shown');
      await page.user.click(view(/^Not set/));
      follow(page);
      expect(bar()).toHaveTextContent('5 models selected, 5 not shown');
      await page.user.click(within(bar()).getByRole('button', { name: 'Clear selection' }));
      expect(screen.queryByRole('region', { name: 'Selected rows' })).not.toBeInTheDocument();
    });

    it('keeps the ticks of the board apart from those of Function support', async () => {
      const page = open();
      await column('Supported');
      await tick(page, 'ACW**J');
      const kept = Object.keys(window.sessionStorage).filter((k) => k.startsWith('tmt:'));
      expect(kept).toEqual([expect.stringMatching(/^tmt:appBoardSelection:/)]);
    });

    it('gives one plan to all of them, also to those a filter hides', async () => {
      const page = open();
      await column('Supported');
      await tick(page, 'ACQ**X');
      await tick(page, 'ACW**J');
      await page.user.click(view(/^Not set/));
      follow(page);
      await page.user.click(within(bar()).getByRole('button', { name: 'Set app support' }));
      const panel = await screen.findByRole('dialog');
      expect(panel).toHaveAccessibleName('Set app support of 2 models');
      expect(await within(panel).findByText('ACQ**X')).toBeInTheDocument();
      expect(within(panel).getByText('ACW**J')).toBeInTheDocument();
    });
  });

  it('names a ticked model that was retired before the panel opened', async () => {
    let retired = false;
    const page = open({
      api: {
        'GET /catalog/models': () =>
          MODELS.map((m) => (retired && m.code === 'ACW**J' ? { ...m, retiredAt: T1 } : m)),
      },
    });
    await column('Supported');
    await tick(page, 'ACW**J');
    await tick(page, 'ACY**J');
    retired = true;
    await page.user.click(within(bar()).getByRole('button', { name: 'Set app support' }));
    expect(await screen.findByText(/^Left out, .*: ACW\*\*J\.$/)).toBeInTheDocument();
  });

  it('is in Thai with the words of the pictures', async () => {
    setCurrentLocale('th');
    window.localStorage.setItem('tmt.locale', 'th');
    open();
    expect(await column('รองรับแล้ว')).toHaveTextContent('ตั้งแต่ 1.1.6 ถึง 1.1.7');
    expect(await column('1.1.7')).toHaveTextContent('ยืนยันแล้ว 4 จาก 6 รุ่น');
    expect(await column('ยังไม่ระบุ')).toHaveTextContent('ยังไม่มีใครตัดสินใจ');
  });
});
