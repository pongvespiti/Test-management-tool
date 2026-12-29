import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';
import type { ProjectRole, RunDTO, RunUnitDTO } from '@tmt/shared';
import { apiError, type ApiCall } from '@/features/cases/test-utils';
import {
  editorAuth,
  freezeToday,
  LEAD,
  makeClass,
  makeClassWithSets,
  makeModel,
  makePeriod,
  makeProposal,
  makeSet,
  makeSetClass,
  makeSetDetail,
  testerAuth,
} from '@/features/catalog/test-fixtures';
import { answer, clickAppLink, question } from '@/test/leave';
import { renderRun, wideScreen } from '../run-test-setup';
import { counts, makeRun } from '../test-fixtures';
import { makeRunRef, makeUnit, UNIT_IDS } from './test-fixtures';

const UNIT = '/projects/3/runs/7/configuration';
const AT = '2026-12-20T03:00:00.000Z';
const model = makeModel({
  classes: [
    makeClassWithSets([
      makePeriod(),
      makePeriod({
        id: 400,
        validFrom: '2026-11-14',
        validTo: '2026-12-08',
        set: makeSet({ id: 40, swIndoor: 'SW-4119', label: 'develop' }),
      }),
    ]),
    makeClass({ size: 60 }),
  ],
});
const run = makeRun({
  counts: counts({ untested: 4 }),
  testedDate: '2026-12-20',
  environment: [
    { label: 'Unit model', value: '' },
    { label: 'SW ID', value: '' },
  ],
});

const options = { limits: { catalog: { maxReason: 500 } }, timer: { idleMinutes: 0 } };

function open(
  unit: RunUnitDTO,
  {
    api = {},
    role = 'tester',
    auth = testerAuth(),
    runDto = run,
  }: {
    api?: Record<string, unknown>;
    role?: ProjectRole;
    auth?: ReturnType<typeof testerAuth>;
    runDto?: RunDTO;
  } = {},
) {
  return renderRun('/projects/3/runs/7?case=102', {
    role,
    auth,
    runDto,
    handlers: {
      [`GET ${UNIT}`]: unit,
      'GET /catalog/models': [model],
      'GET /catalog/models/7': model,
      'GET /catalog/configurations/41': makeSetDetail({
        runs: [makeRunRef(16), makeRunRef(5), makeRunRef(7)],
      }),
      [`PUT ${UNIT}`]: makeUnit(),
      ...api,
    },
  });
}
/** The unit button of the strip: it opens the Unit tab of the left panel. */
const row = () => screen.findByRole('button', { name: /^Unit/ });
async function openBox(user: UserEvent) {
  await user.click(await row());
  return within(await screen.findByRole('group', { name: 'Unit tested' }));
}
const editor = async () =>
  within(await screen.findByRole('form', { name: 'Environment: unit tested' }));
const press = async (user: UserEvent, name: string) =>
  user.click(await screen.findByRole('button', { name }));
async function choose(user: UserEvent, box: string, option: RegExp | string) {
  const combo = screen.getByRole('combobox', { name: new RegExp(box) });
  await waitFor(() => expect(combo).toBeEnabled());
  await user.click(combo);
  await user.click(await screen.findByRole('option', { name: option }));
}
const puts = (calls: ApiCall[]) => calls.filter((c) => c.method === 'PUT' && c.path === UNIT);
const results = (calls: ApiCall[]) =>
  calls.filter((c) => c.method !== 'GET' && c.path.includes('/run-cases/'));

beforeEach(() => {
  freezeToday();
  wideScreen();
});
afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

