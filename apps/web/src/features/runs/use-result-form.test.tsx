import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { createRef, type ReactNode } from 'react';
import { AuthContext } from '@/providers/auth-provider';
import { ProjectProvider } from '@/providers/project-provider';
import { createTestQueryClient, makeAuth, makeProject } from '@/test/render';
import { mockApi } from '../cases/test-utils';
import { DraftStore } from './drafts';
import { RunTimer, RunTimerContext } from './run-timer';
import { makeRunCase } from './test-fixtures';
import { OutboxProvider } from './unsent/outbox-provider';
import { useResultForm, type ResultFormHandle, type UseResultFormOptions } from './use-result-form';

const rc = makeRunCase({ id: 102, displayId: 'UOT-002' });
const stepCase = makeRunCase({
  id: 104,
  displayId: 'UOT-004',
  template: 'steps',
  steps: [
    { action: 'Open', expected: 'Opens', sharedStepName: null },
    { action: 'Set', expected: 'Saved', sharedStepName: null },
  ],
});
const PUT_102 = 'PUT /projects/3/run-cases/102/result';

let now = 1_000_000;

function wrapperWith(timer: RunTimer | null = null) {
  const queryClient = createTestQueryClient();
  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>
        <AuthContext.Provider value={makeAuth()}>
          <ProjectProvider project={makeProject()}>
            <OutboxProvider>
              <RunTimerContext.Provider value={timer}>{children}</RunTimerContext.Provider>
            </OutboxProvider>
          </ProjectProvider>
        </AuthContext.Provider>
      </QueryClientProvider>
    );
  };
}

function setup(
  opts: Partial<UseResultFormOptions> = {},
  { timer = null, store = new DraftStore() }: { timer?: RunTimer | null; store?: DraftStore } = {},
) {
  const onNext = jest.fn();
  const ref = createRef<ResultFormHandle>();
  const options: UseResultFormOptions = {
    rc,
    runId: 7,
    store,
    editable: true,
    onNext,
    ...opts,
  };
  const view = renderHook((p: UseResultFormOptions) => useResultForm(p, ref), {
    initialProps: options,
    wrapper: wrapperWith(timer),
  });
  return { ...view, store, onNext, ref, options };
}

