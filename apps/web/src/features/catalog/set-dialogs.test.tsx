import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { screen, waitFor, within } from '@testing-library/react';
import type { CatalogModelDetailDTO } from '@tmt/shared';
import {
  apiError,
  mockApi,
  openUrl,
  urlParams,
  userRef,
  type ApiCall,
} from '@/features/cases/test-utils';
import { setCurrentLocale } from '@/lib/i18n/current';
import { mockRouter } from '@/test/mocks/next-navigation';
import { renderWithProviders } from '@/test/render';
import { ModelPage } from './model-page';
import {
  editorAuth,
  freezeToday,
  makeClass,
  makeClassWithSets,
  makeEntry,
  makeModel,
  makePeriod,
  makeSet,
  makeSetClass,
  makeSetDetail,
} from './test-fixtures';

const T1 = '2026-12-20T07:05:00.000Z';
const current = makePeriod();
const previous = makePeriod({
  id: 400,
  set: makeSet({ id: 40, eepromIndoor: 'EE-2210', label: 'develop' }),
  validFrom: '2026-11-14',
  validTo: '2026-12-08',
});
const with25 = makeClassWithSets([current, previous]);
const without60 = makeClass({ size: 60 });
const partly35 = makeClassWithSets([makePeriod({ id: 402, set: makeSet({ swOutdoor: '' }) })], {
  size: 35,
});
const model = makeModel({ classes: [with25, partly35, without60] });
const RECORD_60 = 'POST /catalog/classes/600/configurations';
const RECORD_25 = 'POST /catalog/classes/250/configurations';
const CORRECT = 'POST /catalog/configurations/41/correct';
const changed = () =>
  apiError(409, 'CATALOG_CHANGED', 'Someone else changed this record first', {
    changedBy: userRef(6, 'Demo Manager'),
    changedAt: T1,
  });

function open({
  editor = true,
  url = '/catalog/7?tab=classes',
  api = {},
  shown = model,
}: {
  editor?: boolean;
  url?: string;
  api?: Record<string, unknown>;
  shown?: CatalogModelDetailDTO;
} = {}) {
  openUrl(url);
  const { calls } = mockApi({
    'GET /catalog/models': [shown],
    'GET /catalog/models/7': shown,
    'GET /catalog/sizes': [],
    'GET /catalog/history': [],
    'GET /catalog/configurations/41': makeSetDetail(),
    'GET /catalog/configurations/40': makeSetDetail({ ...previous.set }),
    ...api,
  });
  return {
    calls,
    ...renderWithProviders(
      <main tabIndex={-1}>
        <ModelPage modelId={7} />
      </main>,
      editor ? { auth: editorAuth() } : {},
    ),
  };
}
type User = ReturnType<typeof open>['user'];
const posts = (calls: ApiCall[]) => calls.filter((c) => c.method === 'POST').map((c) => c.body);
const field = (name: string) => screen.getByRole('textbox', { name });
const press = (user: User, name: string | RegExp) =>
  user.click(within(screen.getByRole('dialog')).getByRole('button', { name }));
const label = (user: User, name: string) =>
  user.click(within(screen.getByRole('radiogroup', { name: 'Label' })).getByText(name));
const closed = () => waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
async function menu(user: User, code: string, item: string) {
  await user.click(await screen.findByRole('button', { name: `Actions for ${code}` }));
  await user.click(await screen.findByRole('menuitem', { name: item }));
  await screen.findByRole('dialog');
}
/** Answers the first call with `first` and the next ones with `then`. */
const once = (first: () => unknown, then: unknown) => {
  let used = false;
  return () => {
    if (used) return then;
    used = true;
    return first();
  };
};

beforeEach(() => void freezeToday());
afterEach(() => {
  jest.useRealTimers();
  localStorage.clear();
  setCurrentLocale('en');
});