describe('the unit of a run, to read', () => {
  it('leaves the unit button of a run without a unit as it was', async () => {
    const { user } = open(makeUnit({ state: 'not_recorded' }));
    expect(await row()).toHaveTextContent(/^Unit$/);
    const box = await openBox(user);
    expect(await box.findByText('No unit is recorded for this run.')).toBeInTheDocument();
    expect(box.getByRole('button', { name: 'Record the unit' })).toBeInTheDocument();
  });

  it('says class, label and state in the unit button', async () => {
    open(makeUnit());
    await waitFor(async () => expect(await row()).toHaveTextContent(/^UnitACU25XFinalKnown set$/));
  });

  it.each<[string, Partial<RunUnitDTO> & Parameters<typeof makeUnit>[0], RegExp, string[]]>([
    [
      'unconfirmed',
      { state: 'unconfirmed' },
      /Unit not confirmed.*IDs of RUN-16, only offered/,
      ['Same IDs', 'Type other IDs'],
    ],
    [
      'waiting, own request',
      {
        state: 'waiting',
        proposal: makeProposal({ own: true, createdAt: AT }),
      },
      /Waiting for approval.*Sent by Demo Tester, Dec 20, 2026\. You can keep testing\./,
      ['Change', 'Withdraw'],
    ],
    [
      'waiting, joined',
      { state: 'waiting', joined: true },
      /A request with these IDs waits\. You can keep testing\./,
      ['Change'],
    ],
    [
      'rejected',
      {
        state: 'rejected',
        proposal: makeProposal({
          status: 'rejected',
          decision: { by: LEAD, at: AT, note: 'The label says EE-2214.', approved: null },
        }),
      },
      /Reading rejected.*Reason: The label says EE-2214\..*Demo Lead, Dec 20, 2026/,
      ['Read again'],
    ],
    [
      'withdrawn',
      {
        state: 'withdrawn',
        proposal: makeProposal({
          status: 'withdrawn',
          decision: { by: LEAD, at: AT, note: null, approved: null },
        }),
      },
      /Request withdrawn/,
      ['Read again'],
    ],
    [
      'corrected later',
      { state: 'corrected_later', ids: { ...UNIT_IDS, eepromIndoor: 'EE-2261' } },
      /Recorded as EE-2261, corrected to EE-2214 by Demo Lead, Dec 20, 2026\. The run keeps the ID as recorded in it\..*Nothing to do here\./,
      [],
    ],
    [
      'approved, other IDs',
      {
        state: 'approved_other',
        ids: { ...UNIT_IDS, eepromOutdoor: 'EE-1108' },
        proposal: makeProposal({
          status: 'approved',
          decision: {
            by: LEAD,
            at: AT,
            note: null,
            approved: { kind: 'new_configuration', set: makeSet(), wrongSet: null },
          },
        }),
      },
      /Read as EE-1108, approved as EE-1180 by Demo Lead, Dec 20, 2026\./,
      ['Change'],
    ],
    [
      'approved',
      {
        state: 'approved',
        proposal: makeProposal({
          status: 'approved',
          decision: { by: LEAD, at: AT, note: null, approved: null },
        }),
      },
      /Approved by Demo Lead, Dec 20, 2026\./,
      ['Change'],
    ],
    ['known', { state: 'known' }, /Known set/, ['Change', 'Propose a correction']],
  ])('%s: says so and offers only what can be done', async (_name, state, text, actions) => {
    const { user } = open(makeUnit(state));
    const box = await openBox(user);
    await waitFor(() =>
      expect(screen.getByRole('group', { name: 'Unit tested' }).textContent).toMatch(text),
    );
    expect(box.queryAllByRole('button').map((b) => b.textContent)).toEqual(actions);
  });

  it('says what holds beside a linked set, and offers a re-run', async () => {
    const { user } = open(
      makeUnit({
        ids: { ...UNIT_IDS, swOutdoor: '' },
        label: 'develop',
        finalSince: true,
        labelCorrected: true,
        differences: [
          { label: 'SW ID', place: 'swIndoor', environment: 'SW-4119', read: 'SW-4120' },
        ],
      }),
    );
    const box = await openBox(user);
    expect(await box.findByText('SW outdoor was not read.')).toBeInTheDocument();
    expect(box.getByText('Read as Final, corrected to Develop')).toBeInTheDocument();
    expect(box.getByText(/tested it as Develop\. To test again, make a re-run/)).toBeVisible();
    expect(
      box.getByText('Environment says SW-4119, the unit was read as SW-4120.'),
    ).toBeInTheDocument();
    await user.click(box.getByRole('button', { name: 'Re-run' }));
    expect(await screen.findByRole('dialog', { name: /^Re-run/ })).toBeInTheDocument();
  });

  it('gives a viewer the state without an action', async () => {
    const { user } = open(makeUnit({ state: 'unconfirmed' }), {
      role: 'viewer',
      auth: { ...testerAuth(), me: undefined as never },
    });
    const box = await openBox(user);
    expect(await box.findByText('Unit not confirmed')).toBeInTheDocument();
    expect(box.queryByRole('button')).not.toBeInTheDocument();
  });

  it('keeps only Review in a completed plan', async () => {
    const { user } = open(makeUnit({ state: 'waiting', planCompleted: true }), {
      role: 'lead',
      auth: editorAuth(),
      runDto: { ...run, planStatus: 'completed' },
    });
    const box = await openBox(user);
    // The plan is locked, so nobody can go on testing.
    expect(box.queryByText(/You can keep testing/)).not.toBeInTheDocument();
    expect(await box.findByRole('link', { name: 'Review' })).toHaveAttribute(
      'href',
      '/catalog/approvals?proposal=21',
    );
    expect(box.queryByRole('button')).not.toBeInTheDocument();
  });

  it('never says "not recorded" when it could not be read', async () => {
    const { user } = open(makeUnit(), { api: { [`GET ${UNIT}`]: apiError(500, 'INTERNAL') } });
    const box = await openBox(user);
    expect(await box.findByText('Could not load the unit of this run')).toBeInTheDocument();
    expect(box.queryByText('No unit is recorded for this run.')).not.toBeInTheDocument();
  });
});

