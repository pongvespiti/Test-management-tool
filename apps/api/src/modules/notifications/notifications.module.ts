import { Module } from '@nestjs/common';
import { LabNotificationsController, NotificationsController } from './notifications.controller.js';
import { NotificationsService } from './notifications.service.js';
import { ReminderScheduler } from './reminders.scheduler.js';
import { RemindersService } from './reminders.service.js';

/** In-app notifications: assignments, due dates and other calendar reminders, retests, changed requirements, test stand requests. */
@Module({
  controllers: [NotificationsController, LabNotificationsController],
  providers: [NotificationsService, RemindersService, ReminderScheduler],
  exports: [RemindersService],
})
export class NotificationsModule {}
