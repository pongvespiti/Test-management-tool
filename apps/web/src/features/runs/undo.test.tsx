import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { render, screen, waitFor, within } from '@testing-library/react';
import { toast } from 'sonner';
import { Toaster } from '@/components/ui/sonner';
import { cases, rc2, renderRun, run, savedRow, wideScreen } from './run-test-setup';

const PUT = 'PUT /projects/3/run-cases/102/result';
const UNDO = 'POST /projects/3/runs/7/results/undo';
const ENTRY = 'tmt:unsent:1:102';
const UNDONE = { undone: [{ runCaseId: 102, lastResultId: null }], skipped: [] };
const down = () =>
  new Response(JSON.stringify({ error: { code: 'X', message: 'X' } }), {
    status: 500,
    headers: { 'content-type': 'application/json' },
  });

async function open(handlers: Record<string, unknown>, at = { id: 102, title: 'Fan speed' }) {
  render(<Toaster />);
  const view = renderRun(`/projects/3/runs/7?case=${at.id}`, {
    handlers: { [UNDO]: UNDONE, ...handlers },
  });
  await screen.findByRole('heading', { name: at.title });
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

describe('undo does not lose typed text', () => {
  const DRAFTS = 'tmt:run-drafts:1:7';
  const typed = () => window.localStorage.getItem(DRAFTS) ?? '';
  /** The server has the result (the list shows it) although its answer never arrived. */
  const landed = cases.map((c) =>
    c.id === 102 ? { ...rc2, status: 'ok', actualResult: 'Runs', lastResultId: 1 } : c,
  );
  beforeEach(() => {
    wideScreen();
    Element.prototype.setPointerCapture = () => undefined;
  });
  afterEach(() => {
    toast.dismiss();
  });

  it('keeps what was typed on the case after the save that is then undone', async () => {
    const view = await open({ [PUT]: savedRow(rc2) });
    await view.user.click(screen.getByRole('button', { name: 'OK' }));
    await view.user.type(screen.getByLabelText('Actual result'), 'Runs');
    await view.user.click(screen.getByRole('button', { name: /Save.*next/ }));
    view.sync();
    await screen.findByRole('button', { name: 'Undo' });
    await view.user.click(screen.getByRole('row', { name: /UOT-002/ }));
    view.sync();
    await screen.findByRole('heading', { name: 'Fan speed' });
    await view.user.type(screen.getByLabelText('Actual result'), ' and hums');
    await view.user.click(screen.getByRole('button', { name: 'Undo' }));
    view.sync();
    await waitFor(() =>
      expect(view.api.find('POST', '/projects/3/runs/7/results/undo')).toHaveLength(1),
    );
    await waitFor(() =>
      expect(screen.getByLabelText('Actual result')).toHaveValue('Runs and hums'),
    );
  });

  it('keeps the text of a waiting undo when the page opens again on another case', async () => {
    const view = await open({ [PUT]: down });
    await saveAndUndo(view);
    view.unmount();
    await open(
      { [PUT]: down, 'GET /projects/3/runs/7/cases': landed },
      { id: 103, title: 'Wi-Fi pairing' },
    );
    expect(typed()).toContain('Runs');
  });

  it('keeps it when the page opens again on that case and another one is chosen', async () => {
    const view = await open({ [PUT]: down });
    await saveAndUndo(view);
    view.unmount();
    const again = await open({ [PUT]: down, 'GET /projects/3/runs/7/cases': landed });
    await again.user.click(screen.getByRole('row', { name: /UOT-003/ }));
    again.sync();
    await screen.findByRole('heading', { name: 'Wi-Fi pairing' });
    expect(typed()).toContain('Runs');
  });

  it('keeps it when a running timer is left behind while the undo waits', async () => {
    const view = await open({ [PUT]: down });
    await saveAndUndo(view);
    view.unmount();
    const again = await open({ [PUT]: down, 'GET /projects/3/runs/7/cases': landed });
    await again.user.click(screen.getByRole('button', { name: 'Start timer' }));
    await again.user.click(screen.getByRole('row', { name: /UOT-003/ }));
    again.sync();
    await screen.findByRole('heading', { name: 'Wi-Fi pairing' });
    expect(typed()).toContain('Runs');
  });

  it('keeps it when the case is left before the restored row has been read', async () => {
    const view = await open({ [PUT]: down });
    await saveAndUndo(view);
    view.unmount();
    // The server has undone, but reading the cases again takes a while.
    let reads = 0;
    let arrive: (value: unknown) => void = () => undefined;
    const slow = new Promise((resolve) => (arrive = resolve));
    let reach: (value: unknown) => void = () => undefined;
    const reached = new Promise((resolve) => (reach = resolve));
    const again = await open({
      [PUT]: async (c: never) => (await reached, savedRow(rc2)(c)),
      'GET /projects/3/runs/7/cases': () => (++reads === 1 ? landed : slow),
    });
    reach(null);
    await waitFor(() => expect(reads).toBeGreaterThan(1));
    await again.user.click(screen.getByRole('row', { name: /UOT-003/ }));
    again.sync();
    await screen.findByRole('heading', { name: 'Wi-Fi pairing' });
    expect(typed()).toContain('Runs');
    arrive(cases);
    await waitFor(() => expect(window.localStorage.getItem(ENTRY)).toBeNull());
    expect(typed()).toContain('Runs');
  });
});

describe('undo of a bulk result', () => {
  const BULK = 'POST /projects/3/runs/7/results/bulk';
  beforeEach(() => {
    wideScreen();
    Element.prototype.setPointerCapture = () => undefined;
  });
  afterEach(() => {
    toast.dismiss();
  });

  it('keeps the button when the server could not be reached, and undoes on the next press', async () => {
    let online = false;
    const { user, api } = await open({
      [BULK]: { affected: 1, changed: [], skipped: 0, resultIds: [9] },
      [UNDO]: () => (online ? UNDONE : down()),
    });
    await user.click(screen.getByRole('checkbox', { name: 'Select UOT-002' }));
    await user.click(screen.getByRole('button', { name: 'Set result' }));
    const asked = await screen.findByRole('dialog', { name: 'Set result' });
    await user.click(within(asked).getByRole('button', { name: 'OK' }));
    await user.click(within(asked).getByRole('button', { name: /^Set \d+ cases? to OK$/ }));
    await user.click(await screen.findByRole('button', { name: 'Undo' }));
    await waitFor(() => expect(api.find('POST', UNDO.slice(5))).toHaveLength(1));
    online = true;
    await user.click(await screen.findByRole('button', { name: 'Undo' }));
    await waitFor(() => expect(api.find('POST', UNDO.slice(5))).toHaveLength(2));
    expect(api.find('POST', UNDO.slice(5))[1]!.body).toEqual({ resultIds: [9], savedBy: 1 });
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
