import { afterEach, describe, expect, it, jest } from '@jest/globals';
import type { AppConfig } from '../../config/app-config.js';
import { ReminderScheduler } from './reminders.scheduler.js';
import type { RemindersService } from './reminders.service.js';

const config = (minutes: number) => ({ reminderSweepMinutes: minutes }) as AppConfig;
const service = (sweepAll: () => Promise<void>) => ({ sweepAll }) as unknown as RemindersService;

describe('ReminderScheduler', () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  it('does not start when the interval is 0', () => {
    const sweepAll = jest.fn(async () => {});
    const scheduler = new ReminderScheduler(config(0), service(sweepAll));
    scheduler.onApplicationBootstrap();
    expect(sweepAll).not.toHaveBeenCalled();
    scheduler.onApplicationShutdown();
  });

  it('sweeps at start and then on every interval, until shutdown', async () => {
    jest.useFakeTimers();
    const sweepAll = jest.fn(async () => {});
    const scheduler = new ReminderScheduler(config(5), service(sweepAll));
    scheduler.onApplicationBootstrap();
    expect(sweepAll).toHaveBeenCalledTimes(1);
    await jest.advanceTimersByTimeAsync(5 * 60_000);
    expect(sweepAll).toHaveBeenCalledTimes(2);
    scheduler.onApplicationShutdown();
    await jest.advanceTimersByTimeAsync(10 * 60_000);
    expect(sweepAll).toHaveBeenCalledTimes(2);
  });

  it('survives a failing sweep and skips a tick while one is still running', async () => {
    let release: () => void = () => {};
    const sweepAll = jest
      .fn<() => Promise<void>>()
      .mockRejectedValueOnce(new Error('db down'))
      .mockImplementationOnce(() => new Promise<void>((resolve) => (release = resolve)));
    const scheduler = new ReminderScheduler(config(1), service(sweepAll));
    await scheduler.tick();
    expect(sweepAll).toHaveBeenCalledTimes(1);
    const slow = scheduler.tick();
    await scheduler.tick();
    expect(sweepAll).toHaveBeenCalledTimes(2);
    release();
    await slow;
  });
});