describe('tab "Classes and SW/EEPROM"', () => {
  it('shows the four IDs, the period, the label and who typed them, and counts', async () => {
    const { container } = open();
    const row = (await screen.findByText('ACU25X')).closest('tr')!;
    const cells = within(row).getAllByRole('cell');
    expect(cells.slice(1, 7).map((c) => c.textContent)).toEqual([
      'SW-4120',
      'SW-3301',
      'EE-2214',
      'EE-1180',
      'Dec 8, 2026 – nowFinal',
      'Typed by Demo Lead',
    ]);
    expect(screen.getByText('1 of 3 classes have all 4 IDs')).toBeInTheDocument();
    expect(screen.getByText('ACU35X').closest('tr')).toHaveTextContent('Not recorded');
    expect(container.querySelectorAll('h1')).toHaveLength(1);
  });

  it('opens a class to its previous set with the changed ID marked in words', async () => {
    const { user } = open();
    const toggle = await screen.findByRole('button', { name: /^25 ?ACU25X/ });
    await user.click(toggle);
    const row = screen.getByText('Previous set').closest('tr')!;
    expect(row).toHaveTextContent('EE-2210 changed in the next set');
    expect(within(row).getAllByText('changed in the next set')).toHaveLength(1);
    expect(row).toHaveTextContent('Nov 14 – Dec 8, 2026');
    expect(screen.getByRole('button', { name: 'Add new set: ACU25X' })).toBeInTheDocument();
  });

  it('lets a reader open the sets but change nothing', async () => {
    const { user } = open({ editor: false });
    await user.click(await screen.findByRole('button', { name: /^25 ?ACU25X/ }));
    expect(screen.getByText('Previous set')).toBeInTheDocument();
    for (const name of [/Record IDs/, /Add new set/, /Correct an ID/, /^Actions for/])
      expect(screen.queryByRole('button', { name })).not.toBeInTheDocument();
  });

  it('offers what fits the class', async () => {
    const retired = makeClassWithSets([current], { size: 71, retiredAt: T1 });
    const { user } = open({
      shown: makeModel({ classes: [with25, without60, retired] }),
    });
    const items = async (name: string) => {
      await user.click(await screen.findByRole('button', { name: `Actions for ${name}` }));
      const names = (await screen.findAllByRole('menuitem')).map((i) => i.textContent);
      await user.keyboard('{Escape}');
      return names;
    };
    const BACK = 'Back to Develop…Needs a reason. Change points are withdrawn.';
    const first = ['Change market status', 'Use as reference class'];
    const last = ['History of this class', 'Retire'];
    // Only a unit in use with an indoor SW number stands in Compare.
    expect(await items('ACU25X')).toEqual([
      'Add new set',
      'Correct an ID',
      BACK,
      ...first,
      'Compare',
      ...last,
    ]);
    expect(await items('ACU60X')).toEqual(['Record IDs', ...first, ...last, 'Delete']);
    await user.click(screen.getByRole('button', { name: /^Expand Retired/ }));
    expect(await items('ACU71X')).toEqual([
      'Correct an ID',
      BACK,
      'History of this class',
      'Restore',
    ]);
    // A model with a recorded set can only be retired.
    expect(await items('ACU**X')).not.toContain('Delete');
  });

  it('opens Compare with the units that share the indoor SW number', async () => {
    const { user } = open();
    await user.click(await screen.findByRole('button', { name: 'Actions for ACU25X' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Compare' }));
    expect(mockRouter.push).toHaveBeenCalledWith(`/catalog/compare?q=${current.set.swIndoor}`);
  });

  it('opens the history of one class', async () => {
    const { user } = open();
    await user.click(await screen.findByRole('button', { name: 'Actions for ACU25X' }));
    await user.click(await screen.findByRole('menuitem', { name: 'History of this class' }));
    expect(mockRouter.push).toHaveBeenCalledWith('/catalog/7?tab=history&class=250');
  });
});

describe('Record IDs', () => {
  const openRecord = async (api: Record<string, unknown> = {}) => {
    const view = open({ api });
    await view.user.click(await screen.findByRole('button', { name: 'Record IDs: ACU60X' }));
    await screen.findByRole('dialog', { name: 'Record IDs: ACU60X' });
    return view;
  };

  it('chooses nothing for the person and says what is missing', async () => {
    const { user, calls } = await openRecord();
    await press(user, 'Record IDs');
    expect(await screen.findByText('Type at least one ID')).toBeInTheDocument();
    expect(
      screen.getByText('Choose the start date, or tick “Start not known”'),
    ).toBeInTheDocument();
    expect(screen.getByText('Choose one of the options')).toBeInTheDocument();
    expect(posts(calls)).toEqual([]);
  });

  it('takes "Type at least one ID" away when another field gets one', async () => {
    const { user } = await openRecord();
    await user.type(field('SW outdoor'), 'x');
    await user.clear(field('SW outdoor'));
    expect(screen.queryByText('Type at least one ID')).not.toBeInTheDocument();
    await press(user, 'Record IDs');
    await screen.findByText('Type at least one ID');
    await user.type(field('SW outdoor'), 'SW-3301');
    await waitFor(() => expect(screen.queryByText('Type at least one ID')).not.toBeInTheDocument());
    expect(field('SW indoor')).toBeValid();
    // The other missing values stay named.
    expect(screen.getByText('Choose one of the options')).toBeInTheDocument();
  });

  it('saves the first set, also with a start that is not known', async () => {
    const { user, calls } = await openRecord({ [RECORD_60]: without60 });
    await user.type(field('SW indoor'), 'sw-4120');
    await user.type(field('EEPROM outdoor'), 'EE-1180');
    await label(user, 'Develop');
    await user.click(screen.getByRole('checkbox', { name: 'Start not known' }));
    await press(user, 'Record IDs');
    await closed();
    expect(posts(calls)).toEqual([
      {
        swIndoor: 'SW-4120',
        swOutdoor: '',
        eepromIndoor: '',
        eepromOutdoor: 'EE-1180',
        label: 'develop',
        validFrom: null,
        currentPeriodId: null,
      },
    ]);
  });

  it('sends the day that was clicked, not the day before or after', async () => {
    const { user, calls } = await openRecord({ [RECORD_60]: without60 });
    await user.type(field('SW indoor'), 'SW-1');
    await label(user, 'Final');
    await user.click(screen.getByRole('button', { name: /Start date/ }));
    // The calendar opens at today; a later day cannot be chosen.
    expect(await screen.findByRole('button', { name: /December 23rd, 2026/ })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: /December 1st, 2026/ }));
    await press(user, 'Record IDs');
    await closed();
    expect(posts(calls)[0]).toMatchObject({ validFrom: '2026-12-01' });
  });

  it('explains another label in words, takes it over and waits for a second press', async () => {
    const refused = () =>
      apiError(409, 'CATALOG_SET_LABEL', 'x', {
        label: 'final',
        classCodes: ['ACU25X', 'ACU35X'],
        classCount: 5,
      });
    const { user, calls } = await openRecord({ [RECORD_60]: refused });
    await user.type(field('SW indoor'), 'SW-4120');
    await label(user, 'Develop');
    await user.click(screen.getByRole('checkbox', { name: 'Start not known' }));
    await press(user, 'Record IDs');
    const notice = await screen.findByRole('alert');
    expect(notice).toHaveTextContent('These four IDs have the label Final');
    expect(notice).toHaveTextContent('Used by ACU25X, ACU35X and 3 more.');
    expect(field('SW indoor')).toHaveValue('SW-4120');
    expect(posts(calls)).toHaveLength(1);
    await press(user, 'Record IDs');
    await waitFor(() => expect(posts(calls)).toHaveLength(2));
    expect(posts(calls)[1]).toMatchObject({ label: 'final' });
    // Other IDs: the label of those four no longer counts, the person's own is back.
    await user.type(field('SW indoor'), '9');
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
    await press(user, 'Record IDs');
    await waitFor(() => expect(posts(calls)).toHaveLength(3));
    expect(posts(calls)[2]).toMatchObject({ swIndoor: 'SW-41209', label: 'develop' });
  });

  it('gives the focus to the page when the button that opened it is gone', async () => {
    let saved = false;
    const recorded = makeClassWithSets([makePeriod({ id: 403 })], { size: 60 });
    const { user } = await openRecord({
      'GET /catalog/models/7': () =>
        saved ? makeModel({ classes: [with25, partly35, recorded] }) : model,
      [RECORD_60]: () => {
        saved = true;
        return recorded;
      },
    });
    await user.type(field('SW indoor'), 'SW-4120');
    await label(user, 'Final');
    await user.click(screen.getByRole('checkbox', { name: 'Start not known' }));
    await press(user, 'Record IDs');
    await closed();
    expect(screen.queryByRole('button', { name: 'Record IDs: ACU60X' })).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('main')).toHaveFocus());
  });
});

