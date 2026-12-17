import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { makeAuth } from '@/test/render';
import { testOptions } from '../cases/test-utils';
import { renderRun, wideScreen } from './run-test-setup';

/** A promise the test settles by hand. */
function deferred() {
  let resolve!: (value: unknown) => void;
  const promise = new Promise((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

const lists = () =>
  document.querySelector('section[aria-label="Cases in this run"]')!.parentElement!;
/** jsdom has no PointerEvent, so a mouse event of the pointer type carries the position. */
const pointer = (type: string, clientX: number) =>
  fireEvent(handle(), new MouseEvent(type, { clientX, bubbles: true }));
const handle = () => screen.getByRole('separator', { name: 'Resize the case list' });

/** A container 1116 px wide (1100 px for the two panes) that reports its size when observed. */
function measuredContainer() {
  jest.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(1116);
  class Observer {
    constructor(private readonly callback: () => void) {}
    observe() {
      this.callback();
    }
    unobserve() {}
    disconnect() {}
  }
  globalThis.ResizeObserver = Observer as never;
  Element.prototype.setPointerCapture = () => undefined;
}

const savedBy = (runListPercent: number | null) => ({
  me: { ...makeAuth().me!, preferences: { deviceTableView: null, runListPercent } },
});
const puts = (api: ReturnType<typeof renderRun>['api']) => api.find('PUT', '/auth/me/preferences');

describe('Run page: divider between the case list and the case panel', () => {
  beforeEach(() => wideScreen());
  const observer = globalThis.ResizeObserver;
  afterEach(() => {
    jest.restoreAllMocks();
    globalThis.ResizeObserver = observer;
  });

  it('starts at the default share from the options, inside the limits', async () => {
    renderRun('/projects/3/runs/7?case=102');
    await screen.findByRole('heading', { name: 'Fan speed' });
    expect(handle()).toHaveAttribute('aria-valuenow', '40');
    expect(handle()).toHaveAttribute('aria-valuemin', '25');
    expect(handle()).toHaveAttribute('aria-valuemax', '60');
    expect(handle()).toHaveAttribute('aria-disabled', 'false');
    expect(lists().style.getPropertyValue('--run-list-fr')).toBe('40fr');
    expect(lists().style.getPropertyValue('--run-case-fr')).toBe('60fr');
  });

  it('uses the share the backend sends', async () => {
    const options = testOptions();
    renderRun('/projects/3/runs/7?case=102', {
      handlers: {
        'GET /options': {
          ...options,
          limits: {
            ...options.limits,
            runListPercent: { min: 20, max: 50, default: 30, step: 10 },
          },
        },
      },
    });
    await screen.findByRole('heading', { name: 'Fan speed' });
    expect(handle()).toHaveAttribute('aria-valuenow', '30');
    expect(handle()).toHaveAttribute('aria-valuemin', '20');
    expect(handle()).toHaveAttribute('aria-valuemax', '50');
    handle().focus();
    fireEvent.keyDown(handle(), { key: 'ArrowRight' });
    expect(handle()).toHaveAttribute('aria-valuenow', '40');
  });

  it('is disabled until the options have arrived', async () => {
    const { promise: pending, resolve: release } = deferred();
    renderRun('/projects/3/runs/7?case=102', {
      handlers: { 'GET /options': () => pending },
    });
    await screen.findByRole('heading', { name: 'Fan speed' });
    expect(handle()).toHaveAttribute('aria-disabled', 'true');
    expect(handle()).not.toHaveAttribute('aria-valuenow');
    expect(handle()).toHaveAttribute('tabindex', '-1');
    fireEvent.keyDown(handle(), { key: 'ArrowRight' });
    expect(lists().style.getPropertyValue('--run-list-fr')).toBe('');
    release(testOptions());
    await waitFor(() => expect(handle()).toHaveAttribute('aria-disabled', 'false'));
    expect(handle()).toHaveAttribute('aria-valuenow', '40');
  });

  it('moves with the arrow keys, Home and End', async () => {
    renderRun('/projects/3/runs/7?case=102');
    await screen.findByRole('heading', { name: 'Fan speed' });
    handle().focus();
    fireEvent.keyDown(handle(), { key: 'ArrowRight' });
    expect(handle()).toHaveAttribute('aria-valuenow', '45');
    expect(lists().style.getPropertyValue('--run-list-fr')).toBe('45fr');
    expect(lists().style.getPropertyValue('--run-case-fr')).toBe('55fr');
    fireEvent.keyDown(handle(), { key: 'ArrowLeft' });
    fireEvent.keyDown(handle(), { key: 'ArrowLeft' });
    expect(handle()).toHaveAttribute('aria-valuenow', '35');
    fireEvent.keyDown(handle(), { key: 'End' });
    expect(handle()).toHaveAttribute('aria-valuenow', '60');
    fireEvent.keyDown(handle(), { key: 'Home' });
    expect(handle()).toHaveAttribute('aria-valuenow', '25');
  });

  it('follows a drag and keeps the case panel at least 480 px wide', async () => {
    measuredContainer();
    renderRun('/projects/3/runs/7?case=102');
    await screen.findByRole('heading', { name: 'Fan speed' });
    // 1100 px for the panes: the list may take 620 px (56 %), the case panel keeps 480 px.
    expect(handle()).toHaveAttribute('aria-valuemax', '56');
    pointer('pointerdown', 400);
    pointer('pointermove', 510);
    expect(handle()).toHaveAttribute('aria-valuenow', '50');
    pointer('pointermove', 900);
    expect(handle()).toHaveAttribute('aria-valuenow', '56');
    pointer('pointermove', -400);
    expect(handle()).toHaveAttribute('aria-valuenow', '25');
    pointer('pointerup', 0);
    pointer('pointermove', 600);
    expect(handle()).toHaveAttribute('aria-valuenow', '25');
  });

  describe('saving the width per person', () => {
    it('starts at the share the person saved, inside the limits', async () => {
      renderRun('/projects/3/runs/7?case=102', { auth: savedBy(50) });
      await screen.findByRole('heading', { name: 'Fan speed' });
      expect(handle()).toHaveAttribute('aria-valuenow', '50');
      expect(lists().style.getPropertyValue('--run-list-fr')).toBe('50fr');
    });

    it('uses the default from the options when nothing is saved', async () => {
      renderRun('/projects/3/runs/7?case=102', { auth: savedBy(null) });
      await screen.findByRole('heading', { name: 'Fan speed' });
      expect(handle()).toHaveAttribute('aria-valuenow', '40');
    });

    it('pulls a saved share back inside the limits', async () => {
      renderRun('/projects/3/runs/7?case=102', { auth: savedBy(90) });
      await screen.findByRole('heading', { name: 'Fan speed' });
      expect(handle()).toHaveAttribute('aria-valuenow', '60');
    });

    it('saves once, when the pointer is released, not while dragging', async () => {
      measuredContainer();
      const { api } = renderRun('/projects/3/runs/7?case=102');
      await screen.findByRole('heading', { name: 'Fan speed' });
      pointer('pointerdown', 400);
      pointer('pointermove', 450);
      pointer('pointermove', 510);
      expect(puts(api)).toHaveLength(0);
      pointer('pointerup', 510);
      await waitFor(() => expect(puts(api)).toHaveLength(1));
      expect(puts(api)[0]!.body).toEqual({ runListPercent: 50 });
      // The refreshed profile does not move the divider.
      expect(handle()).toHaveAttribute('aria-valuenow', '50');
    });

    it('does not save a click on the divider that moved nothing', async () => {
      measuredContainer();
      const { api } = renderRun('/projects/3/runs/7?case=102');
      await screen.findByRole('heading', { name: 'Fan speed' });
      pointer('pointerdown', 400);
      pointer('pointerup', 400);
      expect(puts(api)).toHaveLength(0);
    });

    it('saves after key presses once the person stops, as one request', async () => {
      const { api } = renderRun('/projects/3/runs/7?case=102');
      await screen.findByRole('heading', { name: 'Fan speed' });
      handle().focus();
      fireEvent.keyDown(handle(), { key: 'ArrowRight' });
      fireEvent.keyDown(handle(), { key: 'ArrowRight' });
      fireEvent.keyDown(handle(), { key: 'ArrowRight' });
      expect(handle()).toHaveAttribute('aria-valuenow', '55');
      expect(puts(api)).toHaveLength(0);
      await waitFor(() => expect(puts(api)).toHaveLength(1), { timeout: 2000 });
      expect(puts(api)[0]!.body).toEqual({ runListPercent: 55 });
    });

    it('sends a share that is still waiting when the page is left', async () => {
      const { api, unmount } = renderRun('/projects/3/runs/7?case=102');
      await screen.findByRole('heading', { name: 'Fan speed' });
      handle().focus();
      fireEvent.keyDown(handle(), { key: 'End' });
      expect(puts(api)).toHaveLength(0);
      unmount();
      await waitFor(() => expect(puts(api)).toHaveLength(1));
      expect(puts(api)[0]!.body).toEqual({ runListPercent: 60 });
    });

    it('does not save when a key leaves the share where it was', async () => {
      const { api } = renderRun('/projects/3/runs/7?case=102', { auth: savedBy(60) });
      await screen.findByRole('heading', { name: 'Fan speed' });
      handle().focus();
      fireEvent.keyDown(handle(), { key: 'ArrowRight' });
      await new Promise((resolve) => setTimeout(resolve, 800));
      expect(puts(api)).toHaveLength(0);
    });
  });

  it('has no divider on a narrow screen, where the case opens in a drawer', async () => {
    wideScreen(false);
    renderRun('/projects/3/runs/7');
    await screen.findByRole('heading', { name: 'Korea model' });
    expect(screen.queryByRole('separator', { name: 'Resize the case list' })).toBeNull();
  });
});
