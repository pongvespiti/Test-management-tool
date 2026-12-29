import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { screen, waitFor, within } from '@testing-library/react';
import type { ResultHistoryDTO } from '@tmt/shared';
import { urlParams } from '../../cases/test-utils';
import { draftsKey } from '../drafts';
import { rc2, rc4, renderRun, savedRow, wideScreen } from '../run-test-setup';
import { bob } from '../test-fixtures';

const PUT = 'PUT /projects/3/run-cases/102/result';
const ENTRY = 'tmt:unsent:1:102';
const failure = (status: number, code: string, details?: unknown) =>
  new Response(JSON.stringify({ error: { code, message: code, details } }), {
    status,
    headers: { 'content-type': 'application/json' },
  });
const theirs: ResultHistoryDTO & { clientKey: string | null } = {
  id: 55,
  status: 'ng',
  actualResult: 'Stays at 25.0',
  remark: null,
  elapsedSec: null,
  waitingSec: null,
  stepResults: null,
  source: 'ui',
  executedBy: bob,
  executedAt: '2026-01-02T10:00:00.000Z',
  undoneAt: null,
  clientKey: null,
};
const changed = () => failure(409, 'RESULT_CHANGED', { result: theirs });
const entry = () => JSON.parse(window.localStorage.getItem(ENTRY) ?? 'null');

async function open(handler: unknown) {
  const view = renderRun('/projects/3/runs/7?case=102', { handlers: { [PUT]: handler as never } });
  await screen.findByRole('heading', { name: 'Fan speed' });
  return view;
}

async function typeAndSave(user: Awaited<ReturnType<typeof open>>['user'], button = 'Save') {
  await user.click(screen.getByRole('button', { name: 'OK' }));
  await user.type(screen.getByLabelText('Actual result'), 'Runs');
  await user.click(screen.getByRole('button', { name: button }));
}