describe('Add new set', () => {
  const openAdd = async (api: Record<string, unknown> = {}) => {
    const view = open({ api });
    await menu(view.user, 'ACU25X', 'Add new set');
    return view;
  };
  const pickDay = async (user: User, day: RegExp) => {
    await user.click(screen.getByRole('button', { name: /Start date/ }));
    await user.click(await screen.findByRole('button', { name: day }));
  };

  it('shows the current set beside empty fields and says what happens to it', async () => {
    const { user } = await openAdd();
    const now = within(screen.getByRole('group', { name: 'Recorded now' }));
    expect(now.getByText('EE-2214')).toBeInTheDocument();
    expect(field('EEPROM indoor')).toHaveValue('');
    expect(screen.queryByRole('checkbox', { name: 'Start not known' })).not.toBeInTheDocument();
    expect(
      screen.getByText('The current set ends on this day and becomes the previous set.'),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Start date/ }));
    expect(await screen.findByRole('button', { name: /December 7th, 2026/ })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: /December 8th, 2026/ }));
    expect(screen.getByText(/so the new set replaces it/)).toBeInTheDocument();
  });

  it('keeps the values after a 409 and applies them on top of the newest set', async () => {
    const theirs = makePeriod({
      id: 405,
      set: makeSet({ id: 45, eepromIndoor: 'EE-2230' }),
      validFrom: '2026-12-10',
    });
    let refused = false;
    const { user, calls } = await openAdd({
      'GET /catalog/models/7': () =>
        refused ? makeModel({ classes: [makeClassWithSets([theirs, current, previous])] }) : model,
      [RECORD_25]: () => {
        if (refused) return with25;
        refused = true;
        return changed();
      },
    });
    await user.type(field('SW indoor'), 'SW-5000');
    await label(user, 'Final');
    await pickDay(user, /December 15th, 2026/);
    await press(user, 'Add new set');
    const notice = await screen.findByRole('alert');
    expect(notice).toHaveTextContent('Demo Manager saved a change');
    expect(field('SW indoor')).toHaveValue('SW-5000');
    expect(posts(calls)[0]).toMatchObject({ currentPeriodId: 401 });
    await press(user, 'Show the new value');
    expect(notice).toHaveTextContent('EEPROM indoorEE-2230');
    expect(notice).toHaveTextContent('Start dateDec 10, 2026');
    await press(user, 'Apply mine again');
    await closed();
    expect(posts(calls)[1]).toMatchObject({
      swIndoor: 'SW-5000',
      validFrom: '2026-12-15',
      currentPeriodId: 405,
    });
  });

  it('sends the period the person saw, not one that was loaded behind the dialog', async () => {
    let later = false;
    const { user, calls, queryClient } = await openAdd({
      'GET /catalog/models/7': () =>
        later
          ? makeModel({ classes: [makeClassWithSets([makePeriod({ id: 499 }), previous])] })
          : model,
      [RECORD_25]: changed,
    });
    later = true;
    await queryClient.invalidateQueries({ queryKey: ['catalog'] });
    await user.type(field('SW indoor'), 'SW-5000');
    await label(user, 'Final');
    await pickDay(user, /December 15th, 2026/);
    await press(user, 'Add new set');
    await screen.findByRole('alert');
    expect(posts(calls)[0]).toMatchObject({ currentPeriodId: 401 });
    // Only the id differs, so there is no new value, but the way forward stays open.
    expect(screen.getByRole('button', { name: 'Apply mine again' })).toBeEnabled();
  });

  it('words an overlap at the start date and refuses the same four IDs', async () => {
    const { user, calls } = await openAdd({
      [RECORD_25]: () =>
        apiError(409, 'CATALOG_PERIOD_OVERLAP', 'x', {
          earliestStart: '2026-12-08',
          latestStart: '2026-12-22',
        }),
    });
    for (const [name, id] of [
      ['SW indoor', 'SW-4120'],
      ['SW outdoor', 'SW-3301'],
      ['EEPROM indoor', 'EE-2214'],
      ['EEPROM outdoor', 'EE-1180'],
    ] as const)
      await user.type(field(name), id);
    await label(user, 'Final');
    await pickDay(user, /December 15th, 2026/);
    await press(user, 'Add new set');
    expect(await screen.findByText('The class uses these four IDs already')).toBeInTheDocument();
    expect(posts(calls)).toEqual([]);
    await user.type(field('SW indoor'), '1');
    await press(user, 'Add new set');
    expect(
      await screen.findByText(/Choose a day from Dec 8, 2026 to Dec 22, 2026/),
    ).toBeInTheDocument();
    expect(field('SW indoor')).toHaveValue('SW-41201');
  });
});

