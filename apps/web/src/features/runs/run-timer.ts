'use client';

import { createContext, useContext, useSyncExternalStore } from 'react';

/** Time away that is still being decided (the person has not answered "count it?" yet). */
export interface AwayState {
  /** `Date.now()` of the last activity: the timer was stopped at this moment. */
  since: number;
  /** `Date.now()` when the person came back; null while still away. */
  until: number | null;
}

export interface RunTimerState {
  /** All timers of the run are stopped (by the person or by idling). */
  paused: boolean;
  /** `Date.now()` the timers stopped at (the last activity when it was idling). */
  pausedAt: number | null;
  /** A case timer is running now. */
  running: boolean;
  away: AwayState | null;
}

const IDLE_STATE: RunTimerState = { paused: false, pausedAt: null, running: false, away: null };

/**
 * Run-wide timer state: Pause / Resume of every case timer, auto-pause after `idleMinutes`
 * without activity, and the away time to ask about when the person is back. The case timers
 * themselves live in the result drafts; this only says when they must stop and start again.
 */
export class RunTimer {
  private state: RunTimerState = IDLE_STATE;
  private idleMs = 0;
  private lastActivity: number;
  private readonly listeners = new Set<() => void>();

  constructor(private readonly clock: () => number = Date.now) {
    this.lastActivity = clock();
  }

  /** 0 turns auto-pause off. */
  setIdleMinutes(minutes: number): void {
    this.idleMs = Math.max(0, minutes) * 60_000;
  }

  getState = (): RunTimerState => this.state;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  /** The person did something on the page. */
  touch(): void {
    const now = this.clock();
    this.check(now);
    const { away } = this.state;
    if (away && away.until === null) this.set({ away: { ...away, until: now } });
    if (!this.state.paused) this.lastActivity = now;
  }

  /** Stops the timers when nothing happened for the idle time (called now and then). */
  check(now = this.clock()): void {
    const { paused, running } = this.state;
    if (paused || !running || this.idleMs === 0 || now - this.lastActivity < this.idleMs) return;
    this.set({
      paused: true,
      pausedAt: this.lastActivity,
      away: { since: this.lastActivity, until: null },
    });
  }

  /** Whether a case timer is running (reported by the open result form). */
  setRunning(running: boolean): void {
    if (running === this.state.running) return;
    if (running) this.lastActivity = this.clock();
    this.set({ running });
  }

  pause(): void {
    if (this.state.paused) return;
    this.set({ paused: true, pausedAt: this.clock(), away: null });
  }

  resume(): void {
    if (!this.state.paused) return;
    this.lastActivity = this.clock();
    this.set({ paused: false, pausedAt: null, away: null });
  }

  /** Whole seconds of the away time waiting for an answer (0 when none). */
  awaySeconds(): number {
    const { away } = this.state;
    if (!away || away.until === null) return 0;
    return Math.max(0, Math.floor((away.until - away.since) / 1000));
  }

  /** Closes the question and starts the timers again; returns the seconds to count (0 = none). */
  answerAway(count: boolean): number {
    const sec = count ? this.awaySeconds() : 0;
    this.resume();
    this.set({ away: null });
    return sec;
  }

  private set(patch: Partial<RunTimerState>): void {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach((l) => l());
  }
}

export const RunTimerContext = createContext<RunTimer | null>(null);

/** The run's timer (null outside a run page). */
export function useRunTimer(): RunTimer | null {
  return useContext(RunTimerContext);
}

const NEVER = () => () => undefined;
const IDLE = () => IDLE_STATE;

export function useRunTimerState(timer: RunTimer | null): RunTimerState {
  return useSyncExternalStore(timer?.subscribe ?? NEVER, timer?.getState ?? IDLE, IDLE);
}
