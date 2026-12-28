import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { screen, waitFor, within } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';
import type { RunUnitCheckRunDTO } from '@tmt/shared';
import { apiError, makeSuite, makeTree, member, mockApi } from '@/features/cases/test-utils';
import {
  freezeToday,
  makeClassWithSets,
  makeModel,
  makePeriod,
  makeSetDetail,
} from '@/features/catalog/test-fixtures';
import { makeUnit } from '@/features/runs/unit/test-fixtures';
import '@/test/leave'; // closes a question that a test leaves open
import { setNavigation } from '@/test/mocks/next-navigation';
import { makeProject, renderWithProviders } from '@/test/render';
import { PlanDetailPage } from './plan-detail-page';
import { PlanRunsCard } from './plan-runs-card';
import { counts, makePlan, makeRun } from './test-fixtures';

const model = makeModel({ classes: [makeClassWithSets([makePeriod()])] });
const RUNS = '/projects/3/plans/7/runs';
const UNIT = 'GET /projects/3/runs/21/configuration';

function open(api: Record<string, unknown> = {}) {
  const server = mockApi({
    [`GET ${RUNS}`]: [makeRun({ counts: counts({ ok: 8, ng: 1, untested: 1 }) })],
    'GET /projects/3/suites': [
      makeSuite({ id: 1, prefix: 'UOT', envTemplate: ['Unit model', 'Phone'], caseCount: 12 }),
    ],
    'GET /projects/3/suites/1/sections': makeTree(),
    'GET /projects/3/tags': [],
    'GET /projects/3/members': [member(1, 'Alice Tester', 'tester')],
    'GET /catalog/models': [model],
    'GET /catalog/models/7': model,
    'GET /catalog/configurations/41': makeSetDetail(),
    [`POST ${RUNS}`]: makeRun({ id: 30, code: 'UOT_01' }),
    ...api,
  });
  const view = renderWithProviders(
    <PlanRunsCard plan={makePlan()} editable canWrite canDelete={false} />,
    { project: makeProject({ myRole: 'tester' }) },
  );
  return { ...server, ...view };
}
async function newRun(user: UserEvent) {
  await user.click(await screen.findByRole('button', { name: 'New test run' }));
  const dialog = within(await screen.findByRole('dialog'));
  await waitFor(() =>
    expect(dialog.getByRole('textbox', { name: 'Test ID' })).toHaveValue('UOT_01'),
  );
  return dialog;
}
async function choose(user: UserEvent, box: RegExp, option: RegExp | string) {
  const combo = await screen.findByRole('combobox', { name: box });
  await waitFor(() => expect(combo).toBeEnabled());
  await user.click(combo);
  await user.click(await screen.findByRole('option', { name: option }));
}
async function runAction(user: UserEvent, item: string) {
  await user.click(await screen.findByRole('button', { name: 'Actions for run KR_01' }));
  await user.click(await screen.findByRole('menuitem', { name: item }));
  return within(await screen.findByRole('dialog'));
}

beforeEach(() => void freezeToday());
afterEach(() => void jest.useRealTimers());

describe('the unit of a new test run', () => {
  it('is left out when nobody chooses one', async () => {
    const { user, find } = open();
    const dialog = await newRun(user);
    expect(dialog.getByRole('region', { name: 'Unit tested (optional)' })).toBeInTheDocument();
    await user.click(dialog.getByRole('button', { name: 'Create test run' }));
    await waitFor(() => expect(find('POST', RUNS)).toHaveLength(1));
    expect(find('POST', RUNS)[0]!.body).not.toHaveProperty('unit');
  });

  it('goes with the run, and a half chosen one stops it', async () => {
    const { user, find } = open();
    const dialog = await newRun(user);
    await choose(user, /^Model/, 'ACU**X');
    await user.click(dialog.getByRole('button', { name: 'Create test run' }));
    expect(await dialog.findByText('Choose the class')).toBeInTheDocument();
    expect(find('POST', RUNS)).toHaveLength(0);
    await choose(user, /^Class/, /25/);
    await choose(user, /SW\/EEPROM set/, /Current set/);
    expect(await dialog.findByText(/Unit model: ACU25X/)).toBeInTheDocument();
    await user.click(dialog.getByRole('button', { name: 'Create test run' }));
    await waitFor(() => expect(find('POST', RUNS)).toHaveLength(1));
    expect(find('POST', RUNS)[0]!.body).toMatchObject({
      code: 'UOT_01',
      unit: { classId: 250, configurationId: 41 },
    });
  });

  it('says in the button that a request is sent, and keeps everything after a refusal', async () => {
    const { user, find } = open({ [`POST ${RUNS}`]: apiError(422, 'RUN_UNIT_ANSWER_REQUIRED') });
    const dialog = await newRun(user);
    await choose(user, /^Model/, 'ACU**X');
    await choose(user, /^Class/, /25/);
    await choose(user, /SW\/EEPROM set/, /Other IDs/);
    for (const [name, id] of [
      ['SW indoor', 'SW-4120'],
      ['SW outdoor', 'SW-3301'],
      ['EEPROM indoor', 'EE-2241'],
      ['EEPROM outdoor', 'EE-1180'],
    ] as const)
      await user.type(dialog.getByRole('textbox', { name }), id);
    await user.click(await dialog.findByRole('radio', { name: /This unit has a new set/ }));
    await user.click(dialog.getByRole('radio', { name: 'Final' }));
    await user.click(dialog.getByRole('button', { name: 'Create test run and send for approval' }));
    expect(
      await dialog.findByText('The record of this class changed meanwhile'),
    ).toBeInTheDocument();
    expect(find('POST', RUNS)[0]!.body).toMatchObject({
      unit: { kind: 'new_configuration', label: 'final', eepromIndoor: 'EE-2241' },
    });
    expect(dialog.getByRole('textbox', { name: 'EEPROM indoor' })).toHaveValue('EE-2241');
  });
});

