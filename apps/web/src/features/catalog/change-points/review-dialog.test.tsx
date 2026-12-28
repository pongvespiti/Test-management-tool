import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { makeRunRef } from '@/features/runs/unit/test-fixtures';
import { act, screen, waitFor, within } from '@testing-library/react';
import type { CatalogModelDetailDTO, CatalogSetDetailDTO } from '@tmt/shared';
import { apiError, mockApi, openUrl, userRef, type ApiCall } from '@/features/cases/test-utils';
import { setCurrentLocale } from '@/lib/i18n/current';
import { renderWithProviders } from '@/test/render';
import { ModelPage } from '../model-page';
import {
  editorAuth,
  freezeToday,
  makeClassWithSets,
  makeFunction,
  makeModel,
  makePeriod,
  makePoint,
  makeSet,
  makeSetClass,
  makeSetDetail,
} from '../test-fixtures';

const T1 = '2026-12-20T07:05:00.000Z';
const FINALISE = 'POST /catalog/configurations/41/finalise';
const POINTS = 'PUT /catalog/configurations/41/change-points';
const REOPEN = 'POST /catalog/configurations/41/back-to-develop';
const develop = makeSetDetail({ label: 'develop' });
const reviewed = makeSetDetail({
  finalisedAt: T1,
  finalisedBy: userRef(6, 'Demo Manager'),
  changePoints: [makePoint()],
  updatedAt: T1,
});
const functions = [
  makeFunction(1, 'Eco'),
  makeFunction(2, 'Sleep', { groupName: 'Timer', groupOrder: 2 }),
  makeFunction(3, 'Old', { retiredAt: T1 }),
];
/** The model page as it looks while `set` is the current set of ACU25X. */
const modelWith = (set: CatalogSetDetailDTO): CatalogModelDetailDTO => {
  const again = set.changePoints.filter((p) => p.decision === 'test_again').length;
  const shown = makeSet({
    label: set.label,
    finalisedAt: set.finalisedAt,
    changePointCounts: { test_again: again, no_new_test: set.changePoints.length - again },
  });
  return makeModel({ classes: [makeClassWithSets([makePeriod({ set: shown })])] });
};
const changed = () =>
  apiError(409, 'CATALOG_CHANGED', 'x', {
    changedBy: userRef(6, 'Demo Manager'),
    changedAt: T1,
  });

function open(
  set: CatalogSetDetailDTO,
  {
    api = {},
    editor = true,
    shown = modelWith(set),
  }: { api?: Record<string, unknown>; editor?: boolean; shown?: CatalogModelDetailDTO } = {},
) {
  openUrl('/catalog/7?tab=classes');
  const { calls } = mockApi({
    'GET /catalog/models': [shown],
    'GET /catalog/models/7': shown,
    'GET /catalog/sizes': [],
    'GET /catalog/history': [],
    'GET /catalog/functions': functions,
    'GET /catalog/configurations/41': set,
    ...api,
  });
  return {
    calls,
    ...renderWithProviders(
      <>
        <a href="/elsewhere">Elsewhere</a>
        <main tabIndex={-1}>
          <ModelPage modelId={7} />
        </main>
      </>,
      editor ? { auth: editorAuth() } : {},
    ),
  };
}
type User = ReturnType<typeof open>['user'];
const sent = (calls: ApiCall[]) => calls.filter((c) => c.method !== 'GET');
/** The set changes to `now` with the first save, which is refused. */
function meanwhile(before: CatalogSetDetailDTO, now: CatalogSetDetailDTO, route: string) {
  let refused = false;
  return {
    'GET /catalog/configurations/41': () => (refused ? now : before),
    [route]: () => {
      if (refused) return now;
      refused = true;
      return changed();
    },
  };
}
async function menu(user: User, item: RegExp, name = 'ACU25X') {
  await user.click(await screen.findByRole('button', { name: `Actions for ${name}` }));
  await user.click(await screen.findByRole('menuitem', { name: item }));
  return screen.findByRole('dialog');
}
const openFinalise = async (user: User) => {
  await menu(user, /^Change to Final/);
  await screen.findByRole('button', { name: 'Add change point' });
};
const press = async (user: User, name: string | RegExp) =>
  user.click(await screen.findByRole('button', { name }));