describe('recording the unit of a run', () => {
  it('links a set of the list without a question and names the rows it fills', async () => {
    const { user, api } = open(makeUnit({ state: 'not_recorded' }));
    await openBox(user);
    await press(user, 'Record the unit');
    await choose(user, 'Model', 'ACU**X');
    await choose(user, 'Class', /25/);
    await choose(user, 'SW/EEPROM set', /Current set/);
    expect(await screen.findByText(/Unit model: ACU25X, SW ID: SW-4120/)).toBeInTheDocument();
    await user.click((await editor()).getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(puts(api.calls)).toHaveLength(1));
    expect(puts(api.calls)[0]!.body).toMatchObject({
      updatedAt: null,
      unit: { classId: 250, configurationId: 41, swIndoor: '' },
    });
    const group = screen.getByRole('group', { name: 'Unit tested' });
    expect(await within(group).findByText('Known set')).toBeInTheDocument();
    expect(group).toHaveFocus();
  });

  it('asks what happened to other IDs, and sends a request with the answers', async () => {
    const { user, api } = open(makeUnit());
    await openBox(user);
    await press(user, 'Change');
    await choose(user, 'SW/EEPROM set', /Other IDs/);
    const form = await editor();
    const type = async (name: string, id: string) => {
      const input = form.getByRole('textbox', { name });
      await user.clear(input);
      await user.type(input, id);
    };
    await type('SW indoor', 'SW-4120');
    await type('SW outdoor', 'SW-3301');
    await type('EEPROM outdoor', 'EE-1180');
    await type('EEPROM indoor', 'EE-2241');
    expect(await form.findByText('EEPROM indoor is different. What happened?')).toBeVisible();
    expect(
      await form.findByText('Asks to correct EE-2214 to EE-2241. Also touches RUN-16 and RUN-5.'),
    ).toBeInTheDocument();
    // Nothing is chosen for the tester.
    await user.click(form.getByRole('button', { name: /^Save/ }));
    expect(await form.findByText('Say what happened')).toBeInTheDocument();
    expect(puts(api.calls)).toHaveLength(0);

    await user.click(form.getByRole('radio', { name: /The recorded ID is wrong/ }));
    await user.click(await form.findByRole('radio', { name: 'Develop' }));
    await user.type(form.getByRole('textbox', { name: /Note/ }), 'Read twice');
    await user.click(form.getByRole('button', { name: 'Save and send for approval' }));
    await waitFor(() => expect(puts(api.calls)).toHaveLength(1));
    expect(puts(api.calls)[0]!.body).toMatchObject({
      updatedAt: AT,
      unit: {
        classId: 250,
        configurationId: null,
        eepromIndoor: 'EE-2241',
        kind: 'id_correction',
        wrongConfigurationId: 41,
        label: 'develop',
        note: 'Read twice',
      },
    });
  });

  it('goes back to the field after "I typed it wrong" and saves nothing', async () => {
    const { user, api } = open(makeUnit());
    await openBox(user);
    await press(user, 'Change');
    await choose(user, 'SW/EEPROM set', /Other IDs/);
    const form = await editor();
    for (const [name, id] of [
      ['SW indoor', 'SW-4120'],
      ['SW outdoor', 'SW-3301'],
      ['EEPROM indoor', 'EE-2241'],
      ['EEPROM outdoor', 'EE-1180'],
    ] as const)
      await user.type(form.getByRole('textbox', { name }), id);
    await user.click(await form.findByRole('radio', { name: /I typed it wrong/ }));
    await waitFor(() => expect(form.getByRole('textbox', { name: 'EEPROM indoor' })).toHaveFocus());
    expect(puts(api.calls)).toHaveLength(0);
  });

  it('has no list for a class without a set: the IDs become the first one', async () => {
    const { user, api } = open(
      makeUnit({ state: 'unconfirmed', class: makeSetClass({ size: 60 }), offer: null }),
    );
    const box = await openBox(user);
    expect(await box.findByText('No IDs for this class')).toBeInTheDocument();
    expect(box.queryByRole('button', { name: 'Same IDs' })).not.toBeInTheDocument();
    await press(user, 'Type other IDs');
    const form = await editor();
    expect(await form.findByText(/They become the first set after approval/)).toBeInTheDocument();
    expect(form.queryByRole('combobox', { name: /SW\/EEPROM set/ })).not.toBeInTheDocument();
    await user.type(form.getByRole('textbox', { name: 'SW indoor' }), 'SW-9001');
    await user.click(await form.findByRole('radio', { name: 'Develop' }));
    await user.click(form.getByRole('button', { name: 'Save and send for approval' }));
    await waitFor(() => expect(puts(api.calls)).toHaveLength(1));
    expect(puts(api.calls)[0]!.body).toMatchObject({
      unit: { classId: 600, swIndoor: 'SW-9001', label: 'develop' },
    });
  });

  it('fills in what the environment names, and saves only on Save', async () => {
    const { user, api } = open(
      makeUnit({
        state: 'not_recorded',
        fromEnvironment: { classCode: 'ACU25X', class: makeSetClass(), ids: UNIT_IDS },
      }),
    );
    await openBox(user);
    await press(user, 'Record the unit');
    const form = await editor();
    expect(form.getByText(/^From the environment: ACU25X, SW-4120/)).toBeInTheDocument();
    await user.click(form.getByRole('button', { name: 'Fill in' }));
    await waitFor(() =>
      expect(form.getByRole('textbox', { name: 'SW indoor' })).toHaveValue(UNIT_IDS.swIndoor),
    );
    expect(puts(api.calls)).toHaveLength(0);
    await user.click(form.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(puts(api.calls)).toHaveLength(1));
    expect(puts(api.calls)[0]!.body).toMatchObject({
      updatedAt: null,
      unit: { classId: 250, ...UNIT_IDS },
    });
  });

  it('confirms the offered IDs of a copy with one press', async () => {
    const { user, api } = open(makeUnit({ state: 'unconfirmed' }));
    await openBox(user);
    const same = await screen.findByRole('button', { name: 'Same IDs' });
    await waitFor(() => expect(same).toBeEnabled());
    await user.click(same);
    await waitFor(() => expect(puts(api.calls)).toHaveLength(1));
    expect(puts(api.calls)[0]!.body).toMatchObject({
      updatedAt: AT,
      unit: { classId: 250, configurationId: 41 },
    });
  });

  it('asks Develop or Final again after the test date was moved', async () => {
    const { user, api } = open(makeUnit({ labelQuestion: true }));
    const box = await openBox(user);
    await user.click(await box.findByRole('radio', { name: 'Develop' }));
    await user.click(box.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(puts(api.calls)).toHaveLength(1));
    expect(puts(api.calls)[0]!.body).toMatchObject({
      unit: { ...UNIT_IDS, configurationId: null, label: 'develop' },
    });
  });

  it('removes the unit after a question', async () => {
    const { user, api } = open(makeUnit(), {
      api: { [`DELETE ${UNIT}`]: makeUnit({ state: 'not_recorded' }) },
    });
    await openBox(user);
    await press(user, 'Change');
    await user.click((await editor()).getByRole('button', { name: 'Remove unit' }));
    expect(question()).toHaveTextContent('Use this when the run tested no AC unit.');
    await user.click(within(question()!).getByRole('button', { name: 'Remove unit' }));
    expect(await screen.findByText('No unit is recorded for this run.')).toBeInTheDocument();
    expect(api.find('DELETE', UNIT)[0]!.query.get('updatedAt')).toBe(AT);
    await waitFor(() => expect(question()).not.toBeInTheDocument());
    await waitFor(() =>
      expect(screen.getByRole('group', { name: 'Unit tested' })).toContainElement(
        document.activeElement as HTMLElement,
      ),
    );
  });
});