describe('the unit of a copied run', () => {
  const COPIED = 'ACU25X is copied without its IDs. Confirm them on the page of the new run.';

  it('is announced for a duplicate and a re-run, and not when the environment stays behind', async () => {
    const { user } = open({ [UNIT]: makeUnit() });
    const duplicate = await runAction(user, 'Duplicate for a new configuration…');
    expect(await duplicate.findByText(COPIED)).toBeInTheDocument();
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    const rerun = await runAction(user, 'Re-run NG / blocked…');
    expect(await rerun.findByText(COPIED)).toBeInTheDocument();
    await user.click(rerun.getByRole('switch', { name: /Copy the environment/ }));
    expect(rerun.getByText('The unit is not copied.')).toBeInTheDocument();
  });

  it('is not spoken of when the run has none', async () => {
    const { user, find } = open({ [UNIT]: makeUnit({ state: 'not_recorded' }) });
    const rerun = await runAction(user, 'Re-run NG / blocked…');
    await waitFor(() => expect(find('GET', UNIT.slice(4))).toHaveLength(1));
    expect(rerun.queryByText(/is copied without its IDs/)).not.toBeInTheDocument();
  });
});

describe('completing a plan with open units', () => {
  const CHECK = '/projects/3/plans/7/unit-check';
  const check = (id: number, overrides: Partial<RunUnitCheckRunDTO> = {}): RunUnitCheckRunDTO => ({
    runId: id,
    runCode: `RUN-${id}`,
    classCode: 'ACU25X',
    reason: 'waiting',
    ...overrides,
  });
  async function ask(answer: unknown) {
    setNavigation({ params: { projectId: '3', planId: '7' } });
    const server = mockApi({
      'GET /projects/3/plans/7': makePlan(),
      [`GET ${RUNS}`]: [makeRun()],
      'GET /projects/3/members': [],
      [`GET ${CHECK}`]: answer,
      'POST /projects/3/plans/7/complete': makePlan({ status: 'completed' }),
    });
    const { user } = renderWithProviders(<PlanDetailPage />, {
      project: makeProject({ myRole: 'tester' }),
    });
    await user.click(await screen.findByRole('button', { name: 'Complete & lock results' }));
    return { user, ...server, dialog: await screen.findByRole('alertdialog') };
  }

  it('names at most ten runs with their reason, and can go on', async () => {
    const runs = [
      check(1),
      check(2, { reason: 'label' }),
      check(3, { reason: 'not_recorded', classCode: null }),
      ...Array.from({ length: 9 }, (_, i) => check(i + 4, { reason: 'unconfirmed' })),
    ];
    const { user, dialog, find } = await ask({ runs });
    expect(dialog).toHaveTextContent('RUN-1 ACU25X: Waiting for approval');
    expect(dialog).toHaveTextContent('RUN-2 ACU25X: Develop or Final is not answered');
    expect(dialog).toHaveTextContent('RUN-3: Not recorded');
    expect(dialog).not.toHaveTextContent('RUN-11');
    expect(dialog).toHaveTextContent('and 2 more');
    expect(dialog).toHaveTextContent('the unit cannot be read again until the plan is reopened');
    expect(dialog).toHaveTextContent('A lead or manager can still approve.');
    await user.click(within(dialog).getByRole('button', { name: 'Complete & lock' }));
    await waitFor(() => expect(find('POST', '/projects/3/plans/7/complete')).toHaveLength(1));
  });

  it.each([
    ['no run has an open unit', { runs: [] }],
    ['they cannot be read', apiError(500, 'INTERNAL')],
  ])('asks the question of today when %s', async (_name, answer) => {
    const { dialog } = await ask(answer);
    expect(dialog).toHaveTextContent('Complete the plan and lock its results?');
    expect(dialog).not.toHaveTextContent('Units that are not settled');
  });

  it('asks wholly in Thai', async () => {
    window.localStorage.setItem('tmt.locale', 'th');
    setNavigation({ params: { projectId: '3', planId: '7' } });
    mockApi({
      'GET /projects/3/plans/7': makePlan(),
      [`GET ${RUNS}`]: [makeRun()],
      'GET /projects/3/members': [],
      [`GET ${CHECK}`]: { runs: [check(1)] },
    });
    const { user } = renderWithProviders(<PlanDetailPage />, {
      project: makeProject({ myRole: 'tester' }),
    });
    await user.click(await screen.findByRole('button', { name: 'เสร็จสิ้นและล็อกผล' }));
    const dialog = await screen.findByRole('alertdialog');
    expect(dialog).not.toHaveTextContent(/until you|only a lead|read-only|No overall/);
    window.localStorage.removeItem('tmt.locale');
  });
});
