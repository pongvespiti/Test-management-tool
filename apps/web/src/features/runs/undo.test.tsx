import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { render, screen, waitFor, within } from '@testing-library/react';
import { toast } from 'sonner';
import { Toaster } from '@/components/ui/sonner';
import { rc2, renderRun, run, savedRow, wideScreen } from './run-test-setup';

const PUT = 'PUT /projects/3/run-cases/102/result';
const UNDO = 'POST /projects/3/runs/7/results/undo';
const ENTRY = 'tmt:unsent:1:102';
const UNDONE = { undone: [{ runCaseId: 102, lastResultId: null }], skipped: [] };
const down = () =>
  new Response(JSON.stringify({ error: { code: 'X', message: 'X' } }), {
    status: 500,
    headers: { 'content-type': 'application/json' },
  });

async function open(handlers: Record<string, unknown>) {
  render(<Toaster />);
  const view = renderRun('/projects/3/runs/7?case=102', {
    handlers: { [UNDO]: UNDONE, ...handlers },
  });
  await screen.findByRole('heading', { name: 'Fan speed' });
  return view;
}

async function saveAndUndo({ user, sync }: Awaited<ReturnType<typeof open>>) {
  await user.click(screen.getByRole('button', { name: 'OK' }));
  await user.type(screen.getByLabelText('Actual result'), 'Runs');
  await user.click(screen.getByRole('button', { name: /Save.*next/ }));
  sync();
  await user.click(await screen.findByRole('button', { name: 'Undo' }));
  sync();
}

describe('undo of Save and next', () => {
  beforeEach(() => {
    wideScreen();
    // jsdom has no pointer capture; the toast asks for it when pressed.
    Element.prototype.setPointerCapture = () => undefined;
  });
  afterEach(() => {
    toast.dismiss();
    jest.restoreAllMocks();
  });

  it('takes the result back, opens the case with what was typed, and saves again', async () => {
    const view = await open({ [PUT]: savedRow(rc2) });
    await saveAndUndo(view);
    await waitFor(() =>
      expect(view.api.find('POST', '/projects/3/runs/7/results/undo')).toHaveLength(1),
    );
    expect(view.api.find('POST', '/projects/3/runs/7/results/undo')[0]!.body).toEqual({
      resultIds: [1],
      savedBy: 1,
    });
    await screen.findByRole('heading', { name: 'Fan speed' });
    await waitFor(() => expect(screen.getByLabelText('Actual result')).toHaveValue('Runs'));
    await view.user.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(view.api.find('PUT', '/projects/3/run-cases/102/result')).toHaveLength(3),
    );
    // The second send is the answered save asked again under its key, which gives its result id.
    const [first, again, next] = view.api.find('PUT', '/projects/3/run-cases/102/result');
    expect(again!.body).toEqual(first!.body);
    expect(next!.body).toMatchObject({
      actualResult: 'Runs',
      lastResultId: null,
    });
    expect(window.localStorage.getItem(ENTRY)).toBeNull();
  });

  it('undoes a save that had no answer only after it is answered, also after a reload', async () => {
    let online = false;
    const put = (c: never) => (online ? savedRow(rc2)(c) : down());
    const view = await open({ [PUT]: put });
    await saveAndUndo(view);
    expect(view.api.find('POST', '/projects/3/runs/7/results/undo')).toHaveLength(0);
    expect(JSON.parse(window.localStorage.getItem(ENTRY)!).saves[0]).toMatchObject({ undo: true });
    view.unmount();

    online = true;
    const again = await open({ [PUT]: put });
    await waitFor(() => expect(window.localStorage.getItem(ENTRY)).toBeNull());
    const [sent] = again.api.find('PUT', '/projects/3/run-cases/102/result');
    const [first] = view.api.find('PUT', '/projects/3/run-cases/102/result');
    expect(sent!.body).toEqual(first!.body);
    expect(again.api.find('POST', '/projects/3/runs/7/results/undo')).toHaveLength(1);
  });
});

describe('hand back', () => {
  beforeEach(() => wideScreen());

  it('asks once, then hands the own run back', async () => {
    const { user, api } = await open({
      'POST /projects/3/runs/7/hand-back': { ...run, tester: null },
    });
    await user.click(screen.getByRole('button', { name: 'Hand back run' }));
    const ask = await screen.findByRole('alertdialog', { name: 'Hand back KR_01?' });
    await user.click(within(ask).getByRole('button', { name: 'Hand back run' }));
    await waitFor(() => expect(api.find('POST', '/projects/3/runs/7/hand-back')).toHaveLength(1));
  });
});