describe('after an action of the unit box', () => {
  it('removes again, and saves nothing, when somebody else saved before the removal', async () => {
    const newer = makeUnit({ updatedAt: '2026-12-21T01:00:00.000Z', readLabel: 'develop' });
    let removals = 0;
    const { user, api } = open(makeUnit(), {
      api: {
        [`DELETE ${UNIT}`]: () =>
          (removals += 1) === 1
            ? apiError(409, 'RUN_UNIT_CHANGED', 'Changed', { unit: newer })
            : makeUnit({ state: 'not_recorded' }),
      },
    });
    await openBox(user);
    await press(user, 'Change');
    await user.click((await editor()).getByRole('button', { name: 'Remove unit' }));
    await user.click(within(question()!).getByRole('button', { name: 'Remove unit' }));
    await press(user, 'Apply mine again');
    expect(await screen.findByText('No unit is recorded for this run.')).toBeInTheDocument();
    expect(puts(api.calls)).toHaveLength(0);
    expect(api.find('DELETE', UNIT)[1]!.query.get('updatedAt')).toBe(newer.updatedAt);
  });

  it('keeps the focus in the box after typed IDs were given up', async () => {
    const { user } = open(makeUnit());
    await openBox(user);
    await press(user, 'Change');
    await choose(user, 'SW/EEPROM set', /Other IDs/);
    const form = await editor();
    await user.type(form.getByRole('textbox', { name: 'SW indoor' }), 'SW-9');
    await user.click(form.getByRole('button', { name: 'Cancel' }));
    await answer(user, 'Close without saving');
    await waitFor(() => expect(screen.queryByRole('form')).not.toBeInTheDocument());
    await waitFor(() =>
      expect(screen.getByRole('group', { name: 'Unit tested' })).toContainElement(
        document.activeElement as HTMLElement,
      ),
    );
  });

  it('keeps the focus in the box after a request was withdrawn', async () => {
    let isWithdrawn = false;
    const waiting = makeUnit({
      state: 'waiting',
      proposal: makeProposal({ own: true, createdAt: AT }),
    });
    const { user } = open(waiting, {
      api: {
        [`GET ${UNIT}`]: () => (isWithdrawn ? makeUnit({ state: 'withdrawn' }) : waiting),
        'GET /options': options,
        'POST /catalog/proposals/21/withdraw': () => {
          isWithdrawn = true;
          return makeProposal({ status: 'withdrawn' });
        },
      },
    });
    await openBox(user);
    await press(user, 'Withdraw');
    const dialog = within(await screen.findByRole('dialog'));
    const confirm = dialog.getByRole('button', { name: 'Withdraw' });
    await waitFor(() => expect(confirm).toBeEnabled());
    await user.click(confirm);
    await screen.findByRole('button', { name: 'Read again' });
    await waitFor(() =>
      expect(screen.getByRole('group', { name: 'Unit tested' })).toContainElement(
        document.activeElement as HTMLElement,
      ),
    );
  });

  it('keeps the focus in the box after "Same IDs", so that Enter records no result', async () => {
    const { user, api } = open(makeUnit({ state: 'unconfirmed' }));
    await openBox(user);
    const same = await screen.findByRole('button', { name: 'Same IDs' });
    await waitFor(() => expect(same).toBeEnabled());
    await user.click(same);
    await waitFor(() => expect(puts(api.calls)).toHaveLength(1));
    expect(screen.getByRole('group', { name: 'Unit tested' })).toContainElement(
      document.activeElement as HTMLElement,
    );
    await user.keyboard('{Enter}1');
    expect(results(api.calls)).toHaveLength(0);
  });
});

