import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { fireEvent, screen, within } from '@testing-library/react';
import { urlParams } from '../../cases/test-utils';
import { panelTab, renderRun, wideScreen } from '../run-test-setup';

const focusView = () => document.querySelector('[data-run-focus]');
const open = () => screen.findByRole('heading', { name: 'Fan speed' });
const actual = () => screen.getByLabelText('Actual result');

beforeEach(() => wideScreen());
afterEach(() => {
  jest.restoreAllMocks();
});

describe('the focus view', () => {
  it('F and the button change the layout without mounting the case again or saving', async () => {
    const { user, api, sync } = renderRun();
    await open();
    await user.keyboard('n');
    await user.type(actual(), 'Fan is silent');
    const field = actual();
    fireEvent.keyDown(document.body, { key: 'f', code: 'KeyF' });
    sync();
    expect(urlParams().focus).toBe('1');
    expect(focusView()).not.toBeNull();
    expect(actual()).toBe(field);
    expect(field).toHaveValue('Fan is silent');
    expect(screen.getByRole('button', { name: 'NG', pressed: true })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Leave full screen/ }));
    sync();
    expect(focusView()).toBeNull();
    expect(actual()).toBe(field);
    await user.click(screen.getByRole('button', { name: /Full screen/ }));
    sync();
    expect(actual()).toBe(field);
    expect(api.calls.filter((c) => c.method === 'PUT')).toHaveLength(0);
  });

  it('is the view of an address with focus=1', async () => {
    renderRun('/projects/3/runs/7?case=102&focus=1');
    await open();
    expect(focusView()).not.toBeNull();
    expect(screen.getByRole('button', { name: /Leave full screen/ })).toBeInTheDocument();
  });

  it('is not offered under 1200 px, where F does nothing', async () => {
    wideScreen(false);
    const { sync } = renderRun();
    await open();
    fireEvent.keyDown(document.body, { key: 'f', code: 'KeyF' });
    sync();
    expect(urlParams().focus).toBeUndefined();
    expect(focusView()).toBeNull();
    expect(screen.queryByRole('button', { name: /Full screen/ })).not.toBeInTheDocument();
  });

  it('Esc leaves a field, then the panel, then the view, and keeps the text', async () => {
    const { user, sync } = renderRun('/projects/3/runs/7?case=102&focus=1');
    await open();
    await user.click(panelTab(/^Time/));
    await user.type(actual(), 'Half way');
    await user.keyboard('{Escape}');
    expect(document.activeElement).not.toBe(actual());
    expect(panelTab(/^Time/)).toHaveAttribute('aria-selected', 'true');
    await user.keyboard('{Escape}');
    expect(panelTab(/^Cases/)).toHaveAttribute('aria-selected', 'true');
    expect(urlParams().focus).toBe('1');
    await user.keyboard('{Escape}');
    sync();
    expect(urlParams().focus).toBeUndefined();
    expect(actual()).toHaveValue('Half way');
  });

  it('Esc in the case search keeps what is typed there', async () => {
    const { user } = renderRun('/projects/3/runs/7?case=102&focus=1');
    await open();
    const search = screen.getByLabelText('Filter cases by id, code or title');
    await user.type(search, 'fan{Escape}');
    expect(search).toHaveValue('fan');
    expect(urlParams().focus).toBe('1');
  });

  it('folds the list away, and E opens every environment value', async () => {
    const { user, sync } = renderRun('/projects/3/runs/7?case=102&focus=1');
    await open();
    const panel = () => screen.getByRole('tablist', { name: 'Run panel' }).parentElement!;
    await user.click(screen.getByRole('button', { name: 'Hide case list' }));
    expect(panel()).toHaveAttribute('inert');
    fireEvent.keyDown(document.body, { key: 'e', code: 'KeyE' });
    sync();
    expect(panel()).not.toHaveAttribute('inert');
    expect(panelTab(/^Unit/)).toHaveAttribute('aria-selected', 'true');
    await user.keyboard('{Escape}');
    expect(panel()).toHaveAttribute('inert');
    await user.click(screen.getByRole('button', { name: 'Show case list' }));
    expect(panel()).not.toHaveAttribute('inert');
  });

  it('shows a folded list when the Cases tab is chosen', async () => {
    const { user } = renderRun('/projects/3/runs/7?case=102&focus=1');
    await open();
    const panel = () => screen.getByRole('tablist', { name: 'Run panel' }).parentElement!;
    await user.click(screen.getByRole('button', { name: 'Hide case list' }));
    fireEvent.keyDown(document.body, { key: 'e', code: 'KeyE' });
    await user.click(panelTab(/^Cases/));
    expect(panel()).not.toHaveAttribute('inert');
    expect(screen.getByRole('button', { name: 'Hide case list' })).toBeInTheDocument();
  });

  it('keeps one previous and next, in the head', async () => {
    renderRun('/projects/3/runs/7?case=102&focus=1');
    await open();
    const head = document.querySelector<HTMLElement>('[data-focus-head]')!;
    expect(within(head).getByRole('button', { name: /Next case/ })).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /Next case/ })).toHaveLength(1);
  });
});
