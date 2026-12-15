import { describe, expect, it, jest } from '@jest/globals';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { AwayDialog, awayMinutes, RunTimerButton } from './run-timer-ui';
import { RunTimer } from './run-timer';
import { settleDraft, type ResultDraft } from './drafts';

/** A timer whose clock the test moves (milliseconds). */
function clocked(start = 1_000_000) {
  let now = start;
  const timer = new RunTimer(() => now);
  return {
    timer,
    advance: (ms: number) => {
      now += ms;
    },
    now: () => now,
  };
}

const MIN = 60_000;

describe('RunTimer', () => {
  it('pauses and resumes by hand, remembering when the timers stopped', () => {
    const { timer, advance, now } = clocked();
    timer.pause();
    expect(timer.getState()).toMatchObject({ paused: true, pausedAt: now(), away: null });
    advance(5000);
    timer.resume();
    expect(timer.getState()).toMatchObject({ paused: false, pausedAt: null });
  });

  it('tells its listeners about every change', () => {
    const { timer } = clocked();
    const listener = jest.fn();
    const off = timer.subscribe(listener);
    timer.pause();
    timer.resume();
    expect(listener).toHaveBeenCalledTimes(2);
    off();
    timer.pause();
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it('stops at the last activity after the idle time and asks when the person is back', () => {
    const { timer, advance, now } = clocked();
    timer.setIdleMinutes(10);
    timer.setRunning(true);
    const lastActivity = now();
    advance(9 * MIN);
    timer.check();
    expect(timer.getState().paused).toBe(false);
    advance(2 * MIN);
    timer.check();
    expect(timer.getState()).toMatchObject({
      paused: true,
      pausedAt: lastActivity,
      away: { since: lastActivity, until: null },
    });
    // Still away: nothing to answer yet.
    expect(timer.awaySeconds()).toBe(0);
    advance(4 * MIN);
    timer.touch();
    expect(timer.getState().away).toEqual({ since: lastActivity, until: now() });
    expect(timer.awaySeconds()).toBe(15 * 60);
  });

  it('notices a long absence at the next activity even when no check ran (sleeping computer)', () => {
    const { timer, advance, now } = clocked();
    timer.setIdleMinutes(5);
    timer.setRunning(true);
    const lastActivity = now();
    advance(60 * MIN);
    timer.touch();
    expect(timer.getState()).toMatchObject({
      paused: true,
      away: { since: lastActivity, until: now() },
    });
    expect(timer.awaySeconds()).toBe(3600);
  });

  it('counts activity as not idle, so steady work never pauses', () => {
    const { timer, advance } = clocked();
    timer.setIdleMinutes(10);
    timer.setRunning(true);
    for (let i = 0; i < 5; i += 1) {
      advance(8 * MIN);
      timer.touch();
    }
    expect(timer.getState().paused).toBe(false);
  });

  it('does not pause when idle minutes are 0, nothing is running, or it is paused already', () => {
    const off = clocked();
    off.timer.setIdleMinutes(0);
    off.timer.setRunning(true);
    off.advance(500 * MIN);
    off.timer.check();
    expect(off.timer.getState().paused).toBe(false);

    const idle = clocked();
    idle.timer.setIdleMinutes(1);
    idle.advance(30 * MIN);
    idle.timer.check();
    expect(idle.timer.getState().paused).toBe(false);

    const manual = clocked();
    manual.timer.setIdleMinutes(1);
    manual.timer.setRunning(true);
    manual.timer.pause();
    manual.advance(30 * MIN);
    manual.timer.check();
    expect(manual.timer.getState().away).toBeNull();
  });

  it('returns the away seconds when counted, none when not, and starts the timers again', () => {
    const counted = clocked();
    counted.timer.setIdleMinutes(1);
    counted.timer.setRunning(true);
    counted.advance(10 * MIN);
    counted.timer.touch();
    expect(counted.timer.answerAway(true)).toBe(600);
    expect(counted.timer.getState()).toMatchObject({ paused: false, pausedAt: null, away: null });

    const declined = clocked();
    declined.timer.setIdleMinutes(1);
    declined.timer.setRunning(true);
    declined.advance(10 * MIN);
    declined.timer.touch();
    expect(declined.timer.answerAway(false)).toBe(0);
    expect(declined.timer.getState().paused).toBe(false);
  });

  it('restarts the idle clock when a case timer starts or the run is resumed', () => {
    const { timer, advance } = clocked();
    timer.setIdleMinutes(10);
    advance(30 * MIN);
    timer.setRunning(true);
    timer.check();
    expect(timer.getState().paused).toBe(false);
    timer.pause();
    advance(30 * MIN);
    timer.resume();
    timer.check();
    expect(timer.getState().paused).toBe(false);
  });
});

describe('RunTimerButton', () => {
  it('switches between pausing and resuming the run', async () => {
    const { timer } = clocked();
    render(<RunTimerButton timer={timer} />);
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Pause all timers' }));
    expect(timer.getState().paused).toBe(true);
    await user.click(screen.getByRole('button', { name: 'Resume timers' }));
    expect(timer.getState().paused).toBe(false);
  });
});

describe('AwayDialog', () => {
  /** A timer that idled for 12 minutes and whose person is back. */
  function away() {
    const c = clocked();
    c.timer.setIdleMinutes(5);
    c.timer.setRunning(true);
    c.advance(12 * MIN);
    c.timer.touch();
    return c.timer;
  }

  it('stays closed until the person is back', () => {
    const { timer, advance } = clocked();
    timer.setIdleMinutes(1);
    timer.setRunning(true);
    advance(5 * MIN);
    timer.check();
    render(<AwayDialog timer={timer} onCount={() => undefined} />);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('offers the away time and counts it as waiting time when chosen', async () => {
    const timer = away();
    const onCount = jest.fn();
    render(<AwayDialog timer={timer} onCount={onCount} />);
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent('nothing happened for 12 minutes');
    await userEvent.setup().click(screen.getByRole('button', { name: 'Count as waiting time' }));
    expect(onCount).toHaveBeenCalledWith(720);
    expect(timer.getState()).toMatchObject({ paused: false, away: null });
  });

  it('counts nothing for "Don\'t count" or when the window is closed', async () => {
    const timer = away();
    const onCount = jest.fn();
    render(<AwayDialog timer={timer} onCount={onCount} />);
    await screen.findByRole('dialog');
    await userEvent.setup().click(screen.getByRole('button', { name: "Don't count" }));
    expect(onCount).not.toHaveBeenCalled();
    expect(timer.getState().paused).toBe(false);

    const again = away();
    render(<AwayDialog timer={again} onCount={onCount} />);
    await screen.findAllByRole('dialog');
    await userEvent.setup().keyboard('{Escape}');
    await act(async () => undefined);
    expect(onCount).not.toHaveBeenCalled();
    expect(again.getState().away).toBeNull();
  });

  it('rounds the away time to whole minutes, at least one', () => {
    expect(awayMinutes(20)).toBe(1);
    expect(awayMinutes(90)).toBe(2);
    expect(awayMinutes(720)).toBe(12);
  });
});

describe('settleDraft', () => {
  const base: ResultDraft = {
    status: 'untested',
    actualResult: '',
    remark: '',
    elapsedSec: 10,
    waitingSec: 0,
    timerStartedAt: null,
    stepResults: [],
  };

  it('stops the timer and keeps the time spent on a case', () => {
    const running = { ...base, timerStartedAt: 1_000 };
    expect(settleDraft(running, base, 61_000)).toEqual({ ...base, elapsedSec: 70 });
  });

  it('forgets a few seconds of just looking at a case', () => {
    const running = { ...base, timerStartedAt: 1_000 };
    expect(settleDraft(running, base, 2_000)).toEqual(base);
  });
});