describe('the editor beside the rest of the run page', () => {
  const startTyping = async (user: UserEvent) => {
    await openBox(user);
    await press(user, 'Change');
    await choose(user, 'SW/EEPROM set', /Other IDs/);
    const input = (await editor()).getByRole('textbox', { name: 'SW indoor' });
    await user.type(input, 'SW-9');
    return input;
  };

  it('keeps every shortcut of the run page away', async () => {
    const { user, api } = open(makeUnit());
    const input = await startTyping(user);
    await user.keyboard('{Control>}{Enter}{/Control}');
    const save = (await editor()).getByRole('button', { name: /^Save/ });
    for (const key of ['1', '2', 'n', 'j', 'Enter']) {
      fireEvent.keyDown(save, { key });
      fireEvent.keyDown(input, { key, ctrlKey: key === 'Enter' });
      fireEvent.keyDown(screen.getByRole('group', { name: 'Unit tested' }), { key });
    }
    expect(results(api.calls)).toHaveLength(0);
    expect(screen.getByRole('heading', { name: 'Fan speed' })).toBeInTheDocument();
  });

  it('Esc in the editor is one level: it asks before typed IDs go', async () => {
    const { user } = open(makeUnit());
    await startTyping(user);
    await user.keyboard('{Escape}');
    expect(question()).toBeInTheDocument();
    await answer(user, 'Keep editing');
    expect(screen.getByRole('textbox', { name: 'SW indoor' })).toHaveValue('SW-9');
  });

  it('asks before the page is left, and says the state in the row meanwhile', async () => {
    const { user } = open(makeUnit());
    await startTyping(user);
    expect(await row()).toHaveTextContent('Known set');
    clickAppLink();
    expect(await screen.findByRole('alertdialog')).toHaveTextContent('Leave this page?');
    await answer(user, 'Stay on page');
    expect(screen.getByRole('textbox', { name: 'SW indoor' })).toHaveValue('SW-9');
  });

  it('asks before typed IDs are lost, by Cancel or by closing the row', async () => {
    const { user } = open(makeUnit());
    await startTyping(user);
    await user.click(await row());
    await answer(user, 'Keep editing');
    expect(screen.getByRole('textbox', { name: 'SW indoor' })).toHaveValue('SW-9');
    await user.click((await editor()).getByRole('button', { name: 'Cancel' }));
    expect(question()).toBeInTheDocument();
    await answer(user, 'Close without saving');
    expect(await screen.findByRole('button', { name: 'Change' })).toBeInTheDocument();
    expect(screen.queryByRole('form', { name: /unit tested/ })).not.toBeInTheDocument();
  });

  it('keeps the input after somebody else saved, and saves on top of it', async () => {
    const newer = makeUnit({ updatedAt: '2026-12-21T01:00:00.000Z', readLabel: 'final' });
    let n = 0;
    const { user, api } = open(makeUnit({ state: 'not_recorded' }), {
      api: {
        [`PUT ${UNIT}`]: () =>
          ++n === 1 ? apiError(409, 'RUN_UNIT_CHANGED', 'changed', { unit: newer }) : newer,
      },
    });
    await openBox(user);
    await press(user, 'Record the unit');
    await choose(user, 'Model', 'ACU**X');
    await choose(user, 'Class', /25/);
    await choose(user, 'SW/EEPROM set', /Previous set/);
    await user.click((await editor()).getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Somebody else changed this record')).toBeInTheDocument();
    await press(user, 'Show the new value');
    expect(screen.getByText('SW-4120')).toBeInTheDocument();
    await press(user, 'Apply mine again');
    await waitFor(() => expect(puts(api.calls)).toHaveLength(2));
    expect(puts(api.calls)[1]!.body).toMatchObject({
      updatedAt: newer.updatedAt,
      unit: { configurationId: 40 },
    });
  });

  it('keeps the input when the record of the class changed meanwhile', async () => {
    const { user } = open(makeUnit({ state: 'not_recorded' }), {
      api: { [`PUT ${UNIT}`]: apiError(422, 'RUN_UNIT_ANSWER_REQUIRED') },
    });
    await openBox(user);
    await press(user, 'Record the unit');
    await choose(user, 'Model', 'ACU**X');
    await choose(user, 'Class', /25/);
    await choose(user, 'SW/EEPROM set', /Previous set/);
    await user.click((await editor()).getByRole('button', { name: 'Save' }));
    expect(
      await screen.findByText('The record of this class changed meanwhile'),
    ).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: /SW\/EEPROM set/ })).toHaveTextContent('SW-4119');
  });

  it('opens the correction of the set of the run, filled in for a tester', async () => {
    const { user, api } = open(makeUnit(), {
      api: { 'POST /catalog/proposals': makeProposal() },
    });
    await openBox(user);
    await press(user, 'Propose a correction');
    const dialog = within(await screen.findByRole('dialog'));
    expect(dialog.getByText('KR_01')).toBeInTheDocument();
    expect(dialog.queryByRole('combobox', { name: /Read in run/ })).not.toBeInTheDocument();
    expect(api.find('GET', '/projects')).toHaveLength(0);
    const field = dialog.getByRole('textbox', { name: 'EEPROM indoor' });
    await user.clear(field);
    await user.type(field, 'EE-2241');
    await user.type(dialog.getByRole('textbox', { name: /Note|Reason/ }), 'Read twice');
    await user.click(dialog.getByRole('button', { name: /^Send/ }));
    await waitFor(() => expect(api.find('POST', '/catalog/proposals')).toHaveLength(1));
    expect(api.find('POST', '/catalog/proposals')[0]!.body).toMatchObject({
      classId: 250,
      runId: 7,
      kind: 'id_correction',
      wrongConfigurationId: 41,
      eepromIndoor: 'EE-2241',
      swIndoor: 'SW-4120',
      note: 'Read twice',
    });
  });

  it('lets a lead correct a set that only runs still have', async () => {
    const only = makeSet({ id: 39, swIndoor: 'SW-4000' });
    const withLinked = makeModel({
      classes: [makeClassWithSets([makePeriod()], { linkedSets: [only] })],
    });
    const { user, api } = open(makeUnit({ set: only }), {
      role: 'lead',
      auth: editorAuth(),
      api: {
        'GET /catalog/models/7': withLinked,
        'GET /catalog/configurations/39': makeSetDetail({ ...only, runs: [makeRunRef(7)] }),
        'POST /catalog/configurations/39/correct': withLinked,
      },
    });
    await openBox(user);
    await press(user, 'Correct an ID');
    const dialog = within(await screen.findByRole('dialog'));
    expect(dialog.getByText('Only in earlier runs')).toBeInTheDocument();
    expect(dialog.queryByText(/Start date/)).not.toBeInTheDocument();
    const field = dialog.getByRole('textbox', { name: 'SW indoor' });
    await user.clear(field);
    await user.type(field, 'SW-4001');
    expect(await dialog.findByText(/is linked to the right set/)).toHaveTextContent('RUN-7');
    await user.type(dialog.getByRole('textbox', { name: /Reason/ }), 'Typed wrong');
    await user.click(dialog.getByRole('button', { name: 'Save correction' }));
    await waitFor(() =>
      expect(api.calls.filter((c) => c.method !== 'GET' && c.path.includes('/39'))).toHaveLength(1),
    );
  });
});
