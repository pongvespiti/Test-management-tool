import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, screen, waitFor, within } from '@testing-library/react';
import type { AppVersionDTO, CatalogServerSupportDTO } from '@tmt/shared';
import { followUrl, mockApi, openUrl, urlParams } from '@/features/cases/test-utils';
import { renderWithProviders } from '@/test/render';
import { FunctionSupportPage } from '../function-support-page';
import {
  editorAuth,
  makeClass,
  makeFunction,
  makeModel,
  makeServerValue,
  makeVersion,
  serverTeamAuth,
} from '../test-fixtures';

const V7 = makeVersion(7, '1.1.7', { releasedOn: '2026-12-01' });
const V8 = makeVersion(8, '1.1.8');
const V9 = makeVersion(9, '1.1.9', { retired: true, retiredAt: '2026-12-02T00:00:00.000Z' });

/** A function and a server feature may have the same id. */
const functions = [
  makeFunction(1, 'Eco'),
  makeFunction(2, 'Swing', { groupName: 'Air flow', groupOrder: 2 }),
];
const matrix = {
  functions,
  models: [
    // Classes 25 (250) and 60 (600), markets TH and TW.
    { ...makeModel(), specs: [{ functionId: 1, controlPath: 'app', value: 'read_write' }] },
    {
      ...makeModel({
        id: 8,
        code: 'ACK**D',
        markets: ['VN'],
        classes: [makeClass({ id: 350, size: 35, code: 'ACK35D' })],
      }),
      specs: [],
    },
    { ...makeModel({ id: 9, code: 'ACN**E', classes: [] }), specs: [] },
  ],
};
const support: CatalogServerSupportDTO = {
  features: [
    { id: 1, name: 'Air card', nameTh: 'แอร์การ์ด' },
    { id: 2, name: 'Usage tips', nameTh: null },
  ],
  models: [
    {
      modelId: 7,
      values: [
        makeServerValue(250, V7),
        makeServerValue(600, V8),
        makeServerValue(250, 'off', { featureId: 2, market: 'TH' }),
      ],
    },
  ],
};

function open({
  query = '',
  auth,
  api = {},
}: {
  query?: string;
  auth?: ReturnType<typeof editorAuth>;
  api?: Record<string, unknown>;
} = {}) {
  openUrl(`/catalog/functions${query}`);
  const mocked = mockApi({
    'GET /catalog/function-matrix': matrix,
    'GET /catalog/server-support': support,
    'GET /app-versions': [V7, V8, V9] satisfies AppVersionDTO[],
    ...api,
  });
  return { ...mocked, ...renderWithProviders(<FunctionSupportPage />, auth ? { auth } : {}) };
}
const table = () => screen.findByRole('grid');
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const cell = (model: string, feature = 'Air card') =>
  screen.getByRole('button', {
    name: new RegExp(`^${model.replaceAll('*', '\\*')}, ${feature} from server: `),
  });
const head = (name: string) => screen.queryByRole('columnheader', { name: new RegExp(`^${name}`) });

beforeEach(() => {
  // jsdom has no layout; without a height the table draws no rows.
  jest.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(600);
  window.history.replaceState(null, '');
  window.localStorage.clear();
  window.sessionStorage.clear();
});
afterEach(() => window.localStorage.clear());