describe('useResultForm', () => {
  beforeEach(() => {
    now = 1_000_000;
    jest.spyOn(Date, 'now').mockImplementation(() => now);
  });
  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('draft', () => {
    it('follows the saved row until the tester edits, then keeps the edits', () => {
      const { result, rerender, options } = setup({ rc: makeRunCase({ id: 102, status: 'ok' }) });
      expect(result.current.draft.status).toBe('ok');
      expect(result.current.dirty).toBe(false);
      act(() => result.current.update({ remark: 'Seen twice' }));
      expect(result.current.dirty).toBe(true);
      // The saved row changes underneath (bulk update): the edit stays.
      rerender({ ...options, rc: makeRunCase({ id: 102, status: 'ng' }) });
      expect(result.current.draft).toMatchObject({ status: 'ok', remark: 'Seen twice' });
    });

    it('survives a re-render of the owner and is written to the store as it changes', () => {
      const { result, rerender, store, options } = setup();
      act(() => result.current.setStatus('ng'));
      act(() => result.current.update({ actualResult: 'Fan stays off' }));
      rerender(options);
      expect(result.current.draft).toMatchObject({ status: 'ng', actualResult: 'Fan stays off' });
      expect(store.get(102)).toMatchObject({ status: 'ng', actualResult: 'Fan stays off' });
    });

    it('is restored from the store when the case is opened again', () => {
      const first = setup();
      act(() => first.result.current.update({ remark: 'Typed' }));
      first.unmount();
      const second = setup({}, { store: first.store });
      expect(second.result.current.draft.remark).toBe('Typed');
      expect(second.result.current.dirty).toBe(true);
    });

    it('drops the stored draft when the edits equal the saved values again', () => {
      const { result, store } = setup();
      act(() => result.current.update({ remark: 'Typed' }));
      expect(store.get(102)).not.toBeNull();
      act(() => result.current.discard());
      expect(result.current.dirty).toBe(false);
      expect(store.get(102)?.remark ?? '').toBe('');
    });

    it('changes nothing when the tester may not record results', () => {
      const { result, ref } = setup({ editable: false });
      act(() => result.current.setStatus('ok'));
      act(() => ref.current!.addWaiting(30));
      expect(result.current.draft.status).toBe('untested');
      expect(result.current.draft.waitingSec).toBe(0);
    });

    it('records step results by index', () => {
      const { result } = setup({ rc: stepCase });
      act(() => result.current.setStepResult(1, { status: 'ng', actual: 'Nothing' }));
      expect(result.current.draft.stepResults).toEqual([
        { status: 'untested', actual: '' },
        { status: 'ng', actual: 'Nothing' },
      ]);
    });
  });

  describe('timer', () => {
    it('starts on open for a case without a result, not for one with a result', () => {
      expect(setup().result.current.running).toBe(true);
      const done = setup({ rc: makeRunCase({ id: 102, status: 'ok' }) });
      expect(done.result.current.running).toBe(false);
      act(() => done.result.current.toggleTimer());
      expect(done.result.current.running).toBe(true);
      act(() => done.result.current.toggleTimer());
      expect(done.result.current.running).toBe(false);
    });

    it('is stopped and kept as a draft when the owner unmounts', () => {
      const { unmount, store } = setup();
      now += 10_000;
      unmount();
      expect(store.get(102)).toMatchObject({ elapsedSec: 10, timerStartedAt: null });
    });

    it('forgets a few seconds spent only looking at the case', () => {
      const { unmount, store } = setup();
      now += 1000;
      unmount();
      expect(store.get(102)).toBeNull();
    });

    it('stops with the run pause and starts again on resume', () => {
      const timer = new RunTimer(() => now);
      const { result } = setup({}, { timer });
      expect(result.current.running).toBe(true);
      now += 5000;
      act(() => timer.pause());
      expect(result.current.running).toBe(false);
      expect(result.current.draft.elapsedSec).toBe(5);
      now += 60_000;
      act(() => timer.resume());
      expect(result.current.running).toBe(true);
      expect(result.current.draft.elapsedSec).toBe(5);
      expect(timer.getState().running).toBe(true);
    });

    it('adds waiting time through the handle and clears time with Reset timer', () => {
      const { result, ref } = setup();
      act(() => ref.current!.addWaiting(90.7));
      expect(result.current.draft.waitingSec).toBe(90);
      act(() => result.current.resetTimer());
      expect(result.current.draft).toMatchObject({
        elapsedSec: 0,
        waitingSec: 0,
        timerStartedAt: null,
      });
    });
  });

  describe('save', () => {
    it('sends the result and keeps the draft until the server answers', async () => {
      const api = mockApi({
        [PUT_102]: { ...rc, status: 'ng', actualResult: 'Fan stays off' },
      });
      const { result, store, onNext } = setup();
      act(() => result.current.setStatus('ng'));
      act(() => result.current.update({ actualResult: 'Fan stays off' }));
      act(() => result.current.save(false));
      expect(result.current.saving).toBe(true);
      await waitFor(() =>
        expect(api.find('PUT', '/projects/3/run-cases/102/result')).toHaveLength(1),
      );
      expect(api.find('PUT', '/projects/3/run-cases/102/result')[0]!.body).toEqual({
        status: 'ng',
        actualResult: 'Fan stays off',
        remark: '',
        lastResultId: null,
        clientKey: expect.any(String),
        savedBy: 1,
      });
      await waitFor(() => expect(result.current.saving).toBe(false));
      expect(result.current.unsent).toBeNull();
      expect(store.get(102)).toBeNull();
      expect(onNext).not.toHaveBeenCalled();
    });

    it('adds the counted time to the body and stops the timer on save', async () => {
      const api = mockApi({ [PUT_102]: { ...rc, status: 'ok' } });
      const { result } = setup();
      act(() => result.current.setStatus('ok'));
      now += 12_000;
      act(() => result.current.save(false));
      await waitFor(() =>
        expect(api.find('PUT', '/projects/3/run-cases/102/result')).toHaveLength(1),
      );
      expect(api.find('PUT', '/projects/3/run-cases/102/result')[0]!.body).toMatchObject({
        status: 'ok',
        elapsedSec: 12,
      });
      expect(result.current.running).toBe(false);
      await waitFor(() => expect(result.current.saving).toBe(false));
    });

    it('moves on at once with Save & next while the save completes', async () => {
      const api = mockApi({ [PUT_102]: { ...rc, status: 'ok' } });
      const { result, ref, onNext } = setup();
      act(() => ref.current!.setStatus('ok'));
      act(() => ref.current!.save({ next: true }));
      expect(onNext).toHaveBeenCalledTimes(1);
      await waitFor(() =>
        expect(api.find('PUT', '/projects/3/run-cases/102/result')).toHaveLength(1),
      );
      await waitFor(() => expect(result.current.saving).toBe(false));
    });

    it('sends step results only when a step was touched', async () => {
      const put = 'PUT /projects/3/run-cases/104/result';
      const api = mockApi({ [put]: { ...stepCase, status: 'ng' } });
      const { result } = setup({ rc: stepCase });
      act(() => result.current.setStatus('ng'));
      act(() => result.current.setStepResult(0, { status: 'ok' }));
      act(() => result.current.update({ actualResult: 'Stays off' }));
      act(() => result.current.save(false));
      await waitFor(() =>
        expect(api.find('PUT', '/projects/3/run-cases/104/result')).toHaveLength(1),
      );
      expect(api.find('PUT', '/projects/3/run-cases/104/result')[0]!.body).toMatchObject({
        status: 'ng',
        stepResults: [
          { status: 'ok', actual: '' },
          { status: 'untested', actual: '' },
        ],
      });
    });

    it('does not call the server for Save & next without a change, or when not editable', () => {
      const api = mockApi({ [PUT_102]: rc });
      const idle = setup({ rc: makeRunCase({ id: 102, status: 'ok' }) });
      act(() => idle.result.current.save(true));
      expect(idle.onNext).toHaveBeenCalledTimes(1);
      const locked = setup({ editable: false });
      act(() => locked.result.current.save(false));
      act(() => locked.result.current.save(true));
      expect(locked.onNext).not.toHaveBeenCalled();
      expect(api.calls.filter((c) => c.method === 'PUT')).toHaveLength(0);
    });

    it('gives the unsaved values to the defect prefill through getDraft', () => {
      const { result, ref } = setup();
      act(() => result.current.setStatus('ng'));
      act(() => result.current.update({ remark: 'Seen twice' }));
      expect(ref.current!.getDraft()).toMatchObject({ status: 'ng', remark: 'Seen twice' });
    });
  });
});
