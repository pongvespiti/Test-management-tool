import {
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
} from '@nestjs/common';
import { AppConfig } from '../../config/app-config.js';
import { RemindersService } from './reminders.service.js';

const MS_PER_MINUTE = 60_000;

/** Runs `RemindersService.sweepAll` every `REMINDER_SWEEP_MINUTES` minutes (0 = never). */
@Injectable()
export class ReminderScheduler implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly log = new Logger(ReminderScheduler.name);
  private timer: NodeJS.Timeout | null = null;
  private running = false;

  constructor(
    private readonly config: AppConfig,
    private readonly reminders: RemindersService,
  ) {}

  onApplicationBootstrap(): void {
    const minutes = this.config.reminderSweepMinutes;
    if (minutes <= 0) return;
    this.timer = setInterval(() => void this.tick(), minutes * MS_PER_MINUTE);
    this.timer.unref();
    void this.tick();
  }

  onApplicationShutdown(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  /** One sweep; a sweep still running or failing never stops the timer. */
  async tick(): Promise<void> {
    if (this.running) return;
    this.running = true;
    try {
      await this.reminders.sweepAll();
    } catch (error) {
      this.log.warn(`Reminder sweep failed: ${error instanceof Error ? error.message : error}`);
    } finally {
      this.running = false;
    }
  }
}