describe('server columns of Function support', () => {
  it('take the chosen app version along to Compare functions', async () => {
    window.sessionStorage.setItem('tmt:matrixSelection:1', '7,8');
    open({ query: '?version=8' });
    expect(await screen.findByRole('link', { name: 'Compare functions' })).toHaveAttribute(
      'href',
      '/catalog/compare/functions?models=7%2C8&version=8',
    );
  });

  it('leave a retired app version of the address out of the link to Compare functions', async () => {
    window.sessionStorage.setItem('tmt:matrixSelection:1', '7,8');
    open({ query: '?version=9' });
    expect(await screen.findByRole('link', { name: 'Compare functions' })).toHaveAttribute(
      'href',
      '/catalog/compare/functions?models=7%2C8',
    );
  });

  it('show a short text, and everything in the name of the cell', async () => {
    open();
    await table();
    expect(cell('ACU**X')).toHaveTextContent(/^1\.1\.7, 1\.1\.8$/);
    expect(cell('ACU**X')).toHaveAccessibleName(
      'ACU**X, Air card from server: From 1.1.7, some 1.1.8. 1.1.8 is not released yet',
    );
    expect(cell('ACK**D')).toHaveTextContent(/^Not recorded$/);
    expect(cell('ACN**E')).toHaveTextContent(/^No classes yet$/);
    // A class that is Off in one market and has no value in the other.
    expect(cell('ACU**X', 'Usage tips')).toHaveAccessibleName(
      /Class 25: TH: Off; TW: Not recorded/,
    );
    expect(head('From server')).toHaveTextContent('since which app version');
    expect(button('Air card from server')).not.toHaveTextContent('of 3');
    // The function with the same id is another column.
    expect(button('ACU**X, Eco via app: Read/Write')).toBeInTheDocument();
  });

  it('have a key in words, with the versions and a market of the data', async () => {
    open();
    await table();
    const key = screen.getByRole('list', { name: 'Key of the server columns' });
    expect(key).toHaveTextContent(
      'Server' +
        '1.1.7on since that app' +
        '1.1.8app not released yet' +
        '2/4some classes' +
        'THonly that market' +
        'Some marketsnot the same in each class' +
        'Offswitched off' +
        'Not recordeda value is missing for at least one class',
    );
  });

  it('do not follow the function group and search, and stay when no function matches', async () => {
    const { user, rerender } = open({ query: '?group=Comfort' });
    await table();
    expect(head('Swing')).toBeNull();
    expect(head('Air card')).toBeInTheDocument();
    openUrl('/catalog/functions?fq=zzz');
    rerender(<FunctionSupportPage />);
    expect(await screen.findByText('No functions match')).toBeInTheDocument();
    expect(cell('ACU**X')).toBeInTheDocument();
    await user.click(button('Clear filters'));
    await waitFor(() => expect(urlParams().fq).toBeUndefined());
  });

  it('are the whole table without a function', async () => {
    open({ api: { 'GET /catalog/function-matrix': { ...matrix, functions: [] } } });
    await table();
    expect(cell('ACU**X')).toBeInTheDocument();
    expect(screen.queryByText('No functions match')).not.toBeInTheDocument();
    expect(screen.queryByRole('list', { name: 'Key' })).not.toBeInTheDocument();
    expect(screen.queryByText('Models that have it')).not.toBeInTheDocument();
  });

  it('say "No functions yet" only without a server feature', async () => {
    open({
      api: {
        'GET /catalog/function-matrix': { ...matrix, functions: [] },
        'GET /catalog/server-support': { features: [], models: [] },
      },
    });
    expect(await screen.findByText('No functions yet')).toBeInTheDocument();
  });

  it('look only at the picked markets, and say so', async () => {
    open({ query: '?market=TH,VN' });
    await table();
    expect(
      screen.getByText('The server columns show the values for TH and VN.'),
    ).toBeInTheDocument();
    expect(cell('ACU**X', 'Usage tips')).toHaveAccessibleName(/Only the values for TH/);
    expect(cell('ACK**D')).toHaveAccessibleName(/Only the values for VN/);
  });

  it('answer for a chosen app version, which hides no model and leaves with Clear all', async () => {
    const { user, rerender } = open();
    await table();
    await user.click(button('Filter'));
    await user.click(await screen.findByRole('menuitem', { name: 'App version' }));
    // A retired version is no choice.
    expect(await screen.findByRole('checkbox', { name: /1\.1\.8/ })).toBeInTheDocument();
    expect(screen.queryByRole('checkbox', { name: /1\.1\.9/ })).not.toBeInTheDocument();
    await user.click(screen.getByRole('checkbox', { name: /1\.1\.7/ }));
    await waitFor(() => expect(urlParams().version).toBe('7'));
    followUrl();
    rerender(<FunctionSupportPage />);
    await waitFor(() => expect(cell('ACU**X')).toHaveTextContent('1/2'));
    expect(cell('ACK**D')).toBeInTheDocument();
    expect(head('From server')).toHaveTextContent('in 1.1.7');
    expect(screen.getByRole('list', { name: 'Key of the server columns' })).toHaveTextContent(
      'Off until 1.1.8starts in a later version',
    );
    await user.click(button('Clear all'));
    await waitFor(() => expect(urlParams().version).toBeUndefined());
  });

  it.each(['9', '99', 'x'])('ignore the version %s of an old address', async (id) => {
    open({ query: `?version=${id}` });
    await table();
    expect(cell('ACU**X')).toHaveTextContent('1.1.7, 1.1.8');
    expect(screen.queryByRole('button', { name: 'Clear all' })).not.toBeInTheDocument();
  });

  it('hide and pin from their heading, which cannot sort or filter', async () => {
    const { user } = open();
    await table();
    await user.click(button('Air card from server'));
    const menu = within(await screen.findByRole('dialog'));
    expect(menu.queryByRole('checkbox')).not.toBeInTheDocument();
    expect(menu.queryByRole('button', { name: /first/ })).not.toBeInTheDocument();
    await user.click(menu.getByRole('button', { name: 'Hide this column' }));
    await waitFor(() => expect(head('Air card')).toBeNull());
    // The function with the same id is still there.
    expect(head('Eco')).toBeInTheDocument();
    await user.click(button(/^View/));
    const view = within(await screen.findByRole('dialog'));
    expect(view.getByText('2 of 2 functions shown')).toBeInTheDocument();
    await user.click(view.getByRole('button', { name: /From server/ }));
    await user.click(view.getByRole('checkbox', { name: /Air card/ }));
    await waitFor(() => expect(head('Air card')).toBeInTheDocument());
  });

  it('are where "Go to server columns" of the view menu puts the focus', async () => {
    const { user } = open();
    await table();
    await user.click(button(/^View/));
    await user.click(await screen.findByRole('button', { name: 'Go to server columns' }));
    // The first server column, in the row where the person was.
    await waitFor(() => expect(cell('ACU**X')).toHaveFocus());
  });

  it('offer the panels only to people with the right', async () => {
    const first = open();
    await table();
    expect(screen.queryByRole('button', { name: 'Manage server features' })).toBeNull();
    first.unmount();
    const { user } = open({
      auth: serverTeamAuth(),
      api: { 'GET /catalog/server-features': [] },
    });
    await table();
    expect(head('From server')).toHaveTextContent('press a value to edit');
    await user.click(button('Manage server features'));
    expect(await screen.findByRole('dialog', { name: /Manage/ })).toBeInTheDocument();
    expect(
      screen.getByRole('tab', { name: /Server features/, selected: true }),
    ).toBeInTheDocument();
  });
});

