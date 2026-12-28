import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { screen, waitFor, within } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';
import type { CatalogModelDetailDTO } from '@tmt/shared';
import {
  apiError,
  mockApi,
  openUrl,
  paged,
  userRef,
  type ApiCall,
} from '@/features/cases/test-utils';
import { answer, question } from '@/test/leave';
import { makeProject, renderWithProviders } from '@/test/render';
import { ModelPage } from './model-page';
import {
  editorAuth,
  freezeToday,
  HIDDEN_SENDER,
  makeClass,
  makeClassWithSets,
  makeModel,
  makeNewSetProposal,
  makePeriod,
  makeProposal,
  makeSet,
  testerAuth,
} from './test-fixtures';

const wrong = makeSet({ id: 50, eepromIndoor: 'EE-2261' });
const previous = makePeriod({ id: 400, validFrom: '2026-11-14', validTo: '2026-12-08' });
const with50 = makeClassWithSets([makePeriod({ id: 501, set: wrong }), previous], {
  size: 50,
  waiting: [makeProposal()],
});
const with25 = makeClassWithSets([makePeriod({ id: 251, set: wrong })], { size: 25 });
const without60 = makeClass({ size: 60, waiting: [makeNewSetProposal()], canDelete: false });
const model = makeModel({ classes: [with25, with50, without60] });
const RUN = { id: 1009, code: 'RUN-9', testedDate: '2026-12-10', planDocNo: '26TR-TEAM-12-001' };
const SEND = 'POST /catalog/proposals';

function open({
  auth = testerAuth(),
  shown = model,
  projects = [makeProject({ myRole: 'tester' })],
  api = {},
}: {
  auth?: ReturnType<typeof testerAuth>;
  shown?: CatalogModelDetailDTO;
  projects?: ReturnType<typeof makeProject>[];
  api?: Record<string, unknown>;
} = {}) {
  openUrl('/catalog/7?tab=classes');
  const server = mockApi({
    'GET /catalog/models/7': shown,
    'GET /projects': projects,
    'GET /projects/3/runs': paged([RUN]),
    [SEND]: makeProposal(),
    ...api,
  });
  return {
    ...server,
    ...renderWithProviders(
      <main tabIndex={-1}>
        <ModelPage modelId={7} />
      </main>,
      { auth },
    ),
  };
}

const requests = (code: string) => screen.findByRole('list', { name: `Requests for ${code}` });
async function openMenu(user: UserEvent, name: string) {
  await user.click(await screen.findByRole('button', { name: `Actions for ${name}` }));
  const menu = await screen.findByRole('menu');
  return within(menu);
}
const items = (menu: ReturnType<typeof within>) =>
  menu.getAllByRole('menuitem').map((i: HTMLElement) => i.textContent);
async function chooseRun(user: UserEvent) {
  await user.click(await screen.findByRole('combobox', { name: /Read in run/ }));
  await user.click(await screen.findByRole('option', { name: /RUN-9/ }));
}

beforeEach(() => void freezeToday());
afterEach(() => void jest.useRealTimers());