describe('safe saving of results', () => {
  beforeEach(() => wideScreen());
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('keeps a result the server did not take, and says so', async () => {
    const { user } = await open(() => failure(500, 'X'));
    await typeAndSave(user);
    expect(await screen.findByText('1 result not saved yet')).toBeInTheDocument();
    expect(entry().state).toBe('waiting');
    expect(entry().draft.actualResult).toBe('Runs');
    expect(screen.getByLabelText('Actual result')).toHaveValue('Runs');
    expect(screen.getAllByText('Waiting to save').length).toBeGreaterThan(0);
  });

  it('retries with the same key and forgets the result only after the answer', async () => {
    let calls = 0;
    const { user, api } = await open((c: never) =>
      ++calls === 1 ? failure(500, 'X') : savedRow(rc2)(c),
    );
    await typeAndSave(user);
    await user.click(await screen.findByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(window.localStorage.getItem(ENTRY)).toBeNull());
    const [first, second] = api.find('PUT', '/projects/3/run-cases/102/result');
    expect(second!.body).toEqual(first!.body);
    expect(screen.queryByText('1 result not saved yet')).not.toBeInTheDocument();
    expect(screen.getByText(/Saved UOT-002 at/)).toBeInTheDocument();
  });

  it('sends what an earlier visit left, for the same person only', async () => {
    const save = {
      key: 'key-of-earlier-visit',
      body: { status: 'ok', actualResult: 'Typed offline', remark: '' },
      seen: null,
      draft: {
        status: 'ok',
        actualResult: 'Typed offline',
        remark: '',
        elapsedSec: 0,
        waitingSec: 0,
        timerStartedAt: null,
        stepResults: [],
      },
    };
    const left = (userId: number) => ({
      userId,
      projectId: 3,
      runId: 7,
      runCaseId: 102,
      displayId: 'UOT-002',
      state: 'auth',
      saves: [save],
      draft: save.draft,
      at: 1,
    });
    window.localStorage.setItem('tmt:unsent:9:102', JSON.stringify(left(9)));
    const other = await open(savedRow(rc2));
    expect(other.api.find('PUT', '/projects/3/run-cases/102/result')).toHaveLength(0);
    expect(screen.getByLabelText('Actual result')).toHaveValue('');
    other.unmount();

    window.localStorage.setItem(ENTRY, JSON.stringify(left(1)));
    const mine = await open(savedRow(rc2));
    await waitFor(() => expect(window.localStorage.getItem(ENTRY)).toBeNull());
    expect(mine.api.find('PUT', '/projects/3/run-cases/102/result')[0]!.body).toMatchObject({
      actualResult: 'Typed offline',
      clientKey: 'key-of-earlier-visit',
      lastResultId: null,
      savedBy: 1,
    });
    expect(window.localStorage.getItem('tmt:unsent:9:102')).not.toBeNull();
  });

  it('asks when somebody else recorded, starting on keeping theirs; the draft stays', async () => {
    const { user, api } = await open(changed);
    await typeAndSave(user);
    const dialog = await screen.findByRole('dialog', {
      name: 'Bob Lead already recorded UOT-002',
    });
    expect(within(dialog).getByText(/Stays at 25\.0/)).toBeInTheDocument();
    const keep = within(dialog).getByRole('button', { name: 'Keep NG of Bob Lead' });
    await waitFor(() => expect(keep).toHaveFocus());
    await user.click(keep);
    expect(api.find('PUT', '/projects/3/run-cases/102/result')).toHaveLength(1);
    expect(entry().state).toBe('held');
    expect(screen.getByText('There is a draft on this computer')).toBeInTheDocument();
    expect(screen.getByLabelText('Actual result')).toHaveValue('');
    await user.click(screen.getByRole('button', { name: 'Use the draft' }));
    expect(screen.getByLabelText('Actual result')).toHaveValue('Runs');
    expect(window.localStorage.getItem(ENTRY)).toBeNull();
  });

  it('saves my result on top of theirs when chosen', async () => {
    let calls = 0;
    const { user, api } = await open((c: never) => (++calls === 1 ? changed() : savedRow(rc2)(c)));
    await typeAndSave(user);
    await user.click(await screen.findByRole('button', { name: 'Use my OK' }));
    await waitFor(() => expect(window.localStorage.getItem(ENTRY)).toBeNull());
    expect(api.find('PUT', '/projects/3/run-cases/102/result')[1]!.body).toMatchObject({
      status: 'ok',
      actualResult: 'Runs',
      lastResultId: 55,
    });
  });

  it('never opens the question over the next case: it waits in the yellow line', async () => {
    const { user, sync } = await open(changed);
    await typeAndSave(user, 'Save & next');
    // The next case still to test (103 has its result).
    expect(urlParams().case).toBe('104');
    sync();
    expect(await screen.findByText('Choose which result to keep: 1 result')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Choose' }));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
  });

  it('gives a refused text back to the form', async () => {
    const { user } = await open(() => failure(422, 'STEP_NOTE_REQUIRED'));
    await typeAndSave(user);
    await waitFor(() => expect(window.localStorage.getItem(ENTRY)).toBeNull());
    expect(screen.getByLabelText('Actual result')).toHaveValue('Runs');
    expect(JSON.parse(window.localStorage.getItem(draftsKey(1, 7))!)[102].actualResult).toBe(
      'Runs',
    );
  });

  it('keeps "saw no result" when a refused text comes back after somebody recorded', async () => {
    const draft = {
      status: 'ok',
      actualResult: 'Refused earlier',
      remark: '',
      elapsedSec: 0,
      waitingSec: 0,
      timerStartedAt: null,
      stepResults: [],
    };
    window.localStorage.setItem(
      ENTRY,
      JSON.stringify({
        userId: 1,
        projectId: 3,
        runId: 7,
        runCaseId: 102,
        displayId: 'UOT-002',
        state: 'refused',
        saves: [{ key: 'key-of-refused', body: { status: 'ok' }, seen: null, draft }],
        draft,
        at: 1,
      }),
    );
    const { user, api } = renderRun('/projects/3/runs/7?case=102', {
      handlers: {
        [PUT]: savedRow(rc2),
        'GET /projects/3/runs/7/cases': [{ ...rc2, lastResultId: 9 }],
      },
    });
    await screen.findByDisplayValue('Refused earlier');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(api.find('PUT', '/projects/3/run-cases/102/result')).toHaveLength(1),
    );
    expect(api.find('PUT', '/projects/3/run-cases/102/result')[0]!.body).toMatchObject({
      lastResultId: null,
    });
  });

  it('replaces their step results too when my result is chosen', async () => {
    const steps = [
      { status: 'ng', actual: 'No screen' },
      { status: 'untested', actual: '' },
    ];
    let calls = 0;
    const { user, api } = renderRun('/projects/3/runs/7?case=104', {
      handlers: {
        'PUT /projects/3/run-cases/104/result': (c: never) =>
          ++calls === 1
            ? failure(409, 'RESULT_CHANGED', { result: { ...theirs, stepResults: steps } })
            : savedRow(rc4)(c),
      },
    });
    await screen.findByRole('heading', { name: 'Timer schedule' });
    const result = screen.getByRole('group', { name: 'Result' });
    await user.click(within(result).getByRole('button', { name: 'OK' }));
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await user.click(await screen.findByRole('button', { name: 'Use my OK' }));
    await waitFor(() => expect(calls).toBe(2));
    expect(api.find('PUT', '/projects/3/run-cases/104/result')[1]!.body).toMatchObject({
      status: 'ok',
      stepResults: null,
      elapsedSec: null,
    });
  });
});
