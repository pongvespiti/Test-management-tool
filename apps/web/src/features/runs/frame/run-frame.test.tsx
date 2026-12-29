import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { screen, waitFor, within } from '@testing-library/react';
import { urlParams } from '../../cases/test-utils';
import { nextUntested } from '../run-cases';
import { panelTab, renderRun, wideScreen } from '../run-test-setup';
import { counts, makeRun, makeRunCase } from '../test-fixtures';

const bar = () => document.querySelector<HTMLElement>('[data-run-bar]')!;
const open = (id: string) => screen.findByRole('heading', { name: id });

beforeEach(() => {
  wideScreen();
});
afterEach(() => {
  jest.restoreAllMocks();
});

describe('next untested case', () => {
  const position = new Map([1, 2, 3, 4, 5].map((id, i) => [id, i]));
  const untested = (ids: number[]) => (id: number) => ids.includes(id);

  it('takes the next one after the current case, then from the top', () => {
    expect(nextUntested([1, 2, 3, 4, 5], 2, untested([1, 4]), position)).toBe(4);
    expect(nextUntested([1, 2, 3, 4, 5], 4, untested([1, 4]), position)).toBe(1);
  });

  it('passes over the current case and places a hidden case by the whole run', () => {
    expect(nextUntested([1, 2], 2, untested([2]), position)).toBeUndefined();
    expect(nextUntested([1, 5], 3, untested([1, 5]), position)).toBe(5);
  });
});

describe('the bar of the run page', () => {
  it('sits in the foot of the frame, outside the case panel', async () => {
    renderRun('/projects/3/runs/7?case=102');
    await open('Fan speed');
    expect(within(bar()).getByRole('button', { name: /^Save & next/ })).toBeInTheDocument();
    expect(document.querySelector('[data-run-panel]')).not.toContainElement(bar());
    expect(document.querySelector('[data-run-frame]')).toContainElement(bar());
  });

  it('is at the foot of the drawer on a small screen', async () => {
    wideScreen(false);
    renderRun('/projects/3/runs/7?case=102');
    await open('Fan speed');
    expect(screen.getByRole('dialog')).toContainElement(bar());
    expect(within(bar()).getByRole('button', { name: /^Save & next/ })).toBeInTheDocument();
  });

  it('says why a result cannot be recorded to a person who only reads', async () => {
    renderRun('/projects/3/runs/7?case=102', { role: 'developer' });
    await open('Fan speed');
    expect(bar()).toHaveTextContent('Your role does not record results.');
    expect(within(bar()).queryByRole('group', { name: 'Result' })).not.toBeInTheDocument();
  });
});

describe('next untested from the page', () => {
  it('U opens the next case still to test', async () => {
    const { user } = renderRun('/projects/3/runs/7?case=102');
    await open('Fan speed');
    await user.keyboard('u');
    expect(urlParams().case).toBe('104');
  });

  it('says so when the filter has no untested case left, and clears the filter', async () => {
    const { user, sync } = renderRun('/projects/3/runs/7?case=103&status=ng');
    await open('Wi-Fi pairing');
    await user.click(screen.getByRole('button', { name: /Next untested/ }));
    expect(bar()).toHaveTextContent('No untested case in this filter · 2 more in the run');
    await user.click(within(bar()).getByRole('button', { name: 'Clear filters' }));
    expect(urlParams().status).toBeUndefined();
    sync();
    expect(bar()).not.toHaveTextContent('No untested case in this filter');
  });

  it('records nothing and moves nowhere while the focus is in the run panel', async () => {
    const { user } = renderRun('/projects/3/runs/7?case=102');
    await open('Fan speed');
    await user.click(panelTab(/^Time/));
    await user.keyboard('nju{Enter}');
    expect(urlParams().case).toBe('102');
    expect(screen.queryByRole('button', { name: 'NG', pressed: true })).not.toBeInTheDocument();
  });
});

describe('a run with every case tested', () => {
  const finished = () => makeRun({ counts: counts({ ok: 3, ng: 1 }) });
  const cases = [makeRunCase({ id: 101, status: 'ok' }), makeRunCase({ id: 102, status: 'ok' })];
  const handlers = { 'GET /projects/3/runs/7/cases': cases };

  it('offers the judgement to a person who writes plans, with a way back to the result', async () => {
    const { user, api } = renderRun('/projects/3/runs/7?case=101', {
      role: 'lead',
      runDto: finished(),
      handlers: { ...handlers, 'PATCH /projects/3/runs/7': finished() },
    });
    await screen.findByText('Judge this run');
    expect(within(bar()).queryByRole('group', { name: 'Result' })).not.toBeInTheDocument();
    await user.keyboard('n');
    await user.click(
      within(screen.getByRole('group', { name: 'Run judgement' })).getByRole('button', {
        name: 'PASS',
      }),
    );
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText('Judgement note'), 'All fine');
    await user.click(within(dialog).getByRole('button', { name: 'Save judgement' }));
    await waitFor(() =>
      expect(api.find('PATCH', '/projects/3/runs/7')[0]?.body).toEqual({
        judgement: 'pass',
        judgementNote: 'All fine',
      }),
    );
  });

  it('shows the result buttons again after "Change the result of this case"', async () => {
    const { user } = renderRun('/projects/3/runs/7?case=101', {
      role: 'lead',
      runDto: finished(),
      handlers,
    });
    // The case is on screen: its bar has taken the place of the page's.
    await screen.findByLabelText('Actual result');
    await user.click(await screen.findByRole('button', { name: 'Change the result of this case' }));
    expect(within(bar()).getByRole('group', { name: 'Result' })).toBeInTheDocument();
    expect(screen.queryByText('Judge this run')).not.toBeInTheDocument();
  });

  it('keeps the result keys off when U or J find no other case', async () => {
    const { user, api } = renderRun('/projects/3/runs/7?case=102', {
      role: 'lead',
      runDto: finished(),
      handlers,
    });
    await screen.findByLabelText('Actual result');
    // 102 is the last case of the list, and no case is left to test.
    await user.keyboard('uj');
    await user.keyboard('n{Enter}');
    expect(screen.getByText('Judge this run')).toBeInTheDocument();
    expect(api.calls.filter((c) => c.method === 'PUT')).toHaveLength(0);
  });

  it('brings the result buttons back when the person types in a field of the case', async () => {
    const { user } = renderRun('/projects/3/runs/7?case=101', {
      role: 'lead',
      runDto: finished(),
      handlers,
    });
    await user.type(await screen.findByLabelText('Actual result'), 'Seen again');
    expect(within(bar()).getByRole('group', { name: 'Result' })).toBeInTheDocument();
    expect(screen.queryByText('Judge this run')).not.toBeInTheDocument();
  });
});