describe('requests on the Classes tab', () => {
  it('shows what waits under its class, with a count at the tab', async () => {
    open({ auth: editorAuth() });
    const of50 = await requests('ACU50X');
    expect(of50).toHaveTextContent('Waiting for approval');
    expect(of50).toHaveTextContent('EE-2216');
    expect(of50).toHaveTextContent('Demo Tester');
    expect(within(of50).getByRole('link', { name: 'RUN-9' })).toBeInTheDocument();
    expect(
      within(of50).getByRole('link', { name: 'Review the request for ACU50X' }),
    ).toHaveAttribute('href', '/catalog/approvals?proposal=21');
    expect(within(of50).queryByRole('button', { name: /Withdraw/ })).not.toBeInTheDocument();
    expect(screen.getByText('A set from RUN-18 waits')).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Classes and SW/EEPROM 2 waiting' }),
    ).toBeInTheDocument();
    // The class still shows the set that is recorded.
    expect(screen.getAllByText('EE-2261').length).toBeGreaterThan(1);
  });

  it('hides a sender of another project and gives no link to the run', async () => {
    open({
      shown: makeModel({ classes: [{ ...with50, waiting: [makeProposal({ ...HIDDEN_SENDER })] }] }),
    });
    const list = await requests('ACU50X');
    expect(list).toHaveTextContent('A person of another project');
    expect(within(list).queryByRole('link')).not.toBeInTheDocument();
  });

  it.each([
    [false, 'Read in RUN-9, approved by Demo Lead'],
    // The run was read again before the decision, so the set was not read in it.
    [true, 'Approved by Demo Lead'],
  ])('says where an approved set was read (read again: %s)', async (runLeft, text) => {
    const { evidence, note } = makeProposal();
    const period = makePeriod({
      source: 'run',
      proposal: {
        id: 21,
        origin: 'classes',
        status: 'approved',
        kind: 'new_configuration',
        senderHidden: false,
        note,
        decisionNote: null,
        runLeft,
        evidence,
      },
    });
    open({ shown: makeModel({ classes: [makeClassWithSets([period])] }) });
    expect(await screen.findByText(text)).toBeInTheDocument();
  });

  it('gives a tester only what a tester can do', async () => {
    const { user } = open();
    expect(items(await openMenu(user, 'ACU50X'))).toEqual([
      'Propose a correction',
      'Propose a new set',
      'History of this class',
    ]);
    await user.keyboard('{Escape}');
    expect(items(await openMenu(user, 'ACU60X'))).toEqual(['Propose IDs', 'History of this class']);
    expect(screen.queryByRole('button', { name: 'Add class' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Review the request/ })).not.toBeInTheDocument();
  });

  it('lets the sender take the request back', async () => {
    const { user, find } = open({
      shown: makeModel({ classes: [{ ...with50, waiting: [makeProposal({ own: true })] }] }),
      api: { 'POST /catalog/proposals/21/withdraw': makeProposal({ status: 'withdrawn' }) },
    });
    await user.click(await screen.findByRole('button', { name: /Withdraw the request for/ }));
    await user.click(await screen.findByRole('button', { name: 'Withdraw' }));
    await waitFor(() => expect(find('POST', '/catalog/proposals/21/withdraw')).toHaveLength(1));
  });

  it('does not offer it to a sender who may not send requests any more', async () => {
    open({
      auth: { ...testerAuth(), me: undefined as never },
      shown: makeModel({ classes: [{ ...with50, waiting: [makeProposal({ own: true })] }] }),
    });
    await requests('ACU50X');
    expect(screen.queryByRole('button', { name: /Withdraw/ })).not.toBeInTheDocument();
  });

  it('does not offer Delete for a class with a request', async () => {
    const { user } = open({ auth: editorAuth() });
    const menu = await openMenu(user, 'ACU60X');
    expect(items(menu)).not.toContain('Delete');
    expect(menu.getByRole('menuitem', { name: /Record IDs/ })).toHaveTextContent(
      'A request from RUN-18 is waiting.',
    );
  });

  it('asks a lead first, and goes on when it is something else', async () => {
    const { user } = open({ auth: editorAuth() });
    await user.click(
      (await openMenu(user, 'ACU60X')).getByRole('menuitem', { name: /Record IDs/ }),
    );
    const ask = await screen.findByRole('dialog', { name: 'A request for ACU60X is waiting' });
    expect(ask).toHaveTextContent('If RUN-18 read the same unit');
    expect(within(ask).getByRole('link', { name: 'Review' })).toHaveAttribute(
      'href',
      '/catalog/approvals?proposal=22',
    );
    await user.click(within(ask).getByRole('button', { name: 'Go on' }));
    expect(await screen.findByRole('dialog', { name: 'Record IDs: ACU60X' })).toBeInTheDocument();
  });

  it('asks a lead nothing for a class where nothing waits', async () => {
    const { user } = open({ auth: editorAuth() });
    await user.click(
      (await openMenu(user, 'ACU25X')).getByRole('menuitem', { name: 'Add new set' }),
    );
    expect(await screen.findByRole('dialog', { name: 'Add new set: ACU25X' })).toBeInTheDocument();
  });
});