const card = (n: number) => within(screen.getByRole('region', { name: `Change point ${n}` }));
const decide = (user: User, n: number, word: string) => user.click(card(n).getByText(word));
async function addPlainPoint(user: User, n = 1) {
  await press(user, 'Add change point');
  await user.type(card(n).getByRole('textbox', { name: /What changed/ }), 'Fan is quieter');
  await user.type(card(n).getByRole('textbox', { name: /Reason/ }), 'Same modes');
  await decide(user, n, 'No new test');
}
const submit = (name = 'Change to Final') => screen.getByRole('button', { name });
const closed = () => waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
const plain = {
  text: 'Fan is quieter',
  decision: 'no_new_test',
  reason: 'Same modes',
  functions: [],
};

beforeEach(() => void freezeToday());
afterEach(() => {
  jest.useRealTimers();
  localStorage.clear();
  setCurrentLocale('en');
});

describe('Change to Final', () => {
  it('shows the set and keeps the button off until the list is complete', async () => {
    const { user, calls } = open(develop, { api: { [FINALISE]: reviewed } });
    await openFinalise(user);
    const dialog = screen.getByRole('dialog', { name: 'Change ACU25X to Final' });
    for (const text of ['SW-4120', 'SW-3301', 'EE-2214', 'EE-1180', /used by ACU25X only/])
      expect(within(dialog).getByText(text)).toBeInTheDocument();
    expect(submit()).toBeDisabled();
    expect(submit()).toHaveAccessibleDescription('Add a change point or tick that nothing changed');

    await press(user, 'Add change point');
    expect(card(1).getByRole('textbox', { name: /What changed/ })).toHaveFocus();
    for (const radio of card(1).getAllByRole('radio')) expect(radio).not.toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Nothing changed in the unit' })).toBeDisabled();
    await user.type(card(1).getByRole('textbox', { name: /What changed/ }), 'Eco from the app');
    await user.type(card(1).getByRole('textbox', { name: /Reason/ }), 'New command');
    await decide(user, 1, 'Test again');
    expect(submit()).toHaveAccessibleDescription(
      'Change point 1 still needs: Functions it touches',
    );

    await press(user, 'Add functions to change point 1');
    const picker = within(screen.getByRole('group', { name: 'Choose functions' }));
    expect(picker.queryByRole('checkbox', { name: /Old/ })).not.toBeInTheDocument();
    await user.click(picker.getByRole('checkbox', { name: /Eco/ }));
    await user.click(picker.getByRole('button', { name: 'Done' }));
    const eco = within(card(1).getByRole('group', { name: 'Eco' }));
    expect(eco.getByRole('checkbox', { name: 'App' })).toBeChecked();
    expect(eco.getByRole('checkbox', { name: 'Remote' })).toBeChecked();
    expect(screen.getByText('To be tested again via remote: Eco.')).toBeInTheDocument();
    await user.click(eco.getByRole('checkbox', { name: 'Remote' }));
    expect(screen.queryByText(/again via remote/)).not.toBeInTheDocument();
    expect(screen.getByText('To be tested again via app: Eco.')).toBeInTheDocument();
    await user.click(submit());
    await closed();
    expect(sent(calls)).toEqual([
      expect.objectContaining({
        path: '/catalog/configurations/41/finalise',
        body: {
          points: [
            {
              text: 'Eco from the app',
              decision: 'test_again',
              reason: 'New command',
              functions: [{ functionId: 1, controlPaths: ['app'] }],
            },
          ],
          nothingChanged: false,
          updatedAt: develop.updatedAt,
          classIds: [250],
        },
      }),
    ]);
  });

  it('does not accept a function without App and Remote', async () => {
    const { user } = open(develop);
    await openFinalise(user);
    await addPlainPoint(user);
    await press(user, 'Add functions to change point 1');
    await user.click(screen.getByRole('checkbox', { name: /Eco/ }));
    await press(user, 'Done');
    for (const name of ['App', 'Remote']) await user.click(card(1).getByRole('checkbox', { name }));
    expect(submit()).toBeDisabled();
    expect(submit()).toHaveAccessibleDescription('Change point 1 still needs: App, Remote or both');
    await press(user, 'Take out Eco');
    expect(submit()).toBeEnabled();
  });

  it('adds every function in use as rows of their own and keeps what was unticked', async () => {
    const { user } = open(develop);
    await openFinalise(user);
    await addPlainPoint(user);
    await press(user, 'Add functions to change point 1');
    await user.click(screen.getByRole('checkbox', { name: /Eco/ }));
    await user.click(card(1).getByRole('checkbox', { name: 'Remote' }));
    await press(user, 'All functions');
    const eco = within(card(1).getByRole('group', { name: 'Eco' }));
    expect(eco.getByRole('checkbox', { name: 'Remote' })).not.toBeChecked();
    expect(card(1).getByRole('group', { name: 'Sleep' })).toBeInTheDocument();
    expect(card(1).queryByRole('group', { name: 'Old' })).not.toBeInTheDocument();
    expect(submit('All functions')).toBeDisabled();
    // The pressed button is off: the focus goes on instead of getting lost.
    expect(submit('Done')).toHaveFocus();
  });

  it('searches the functions, links to a new tab, and closes with the first Esc alone', async () => {
    const { user } = open(develop);
    await openFinalise(user);
    await press(user, 'Add change point');
    await press(user, 'Add functions to change point 1');
    await user.type(screen.getByRole('textbox', { name: 'Find a function' }), 'sle');
    expect(screen.getByRole('checkbox', { name: /Sleep/ })).toBeInTheDocument();
    expect(screen.queryByRole('checkbox', { name: /Eco/ })).not.toBeInTheDocument();
    const lists = screen.getByRole('link', { name: /^Manage lists/ });
    expect(lists).toHaveAttribute('href', '/catalog?lists=functions');
    expect(lists).toHaveAttribute('target', '_blank');
    expect(screen.getByRole('link', { name: /^Edit spec/ })).toHaveAttribute('target', '_blank');
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('group', { name: 'Choose functions' })).not.toBeInTheDocument();
    expect(submit('Add functions to change point 1')).toHaveFocus();
    expect(screen.queryByText('Close without saving?')).not.toBeInTheDocument();
  });

  it('saves "nothing changed" for all classes of a shared set', async () => {
    const shared = {
      ...develop,
      currentClasses: [
        makeSetClass(),
        makeSetClass({ size: 50, id: 501, code: 'ACK50D', modelId: 8, modelCode: 'ACK**D' }),
      ],
    };
    const { user, calls } = open(shared, { api: { [FINALISE]: reviewed } });
    await openFinalise(user);
    const dialog = screen.getByRole('dialog', { name: 'Change 2 classes to Final' });
    expect(within(dialog).getByText('ACK50D')).toBeInTheDocument();
    expect(within(dialog).getByText('ACK**D')).toBeInTheDocument();
    await user.click(screen.getByRole('checkbox', { name: 'Nothing changed in the unit' }));
    expect(screen.getByText('Nothing has to be tested again.')).toBeInTheDocument();
    await user.click(submit());
    await closed();
    expect(sent(calls)[0]!.body).toMatchObject({
      points: [],
      nothingChanged: true,
      classIds: [250, 501],
    });
  });

  it('works for a previous set that no class uses now', async () => {
    const shown = makeModel({
      classes: [
        makeClassWithSets([
          makePeriod({ id: 402, set: makeSet({ id: 45 }) }),
          makePeriod({
            set: makeSet({ label: 'develop' }),
            validFrom: '2026-11-14',
            validTo: '2026-12-08',
          }),
        ]),
      ],
    });
    const past = { ...develop, currentClasses: [], pastClasses: [makeSetClass()] };
    const { user, calls } = open(past, { shown, api: { [FINALISE]: reviewed } });
    await press(user, /^25 ?ACU25X/);
    await menu(user, /^Change to Final/, 'ACU25X, Nov 14 – Dec 8, 2026');
    await screen.findByRole('dialog', { name: 'Change a previous set of ACU25X to Final' });
    await user.click(screen.getByRole('checkbox', { name: 'Nothing changed in the unit' }));
    await user.click(submit());
    await closed();
    expect(sent(calls)[0]!.body).toMatchObject({ classIds: [] });
  });

  it('asks before typed points are lost by closing or a link', async () => {
    const { user } = open(develop);
    await openFinalise(user);
    await addPlainPoint(user);
    await user.keyboard('{Escape}');
    await screen.findByText('Close without saving?');
    await press(user, 'Keep editing');
    expect(card(1).getByRole('textbox', { name: /What changed/ })).toHaveValue('Fan is quieter');
    await act(() => screen.getByText('Elsewhere').click());
    await screen.findByText('Leave this page?');
    await press(user, 'Stay on page');
    await press(user, 'Cancel');
    await press(user, 'Close without saving');
    await closed();
  });

  it('closes at once when nothing was typed', async () => {
    const { user } = open(develop);
    await openFinalise(user);
    await press(user, 'Cancel');
    await closed();
    // Not lost with the dialog that stood there while the set was loading.
    await waitFor(() => expect(submit('Actions for ACU25X')).toHaveFocus());
  });

  it('keeps the points after a 409 and saves them on the newest record', async () => {
    const now = { ...develop, updatedAt: T1 };
    const { user, calls } = open(develop, { api: meanwhile(develop, now, FINALISE) });
    await openFinalise(user);
    await addPlainPoint(user);
    await user.click(submit());
    expect(await screen.findByRole('alert')).toHaveTextContent('Demo Manager saved a change');
    expect(submit()).toBeDisabled();
    expect(card(1).getByRole('textbox', { name: /What changed/ })).toHaveValue('Fan is quieter');
    await press(user, 'Show the new value');
    await press(user, 'Apply mine again');
    await closed();
    expect(sent(calls)[1]).toMatchObject({
      path: '/catalog/configurations/41/finalise',
      body: { points: [plain], updatedAt: T1, classIds: [250] },
    });
  });

  it('asks for a look before it decides for classes the person did not see', async () => {
    const now = {
      ...develop,
      updatedAt: T1,
      currentClasses: [makeSetClass(), makeSetClass({ size: 35 })],
    };
    const { user, calls } = open(develop, { api: meanwhile(develop, now, FINALISE) });
    await openFinalise(user);
    await addPlainPoint(user);
    await user.click(submit());
    await press(user, 'Apply mine again');
    expect(await screen.findByRole('alert')).toHaveTextContent('The classes that use this set');
    expect(screen.getByRole('dialog', { name: 'Change 2 classes to Final' })).toBeInTheDocument();
    expect(sent(calls)).toHaveLength(1);
    await user.click(submit());
    await closed();
    expect(sent(calls)[1]!.body).toMatchObject({ classIds: [250, 350] });
  });

  it('becomes an edit with my points after theirs when the set is Final already', async () => {
    const { user, calls } = open(develop, {
      api: { ...meanwhile(develop, reviewed, FINALISE), [POINTS]: reviewed },
    });
    await openFinalise(user);
    await addPlainPoint(user);
    await user.click(submit());
    await press(user, 'Apply mine again');
    expect(await screen.findByRole('alert')).toHaveTextContent('The set is Final now');
    expect(card(2).getByRole('textbox', { name: /What changed/ })).toHaveValue('Fan is quieter');
    expect(submit('Save change points')).toBeDisabled();
    await user.type(screen.getByRole('textbox', { name: /Reason for the edit/ }), 'One more');
    await user.click(submit('Save change points'));
    await closed();
    const body = sent(calls)[1]!.body as { points: { id: number | null }[] };
    expect(body.points.map((p) => p.id)).toEqual([1, null]);
    expect(body).toMatchObject({ reason: 'One more', updatedAt: T1 });
  });

  it('keeps the points readable when the set is Final without a review', async () => {
    const { user } = open(develop, { api: meanwhile(develop, makeSetDetail(), FINALISE) });
    await openFinalise(user);
    await addPlainPoint(user);
    await user.click(submit());
    await screen.findByText('The set is Final now');
    expect(screen.queryByRole('button', { name: 'Apply mine again' })).not.toBeInTheDocument();
    expect(card(1).getByRole('textbox', { name: /What changed/ })).toHaveValue('Fan is quieter');
  });

  it('treats "not Develop" like a change by somebody else', async () => {
    const { user } = open(develop, {
      api: { [FINALISE]: () => apiError(422, 'CATALOG_NOT_DEVELOP', 'x') },
    });
    await openFinalise(user);
    await addPlainPoint(user);
    await user.click(submit());
    expect(await screen.findByRole('alert')).toHaveTextContent('Somebody saved a change');
  });

  it('names a function that was retired meanwhile', async () => {
    let retired = false;
    const { user } = open(develop, {
      api: {
        'GET /catalog/functions': () =>
          retired ? [{ ...functions[0]!, retiredAt: T1 }, functions[1]!] : functions,
        [FINALISE]: () => {
          retired = true;
          return apiError(422, 'CATALOG_FUNCTION_RETIRED', 'x');
        },
      },
    });
    await openFinalise(user);
    await addPlainPoint(user);
    await press(user, 'Add functions to change point 1');
    await user.click(screen.getByRole('checkbox', { name: /Eco/ }));
    await press(user, 'Done');
    await user.click(submit());
    expect(await screen.findByRole('alert')).toHaveTextContent('was retired meanwhile');
    await waitFor(() =>
      expect(submit()).toHaveAccessibleDescription('Change point 1: take out Eco, it is retired'),
    );
  });

  it('says when the functions cannot be loaded, and goes on after a retry', async () => {
    let broken = true;
    const { user } = open(develop, {
      api: {
        'GET /catalog/functions': () => (broken ? apiError(500, 'INTERNAL', 'x') : functions),
      },
    });
    await openFinalise(user);
    await addPlainPoint(user);
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load the functions');
    expect(submit()).toBeDisabled();
    broken = false;
    await press(user, 'Try again');
    await waitFor(() => expect(submit()).toBeEnabled());
    expect(card(1).getByRole('textbox', { name: /What changed/ })).toHaveValue('Fan is quieter');
  });

  it('does not open the form when the set is Final by the time it opens', async () => {
    const { user, calls } = open(reviewed, { shown: modelWith(develop) });
    await menu(user, /^Change to Final/);
    expect(await screen.findByText(/cannot be done with the set any more/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Add change point' })).not.toBeInTheDocument();
    // The page behind it is old: it is read again.
    const reads = () => calls.filter((c) => c.path === '/catalog/models/7').length;
    const before = reads();
    await user.keyboard('{Escape}');
    await waitFor(() => expect(reads()).toBeGreaterThan(before));
  });
});

describe('Edit change points', () => {
  const openEdit = async (user: User) => {
    await menu(user, /^Edit change points/);
    await screen.findByRole('button', { name: 'Add change point' });
  };
  const why = () => screen.getByRole('textbox', { name: /Reason for the edit/ });

  it('needs a difference and a reason, and sends the whole list', async () => {
    const { user, calls } = open(reviewed, { api: { [POINTS]: reviewed } });
    await openEdit(user);
    const save = submit('Save change points');
    expect(card(1).getByRole('textbox', { name: /What changed/ })).toHaveFocus();
    expect(save).toHaveAccessibleDescription('Nothing is different from what is saved');
    await decide(user, 1, 'No new test');
    expect(save).toHaveAccessibleDescription('Write the reason for the edit');
    await user.type(why(), 'Wrong decision');
    await user.click(save);
    await closed();
    expect(sent(calls)[0]).toMatchObject({
      method: 'PUT',
      body: {
        points: [
          { id: 1, decision: 'no_new_test', functions: [{ functionId: 1, controlPaths: ['app'] }] },
        ],
        nothingChanged: false,
        reason: 'Wrong decision',
        updatedAt: T1,
      },
    });
  });

  it('can withdraw the last point for "nothing changed"', async () => {
    const { user, calls } = open(reviewed, { api: { [POINTS]: reviewed } });
    await openEdit(user);
    await press(user, 'Remove change point 1');
    expect(submit('Add change point')).toHaveFocus();
    await user.click(screen.getByRole('checkbox', { name: 'Nothing changed in the unit' }));
    await user.type(why(), 'Was another unit');
    await user.click(submit('Save change points'));
    await closed();
    expect(sent(calls)[0]!.body).toMatchObject({ points: [], nothingChanged: true });
  });

  it('puts my change on theirs after a 409', async () => {
    const now = {
      ...reviewed,
      updatedAt: '2026-12-21T01:00:00.000Z',
      changePoints: [makePoint(), makePoint({ id: 9, text: 'Theirs' })],
    };
    const { user, calls } = open(reviewed, { api: meanwhile(reviewed, now, POINTS) });
    await openEdit(user);
    await decide(user, 1, 'No new test');
    await user.type(why(), 'Wrong decision');
    await user.click(submit('Save change points'));
    await press(user, 'Show the new value');
    expect(screen.getByRole('alert')).toHaveTextContent('Theirs');
    await press(user, 'Apply mine again');
    await closed();
    expect(sent(calls)[1]!.body).toMatchObject({
      updatedAt: now.updatedAt,
      points: [
        { id: 1, decision: 'no_new_test' },
        { id: 9, decision: 'test_again' },
      ],
    });
  });

  it('offers no way to save in a set whose IDs were corrected meanwhile', async () => {
    const gone = { ...reviewed, currentClasses: [], pastClasses: [] };
    const { user, calls } = open(reviewed, { api: meanwhile(reviewed, gone, POINTS) });
    await openEdit(user);
    await addPlainPoint(user, 2);
    await user.type(screen.getByRole('textbox', { name: /Reason for the edit/ }), 'Forgotten');
    await user.click(submit('Save change points'));
    expect(await screen.findByText('The IDs of this set were corrected')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Apply mine again' })).not.toBeInTheDocument();
    expect(card(2).getByRole('textbox', { name: /What changed/ })).toHaveValue('Fan is quieter');
    expect(sent(calls)).toHaveLength(1);
  });

  it('keeps the focus when a point of a full list is removed', async () => {
    const changePoints = Array.from({ length: 50 }, (_, i) =>
      makePoint({ id: i + 1, text: `Point ${i + 1}`, decision: 'no_new_test', functions: [] }),
    );
    const { user } = open({ ...reviewed, changePoints });
    await openEdit(user);
    expect(submit('Add change point')).toBeDisabled();
    await press(user, 'Remove change point 50');
    expect(submit('Add change point')).toHaveFocus();
  });

  it('becomes Change to Final with new points when the set is Develop again', async () => {
    const { user, calls } = open(reviewed, {
      api: { ...meanwhile(reviewed, develop, POINTS), [FINALISE]: reviewed },
    });
    await openEdit(user);
    await decide(user, 1, 'No new test');
    await user.type(why(), 'Wrong decision');
    await user.click(submit('Save change points'));
    await press(user, 'Apply mine again');
    expect(await screen.findByRole('alert')).toHaveTextContent('The set is Develop again');
    await user.click(submit());
    await closed();
    const last = sent(calls)[1]!;
    expect(last.path).toBe('/catalog/configurations/41/finalise');
    expect((last.body as { points: object[] }).points[0]).not.toHaveProperty('id');
  });
});

describe('Back to Develop', () => {
  const reason = () => screen.findByRole('textbox', { name: /Reason/ });

  it('is there for any Final set and needs a reason', async () => {
    const { user, calls } = open(makeSetDetail(), { api: { [REOPEN]: develop } });
    await menu(user, /^Back to Develop/);
    await reason();
    expect(submit('Back to Develop')).toBeDisabled();
    await user.type(await reason(), 'Label was wrong');
    await user.click(submit('Back to Develop'));
    await closed();
    expect(sent(calls)[0]!.body).toEqual({
      reason: 'Label was wrong',
      updatedAt: develop.updatedAt,
    });
  });

  it('names the runs that tested it as Final', async () => {
    const runs = [makeRunRef(16), makeRunRef(5), makeRunRef(4, { label: 'develop' })];
    const { user } = open(makeSetDetail({ runs }));
    await menu(user, /^Back to Develop/);
    expect(await screen.findByText(/tested this set as Final/)).toHaveTextContent(
      '2 runs tested this set as Final and become Develop: RUN-16 and RUN-5.',
    );
  });

  it('keeps the reason after a 409 and sends it for the newest record', async () => {
    const now = { ...reviewed, updatedAt: '2026-12-21T01:00:00.000Z' };
    const { user, calls } = open(reviewed, { api: meanwhile(reviewed, now, REOPEN) });
    await menu(user, /^Back to Develop/);
    await user.type(await reason(), 'Changes again');
    await user.click(submit('Back to Develop'));
    await press(user, 'Apply mine again');
    await closed();
    expect(sent(calls)[1]!.body).toEqual({ reason: 'Changes again', updatedAt: now.updatedAt });
  });

  it('stops when the IDs of the set were corrected meanwhile', async () => {
    const gone = { ...reviewed, currentClasses: [], pastClasses: [] };
    const { user, calls } = open(reviewed, { api: meanwhile(reviewed, gone, REOPEN) });
    await menu(user, /^Back to Develop/);
    await user.type(await screen.findByRole('textbox', { name: /Reason/ }), 'Trial');
    await user.click(submit('Back to Develop'));
    expect(await screen.findByText('The IDs of this set were corrected')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Apply mine again' })).not.toBeInTheDocument();
    expect(submit('Back to Develop')).toBeDisabled();
    expect(sent(calls)).toHaveLength(1);
  });

  it('says so when somebody else did it already', async () => {
    const { user } = open(reviewed, { api: meanwhile(reviewed, develop, REOPEN) });
    await menu(user, /^Back to Develop/);
    await user.type(await reason(), 'Changes again');
    await user.click(submit('Back to Develop'));
    expect(await screen.findByText('The set is Develop already')).toBeInTheDocument();
    expect(submit('Back to Develop')).toBeDisabled();
  });
});

describe('the review in the opened class', () => {
  it('opens the points for a reader, who can change nothing', async () => {
    const { user } = open(reviewed, { editor: false });
    await press(user, /^25 ?ACU25X/);
    expect(
      screen.getByText(
        'Final since Dec 20, 2026, same IDs. 1 change point: 1 to test again, 0 without a new test.',
      ),
    ).toBeInTheDocument();
    await press(user, 'Show change points: ACU25X');
    expect(await screen.findByText(makePoint().text)).toBeInTheDocument();
    expect(screen.getByText('Functions: Eco via app')).toBeInTheDocument();
    expect(screen.getByText('Reviewed by Demo Manager on Dec 20, 2026')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Actions for/ })).not.toBeInTheDocument();
  });

  it('says that nothing changed, and nothing at all without a review', async () => {
    const { user, unmount } = open({ ...reviewed, changePoints: [] });
    await press(user, /^25 ?ACU25X/);
    expect(screen.getByText(/Nothing changed in the unit\.$/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Show change points/ })).not.toBeInTheDocument();
    unmount();
    const second = open(makeSetDetail());
    await press(second.user, /^25 ?ACU25X/);
    expect(screen.queryByText(/Final since/)).not.toBeInTheDocument();
  });
});