describe('panel of a server value', () => {
  it('shows a reader each class and market in words, and gives the focus back', async () => {
    const { user } = open();
    await table();
    act(() => cell('ACU**X').focus());
    await user.keyboard('{Enter}');
    const panel = within(await screen.findByRole('dialog'));
    expect(panel.getByRole('heading', { name: /Air card.*ACU\*\*X/ })).toBeInTheDocument();
    expect(panel.getByRole('heading', { name: 'Value of each class' })).toBeInTheDocument();
    expect(panel.queryByRole('radio')).not.toBeInTheDocument();
    expect(panel.queryByRole('textbox')).not.toBeInTheDocument();
    expect(panel.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument();
    expect(panel.getByRole('link', { name: 'Open on the ACU**X page' })).toHaveAttribute(
      'href',
      '/catalog/7?tab=server',
    );
    await user.keyboard('{Escape}');
    await waitFor(() => expect(cell('ACU**X')).toHaveFocus());
  });

  it('saves for the server team, and closes an open menu first', async () => {
    const { user, find } = open({
      auth: serverTeamAuth(),
      api: { 'PUT /catalog/server-enablements': [] },
    });
    await table();
    await user.click(button('Air card from server'));
    await screen.findByRole('dialog');
    await user.click(cell('ACK**D'));
    const save = await screen.findByRole('button', { name: 'Save' });
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    const line = within(screen.getByRole('group', { name: 'ACK35D' }));
    await user.click(line.getByRole('radio', { name: 'Off' }));
    await user.click(save);
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(find('PUT', '/catalog/server-enablements')[0]!.body).toEqual({
      changes: [
        { classId: 350, featureId: 1, market: '', updatedAt: null, value: { state: 'off' } },
      ],
    });
    expect(cell('ACK**D')).toHaveFocus();
  });

  it('has nothing to edit for a model without classes, and says so', async () => {
    const { user } = open({ auth: serverTeamAuth() });
    await table();
    // A pencil only where there is something to change.
    expect(cell('ACN**E').querySelector('.lucide-pencil')).toBeNull();
    expect(cell('ACK**D').querySelector('.lucide-pencil')).not.toBeNull();
    await user.click(cell('ACN**E'));
    const panel = within(await screen.findByRole('dialog'));
    expect(panel.getByText('No classes yet')).toBeInTheDocument();
    expect(panel.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument();
  });
});