describe('the dialog of a tester', () => {
  const start = async (user: UserEvent, code: string, item: string) => {
    await user.click((await openMenu(user, code)).getByRole('menuitem', { name: item }));
    return screen.findByRole('dialog');
  };

  it('sends a correction with the run and the note', async () => {
    const { user, find } = open();
    const dialog = await start(user, 'ACU25X', 'Propose a correction');
    expect(dialog).toHaveAccessibleName('Propose a correction: ACU25X');
    const field = within(dialog).getByRole('textbox', { name: 'EEPROM indoor' });
    expect(field).toHaveValue('EE-2261');
    await user.clear(field);
    await user.type(field, 'EE-2216');
    expect(dialog).toHaveTextContent('EEPROM indoor is different from the record.');
    expect(within(dialog).getByRole('radio', { name: /^The recorded ID is wrong/ })).toBeChecked();
    // One project, so it is not asked. The label is that of the record.
    expect(within(dialog).queryByText('Project')).not.toBeInTheDocument();
    expect(within(dialog).queryByRole('radio', { name: 'Final' })).not.toBeInTheDocument();
    await chooseRun(user);
    await user.type(within(dialog).getByLabelText(/Note/), 'Two digits were swapped');
    await user.click(within(dialog).getByRole('button', { name: 'Send for approval' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(find('POST', '/catalog/proposals')[0]?.body).toMatchObject({
      classId: 250,
      kind: 'id_correction',
      wrongConfigurationId: 50,
      eepromIndoor: 'EE-2216',
      runId: 1009,
      note: 'Two digits were swapped',
      currentPeriodId: 251,
    });
  });

  it('asks the label of a first set, and nothing about what happened', async () => {
    const { user, find } = open();
    const dialog = await start(user, 'ACU60X', 'Propose IDs');
    expect(within(dialog).queryByText('What happened')).not.toBeInTheDocument();
    await user.type(within(dialog).getByRole('textbox', { name: 'SW indoor' }), 'sw-4122');
    await user.click(within(dialog).getByRole('button', { name: 'Send for approval' }));
    expect(await within(dialog).findByText('Choose the run', { selector: 'p' })).toBeVisible();
    expect(find('POST', '/catalog/proposals')).toHaveLength(0);
    expect(within(dialog).getByRole('radio', { name: 'Develop' })).not.toBeChecked();
    await user.click(within(dialog).getByRole('radio', { name: 'Develop' }));
    await chooseRun(user);
    await user.type(within(dialog).getByLabelText(/Note/), 'Service tool');
    await user.click(within(dialog).getByRole('button', { name: 'Send for approval' }));
    await waitFor(() =>
      expect(find('POST', '/catalog/proposals')[0]?.body).toMatchObject({
        kind: 'new_configuration',
        wrongConfigurationId: null,
        swIndoor: 'SW-4122',
        swOutdoor: '',
        label: 'develop',
        currentPeriodId: null,
      }),
    );
  });

  it('asks for the project first when the person has more than one', async () => {
    const { user, calls } = open({
      projects: [
        makeProject({ myRole: 'tester' }),
        makeProject({ id: 4, key: 'DEMO2', name: 'Demo two', myRole: 'tester' }),
        makeProject({ id: 5, key: 'READ', name: 'Only read', myRole: 'viewer' }),
      ],
      api: { 'GET /projects/4/runs': paged([{ ...RUN, id: 77, code: 'RUN-7' }]) },
    });
    const dialog = await start(user, 'ACU25X', 'Propose a correction');
    expect(await within(dialog).findByText('Choose the project first')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('combobox', { name: 'Project of the run' }));
    expect(screen.queryByRole('option', { name: /READ/ })).not.toBeInTheDocument();
    await user.click(await screen.findByRole('option', { name: /DEMO2/ }));
    await user.click(await within(dialog).findByRole('combobox', { name: /Read in run/ }));
    expect(await screen.findByRole('option', { name: /RUN-7/ })).toBeInTheDocument();
    // Newest first, not the run somebody touched last.
    expect(calls.find((c: ApiCall) => c.path === '/projects/4/runs')!.query.get('order')).toBe(
      'newest',
    );
    // The server searches: the list is a page of all runs.
    await user.type(screen.getByPlaceholderText('Search runs…'), '55');
    await waitFor(() =>
      expect(
        calls.some((c: ApiCall) => c.path === '/projects/4/runs' && c.query.get('q') === '55'),
      ).toBe(true),
    );
  });

  it('points at the request that asks for the same already', async () => {
    const { user } = open({
      api: { [SEND]: apiError(409, 'CATALOG_PROPOSAL_WAITING', 'waits', { proposalId: 33 }) },
    });
    const dialog = await start(user, 'ACU25X', 'Propose a correction');
    const field = within(dialog).getByRole('textbox', { name: 'EEPROM indoor' });
    await user.type(field, '9');
    await chooseRun(user);
    await user.type(within(dialog).getByLabelText(/Note/), 'x');
    await user.click(within(dialog).getByRole('button', { name: 'Send for approval' }));
    expect(await within(dialog).findByRole('link', { name: 'Open that request' })).toHaveAttribute(
      'href',
      '/catalog/approvals?proposal=33',
    );
    // It is about these IDs only.
    await user.type(field, '8');
    expect(within(dialog).queryByRole('link', { name: 'Open that request' })).toBeNull();
  });

  it('keeps what was typed when the set changed meanwhile', async () => {
    let changed = false;
    const newer = makePeriod({ id: 252, set: makeSet({ id: 52, swIndoor: 'SW-4999' }) });
    const { user, find } = open({
      api: {
        'GET /catalog/models/7': () =>
          changed ? makeModel({ classes: [makeClassWithSets([newer], { size: 25 })] }) : model,
        [SEND]: (call: ApiCall) => {
          if ((call.body as { currentPeriodId: number }).currentPeriodId === 252)
            return makeProposal();
          changed = true;
          return apiError(409, 'CATALOG_CHANGED', 'changed', {
            changedBy: userRef(6, 'Demo Manager'),
            changedAt: '2026-12-21T06:00:00.000Z',
          });
        },
      },
    });
    const dialog = await start(user, 'ACU25X', 'Propose a correction');
    await user.type(within(dialog).getByRole('textbox', { name: 'EEPROM indoor' }), '9');
    await chooseRun(user);
    await user.type(within(dialog).getByLabelText(/Note/), 'x');
    await user.click(within(dialog).getByRole('button', { name: 'Send for approval' }));
    expect(await within(dialog).findByText(/Demo Manager saved a change/)).toBeInTheDocument();
    const again = within(dialog).getByRole('button', { name: 'Apply mine again' });
    await waitFor(() =>
      expect(within(dialog).getByRole('group', { name: 'Recorded now' })).toBeVisible(),
    );
    await user.click(again);
    await waitFor(() => expect(find('POST', '/catalog/proposals')).toHaveLength(2));
    expect(find('POST', '/catalog/proposals')[1]?.body).toMatchObject({
      currentPeriodId: 252,
      wrongConfigurationId: 52,
      eepromIndoor: 'EE-22619',
      // Nobody typed it, so the request does not ask to undo what was corrected meanwhile.
      swIndoor: 'SW-4999',
      note: 'x',
    });
  });

  it('asks before typed work is closed', async () => {
    const { user } = open();
    const dialog = await start(user, 'ACU25X', 'Propose a new set');
    expect(within(dialog).getByRole('textbox', { name: 'SW indoor' })).toHaveValue('');
    await user.type(within(dialog).getByRole('textbox', { name: 'SW indoor' }), 'S');
    await user.keyboard('{Escape}');
    await waitFor(() => expect(question()).toBeInTheDocument());
    await answer(user, 'Close without saving');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