describe('Correct an ID', () => {
  const openCorrect = async (api: Record<string, unknown> = {}) => {
    const view = open({ api });
    await menu(view.user, 'ACU25X', 'Correct an ID');
    const save = within(screen.getByRole('dialog')).getByRole('button', {
      name: 'Save correction',
    });
    await waitFor(() => expect(save).toBeEnabled());
    return view;
  };
  const retype = async (user: User, name: string, value: string) => {
    await user.clear(field(name));
    await user.type(field(name), value);
  };
  const reason = () => screen.getByRole('textbox', { name: /Reason/ });

  it('says what happens to the change points of a reviewed set', async () => {
    const set = makeSet({ finalisedAt: T1, finalisedOn: T1.slice(0, 10) });
    const { user } = open({
      shown: makeModel({ classes: [makeClassWithSets([makePeriod({ set })])] }),
    });
    await menu(user, 'ACU25X', 'Correct an ID');
    expect(screen.getByText(/does not change the label.*use Back to Develop/)).toBeInTheDocument();
    expect(screen.queryByText(/go with the right IDs/)).not.toBeInTheDocument();
    await retype(user, 'EEPROM indoor', 'EE-2241');
    expect(screen.getByText(/go with the right IDs.*are not added to it/)).toBeInTheDocument();
  });

  it('starts from the record, names the change in words and needs a reason', async () => {
    const { user, calls } = await openCorrect({ [CORRECT]: makeSetDetail() });
    expect(field('EEPROM indoor')).toHaveValue('EE-2214');
    expect(screen.queryByText('Other classes have the same record')).not.toBeInTheDocument();
    await press(user, 'Save correction');
    expect(await screen.findByText('Change an ID or the start date first')).toBeInTheDocument();
    await retype(user, 'EEPROM indoor', 'EE-2241');
    expect(screen.getByText('EEPROM indoor is different from the record.')).toBeInTheDocument();
    await press(user, 'Save correction');
    expect(posts(calls)).toEqual([]);
    expect(reason()).toBeInvalid();
    await user.type(reason(), 'Typed wrong');
    await press(user, 'Save correction');
    await closed();
    expect(posts(calls)).toEqual([
      {
        swIndoor: 'SW-4120',
        swOutdoor: 'SW-3301',
        eepromIndoor: 'EE-2241',
        eepromOutdoor: 'EE-1180',
        classIds: [250],
        reason: 'Typed wrong',
      },
    ]);
  });

  const NOTHING = 'Change an ID or the start date first';
  const nothingGone = () =>
    waitFor(() => expect(screen.queryByText(NOTHING)).not.toBeInTheDocument());

  it('takes "change something first" away when another ID changes', async () => {
    const { user } = await openCorrect();
    await press(user, 'Save correction');
    await screen.findByText(NOTHING);
    await retype(user, 'SW outdoor', 'SW-3302');
    await nothingGone();
  });

  it('takes "change something first" away when only the start changes', async () => {
    const { user } = open();
    await user.click(await screen.findByRole('button', { name: /^25 ?ACU25X/ }));
    await menu(user, 'ACU25X, Nov 14 – Dec 8, 2026', 'Correct an ID');
    const save = await screen.findByRole('button', { name: 'Save correction' });
    await waitFor(() => expect(save).toBeEnabled());
    const unknown = screen.getByRole('checkbox', { name: 'Start not known' });
    await user.click(save);
    await screen.findByText(NOTHING);
    await user.click(unknown);
    await nothingGone();
    await user.click(unknown);
    await user.click(save);
    await screen.findByText(NOTHING);
    await user.click(screen.getByRole('button', { name: /Start date of this period/ }));
    await user.click(await screen.findByRole('button', { name: /November 10th, 2026/ }));
    await nothingGone();
  });

  it('lists the other classes with the same record and ticks none of them', async () => {
    const { user, calls } = await openCorrect({
      'GET /catalog/configurations/41': makeSetDetail({
        currentClasses: [makeSetClass(), makeSetClass({ size: 35 })],
        pastClasses: [makeSetClass({ size: 50 })],
      }),
      [CORRECT]: makeSetDetail(),
    });
    const list = within(screen.getByRole('group', { name: 'Other classes have the same record' }));
    expect(list.getByRole('checkbox', { name: /ACU25X/ })).toBeDisabled();
    expect(list.getByRole('checkbox', { name: /ACU25X/ })).toBeChecked();
    expect(list.getByRole('checkbox', { name: /ACU50X used it earlier/ })).not.toBeChecked();
    expect(list.getByRole('checkbox', { name: /ACU35X/ })).not.toBeChecked();
    await user.click(list.getByRole('checkbox', { name: /ACU35X/ }));
    await retype(user, 'SW indoor', 'SW-4121');
    await user.type(reason(), 'Typed wrong');
    await press(user, 'Save correction');
    await closed();
    expect(posts(calls)[0]).toMatchObject({ classIds: [250, 350] });
  });

  it('corrects the start of a previous set', async () => {
    const view = open({ api: { 'POST /catalog/configurations/40/correct': makeSetDetail() } });
    const { user, calls } = view;
    await user.click(await screen.findByRole('button', { name: /^25 ?ACU25X/ }));
    const PREVIOUS = 'ACU25X, Nov 14 – Dec 8, 2026';
    const opener = screen.getByRole('button', { name: `Actions for ${PREVIOUS}` });
    await menu(user, PREVIOUS, 'Correct an ID');
    const save = await screen.findByRole('button', { name: 'Save correction' });
    await waitFor(() => expect(save).toBeEnabled());
    expect(field('EEPROM indoor')).toHaveValue('EE-2210');
    await user.click(screen.getByRole('button', { name: /Start date of this period/ }));
    await user.click(await screen.findByRole('button', { name: /November 10th, 2026/ }));
    await user.type(reason(), 'Wrong day');
    await user.click(save);
    await closed();
    expect(posts(calls)[0]).toMatchObject({
      classIds: [250],
      period: { id: 400, validFrom: '2026-11-10' },
    });
    await waitFor(() => expect(opener).toHaveFocus());
  });

  /** After the first save the class has the period `theirs` instead of `current`. */
  const conflict = (theirs: ReturnType<typeof makePeriod>[], setDetail = makeSetDetail()) => {
    let refused = false;
    return {
      'GET /catalog/models/7': () =>
        refused ? makeModel({ classes: [makeClassWithSets(theirs)] }) : model,
      'GET /catalog/configurations/41': setDetail,
      'GET /catalog/configurations/45': makeSetDetail({ id: 45 }),
      [CORRECT]: () => {
        refused = true;
        return changed();
      },
      'POST /catalog/configurations/45/correct': makeSetDetail(),
    };
  };
  const theirs = makePeriod({ set: makeSet({ id: 45, swOutdoor: 'SW-3309' }) });

  it('keeps my change after a 409 and puts it on top of theirs', async () => {
    const { user, calls } = await openCorrect(conflict([theirs, previous]));
    await retype(user, 'EEPROM indoor', 'EE-2241');
    await user.type(reason(), 'Typed wrong');
    await press(user, 'Save correction');
    const notice = await screen.findByRole('alert');
    expect(notice).toHaveFocus();
    await press(user, 'Show the new value');
    expect(notice).toHaveTextContent('SW outdoorSW-3309');
    expect(field('EEPROM indoor')).toHaveValue('EE-2241');
    await press(user, 'Apply mine again');
    await closed();
    expect(calls.filter((c) => c.method === 'POST')[1]).toMatchObject({
      path: '/catalog/configurations/45/correct',
      body: { swOutdoor: 'SW-3309', eepromIndoor: 'EE-2241', reason: 'Typed wrong' },
    });
  });

  it('does not send ticks for another record without a look by the person', async () => {
    const shared = makeSetDetail({ currentClasses: [makeSetClass(), makeSetClass({ size: 35 })] });
    const { user, calls } = await openCorrect(conflict([theirs, previous], shared));
    await user.click(screen.getByRole('checkbox', { name: /ACU35X/ }));
    await retype(user, 'EEPROM indoor', 'EE-2241');
    await user.type(reason(), 'Typed wrong');
    await press(user, 'Save correction');
    await screen.findByRole('alert');
    await press(user, 'Apply mine again');
    expect(await screen.findByText('Only ACU25X is corrected now')).toBeInTheDocument();
    expect(posts(calls)).toHaveLength(1);
  });

  it('asks for a look when a ticked class left the same record meanwhile', async () => {
    const api = conflict([{ ...current, id: 411 }, previous]);
    let left = false;
    const { user, calls } = await openCorrect({
      ...api,
      'GET /catalog/configurations/41': () =>
        makeSetDetail({
          currentClasses: left ? [makeSetClass()] : [makeSetClass(), makeSetClass({ size: 35 })],
        }),
      [CORRECT]: () => {
        left = true;
        return changed();
      },
    });
    await user.click(screen.getByRole('checkbox', { name: /ACU35X/ }));
    await retype(user, 'EEPROM indoor', 'EE-2241');
    await user.type(reason(), 'Typed wrong');
    await press(user, 'Save correction');
    await screen.findByRole('alert');
    await press(user, 'Apply mine again');
    expect(await screen.findByText('Only ACU25X is corrected now')).toBeInTheDocument();
    expect(posts(calls)).toHaveLength(1);
  });

  it('treats "nothing to correct" as a change by somebody else', async () => {
    const { user } = await openCorrect({
      [CORRECT]: () => apiError(422, 'CATALOG_NOTHING_TO_CORRECT', 'x'),
    });
    await retype(user, 'EEPROM indoor', 'EE-2241');
    await user.type(reason(), 'Typed wrong');
    await press(user, 'Save correction');
    expect(await screen.findByRole('alert')).toHaveTextContent('Somebody saved a change');
    expect(field('EEPROM indoor')).toHaveValue('EE-2241');
  });

  it('says so when the period is gone, without a button that cannot work', async () => {
    const other = makePeriod({ id: 409, set: makeSet({ id: 49 }), validFrom: '2026-12-01' });
    const { user } = await openCorrect(conflict([other]));
    await retype(user, 'EEPROM indoor', 'EE-2241');
    await user.type(reason(), 'Typed wrong');
    await press(user, 'Save correction');
    expect(await screen.findByRole('alert')).toHaveTextContent('is no longer there');
    expect(screen.queryByRole('button', { name: 'Apply mine again' })).not.toBeInTheDocument();
  });

  it('accepts the label the right IDs have already with a second press', async () => {
    const { user, calls } = await openCorrect({
      [CORRECT]: once(
        () =>
          apiError(409, 'CATALOG_SET_LABEL', 'x', {
            label: 'develop',
            classCodes: [],
            classCount: 0,
          }),
        makeSetDetail(),
      ),
    });
    await retype(user, 'EEPROM indoor', 'EE-2241');
    await user.type(reason(), 'Typed wrong');
    await press(user, 'Save correction');
    expect(await screen.findByRole('alert')).toHaveTextContent('have the label Develop');
    expect(posts(calls)[0]).not.toHaveProperty('label');
    await press(user, 'Save correction');
    await closed();
    expect(posts(calls)[1]).toMatchObject({ label: 'develop' });
  });
});

describe('history of the sets', () => {
  const set = {
    swIndoor: 'SW-4120',
    swOutdoor: '',
    eepromIndoor: 'EE-2214',
    eepromOutdoor: 'EE-1180',
    label: 'final',
    validFrom: '2026-12-08',
  } as const;
  const of25 = { entityType: 'class', entityId: 250, classId: 250, size: 25 } as const;
  const history = [
    makeEntry({
      ...of25,
      id: 3,
      operationId: 'op-3',
      action: 'corrected',
      before: set,
      after: { ...set, eepromIndoor: 'EE-2241' },
      reason: 'Typed wrong',
    }),
    makeEntry({
      ...of25,
      id: 2,
      operationId: 'op-2',
      action: 'recorded',
      before: null,
      after: set,
    }),
    makeEntry({ id: 1 }),
  ];
  const api = { 'GET /catalog/history': history };

  it('names every ID and shows the reason of a correction', async () => {
    open({ editor: false, url: '/catalog/7?tab=history', api });
    const cells = (text: string) =>
      within(screen.getByText(text).closest('tr')!)
        .getAllByRole('cell')
        .slice(2)
        .map((c) => c.textContent);
    await screen.findByText('ID corrected');
    expect(cells('ID corrected')).toEqual([
      'EEPROM indoorEE-2214',
      'EEPROM indoorEE-2241',
      'Typed wrong',
    ]);
    expect(cells('SW/EEPROM set recorded')).toEqual([
      '—',
      'SW indoorSW-4120SW outdoorNot recordedEEPROM indoorEE-2214EEPROM outdoorEE-1180Start dateDec 8, 2026Final',
      '—',
    ]);
  });

  it('shows Change to Final once for all classes, with a row per change point', async () => {
    const point = {
      text: 'Eco from the app',
      decision: 'test_again' as const,
      reason: 'New command',
      functions: [{ functionId: 1, name: 'Eco', controlPaths: ['app' as const] }],
    };
    const fan = { text: 'Fan', decision: 'no_new_test' as const, reason: 'Tuned', functions: [] };
    const entry = (id: number, size: number) =>
      makeEntry({
        entityType: 'configuration',
        entityId: 41,
        classId: size * 10,
        size,
        id,
        action: 'finalised',
        before: { label: 'develop' },
        after: { label: 'final', points: [point, fan] },
      });
    const edited = makeEntry({
      ...entry(5, 25),
      operationId: 'op-9',
      action: 'points_changed',
      before: { label: 'final', points: [point, fan] },
      after: { label: 'final', points: [{ ...point, functions: [] }, fan] },
      reason: 'Wrong function',
    });
    open({
      editor: false,
      url: '/catalog/7?tab=history',
      api: { 'GET /catalog/history': [edited, entry(3, 25), entry(2, 35)] },
    });
    const cells = (row: HTMLElement) =>
      within(row)
        .getAllByRole('cell')
        .slice(1)
        .map((c) => c.textContent);
    await screen.findByText('Classes 25, 35');
    expect(screen.getByText('2 changes, newest first')).toBeInTheDocument();
    const rows = screen.getAllByRole('row').slice(1);
    expect(rows.map(cells)).toEqual([
      [
        'Class 25Change points edited',
        'Eco from the appTest againEco via appReason: New command1 other point did not change',
        'Eco from the appTest againNo functionReason: New command1 other point did not change',
        'Wrong function',
      ],
      [
        'Classes 25, 35Changed to Final, same IDs',
        'Develop',
        'Final',
        '2 change points: 1 to test again, 1 without a new test.',
      ],
      ['Change pointEco via app', 'Eco from the appTest again', 'New command'],
      ['Change pointNo function', 'FanNo new test', 'Tuned'],
    ]);
  });

  it('shows one class from the address, with a chip that removes the filter', async () => {
    const { user } = open({ url: '/catalog/7?tab=history&class=250', api });
    await screen.findByText('ID corrected');
    expect(screen.queryByText('Market status')).not.toBeInTheDocument();
    expect(screen.getByText('2 changes, newest first')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^Remove.*Class/ }));
    expect(urlParams()).toEqual({ tab: 'history' });
  });
});

it('shows the dialogs in Thai, with Final and Develop as they are', async () => {
  setCurrentLocale('th');
  localStorage.setItem('tmt.locale', 'th');
  const { user } = open();
  await user.click(await screen.findByRole('button', { name: 'บันทึกเลข: ACU60X' }));
  expect(await screen.findByRole('textbox', { name: 'SW คอยล์เย็น' })).toBeInTheDocument();
  expect(screen.getByText('Develop')).toBeInTheDocument();
  await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'บันทึกเลข' }));
  expect(await screen.findByText('กรอกอย่างน้อยหนึ่งเลข')).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'วันเริ่ม' }));
  const calendar = await screen.findByRole('grid', { name: /ธันวาคม/ });
  expect(within(calendar).queryByText('Su')).not.toBeInTheDocument();
});
