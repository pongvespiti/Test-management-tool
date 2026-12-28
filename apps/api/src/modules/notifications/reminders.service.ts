import { Injectable } from '@nestjs/common';
import { can, isRunOverdue } from '@tmt/shared';
import { AppConfig } from '../../config/app-config.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { addDays, localDate } from '../reports/report-dates.js';
import { notifyUsers, type NotificationInput } from './notify.js';
import { daysBefore, dateKey, dueState, wholeDaysSince } from './reminder-rules.js';

/** Days ahead (today included) in which a due date, a release end or a booking start is "soon". */
export const DUE_SOON_DAYS = 2;

/** Limits a sweep to one person and/or project (the bell of a user looking at a project). */
export interface ReminderScope {
  userId?: number;
  projectId?: number;
}

const BATCH_LIMIT = 500;

/**
 * Finds what is due by the calendar and notifies the people concerned. Dates have no event, so a
 * sweep runs on a timer (`ReminderScheduler`) and for a user who looks at the bell. Every
 * notification carries a dedupe key, so running a sweep twice never notifies twice.
 */
@Injectable()
export class RemindersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: AppConfig,
  ) {}

  /** Everything time-based, for everybody. */
  async sweepAll(now = new Date()): Promise<void> {
    const found = await Promise.all([
      this.runs(now),
      this.releases(now),
      this.bookings(now),
      this.devices(now),
    ]);
    await notifyUsers(this.prisma.db, found.flat());
  }

  /** Runs due soon or overdue, for one person in one project (what the bell shows). */
  async sweepRuns(now: Date, scope: ReminderScope): Promise<void> {
    await notifyUsers(this.prisma.db, await this.runs(now, scope));
  }

  private today(now: Date): string {
    return localDate(now, this.config.reportTimezone);
  }

  /** Runs with untested cases, due soon or overdue: told to their tester. */
  private async runs(now: Date, scope: ReminderScope = {}): Promise<NotificationInput[]> {
    const today = this.today(now);
    const runs = await this.prisma.db.testRun.findMany({
      where: {
        testerId: scope.userId ?? { not: null },
        dueDate: { not: null, lte: new Date(`${addDays(today, DUE_SOON_DAYS)}T00:00:00.000Z`) },
        plan: {
          ...(scope.projectId !== undefined && { projectId: scope.projectId }),
          status: { not: 'completed' },
        },
        runCases: { some: { status: 'untested' } },
      },
      select: {
        id: true,
        code: true,
        dueDate: true,
        testerId: true,
        suite: { select: { name: true } },
        plan: { select: { docNo: true, projectId: true, status: true } },
        _count: { select: { runCases: { where: { status: 'untested' } } } },
      },
      take: BATCH_LIMIT,
    });
    return runs.map((r) => {
      const due = dateKey(r.dueDate!);
      const counts = { untested: r._count.runCases };
      const overdue = isRunOverdue({ dueDate: due, planStatus: r.plan.status, counts }, today);
      return {
        userId: r.testerId,
        projectId: r.plan.projectId,
        kind: overdue ? ('overdue' as const) : ('due_soon' as const),
        message: {
          title: {
            key: overdue ? ('run_overdue' as const) : ('run_due_soon' as const),
            vars: { code: r.code, suite: r.suite.name },
          },
          body: { key: 'run_due_body' as const, vars: { docNo: r.plan.docNo, due } },
        },
        link: `/projects/${r.plan.projectId}/runs/${r.id}`,
        dedupeKey: `${overdue ? 'overdue' : 'due'}:run:${r.id}:${due}`,
      };
    });
  }

  /** Releases ending soon (or past their end) that still have open plans: told to those who manage releases. */
  private async releases(now: Date): Promise<NotificationInput[]> {
    const today = this.today(now);
    const releases = await this.prisma.db.release.findMany({
      where: {
        status: { not: 'completed' },
        endDate: { not: null, lte: new Date(`${addDays(today, DUE_SOON_DAYS)}T00:00:00.000Z`) },
      },
      select: {
        id: true,
        name: true,
        endDate: true,
        projectId: true,
        _count: { select: { plans: { where: { status: { not: 'completed' } } } } },
      },
      take: BATCH_LIMIT,
    });
    const open = releases.filter((r) => r._count.plans > 0);
    if (open.length === 0) return [];
    const members = await this.prisma.db.projectMember.findMany({
      where: { projectId: { in: open.map((r) => r.projectId) } },
      select: { projectId: true, userId: true, role: true },
    });
    return open.flatMap((r) => {
      const due = dateKey(r.endDate!);
      const overdue = dueState(due, today, DUE_SOON_DAYS) === 'overdue';
      return members
        .filter((m) => m.projectId === r.projectId && can(m.role, 'manageReleases'))
        .map((m) => ({
          userId: m.userId,
          projectId: r.projectId,
          kind: overdue ? ('overdue' as const) : ('due_soon' as const),
          message: {
            title: {
              key: overdue ? ('release_overdue' as const) : ('release_due_soon' as const),
              vars: { name: r.name },
            },
            body: {
              key: 'release_due_body' as const,
              vars: { open: r._count.plans, due },
            },
          },
          link: `/projects/${r.projectId}/releases`,
          dedupeKey: `${overdue ? 'overdue' : 'due'}:release:${r.id}:${due}`,
        }));
    });
  }

  /** Stand bookings that start today or soon: told to the tester of the booking. */
  private async bookings(now: Date): Promise<NotificationInput[]> {
    const today = this.today(now);
    const bookings = await this.prisma.db.standBooking.findMany({
      where: {
        startDate: {
          gte: new Date(`${today}T00:00:00.000Z`),
          lte: new Date(`${addDays(today, DUE_SOON_DAYS)}T00:00:00.000Z`),
        },
      },
      select: {
        id: true,
        projectId: true,
        model: true,
        startDate: true,
        endDate: true,
        testerId: true,
        createdById: true,
        stand: { select: { code: true } },
      },
      take: BATCH_LIMIT,
    });
    return bookings.map((b) => {
      const start = dateKey(b.startDate);
      return {
        userId: b.testerId ?? b.createdById,
        projectId: b.projectId,
        kind: 'booking_soon' as const,
        message: {
          title: { key: 'booking_soon' as const, vars: { code: b.stand.code, date: start } },
          body: {
            key: 'booking_soon_body' as const,
            vars: { model: b.model, end: dateKey(b.endDate) },
          },
        },
        link: `/stands/code/${encodeURIComponent(b.stand.code)}`,
        dedupeKey: `booking:${b.id}:${start}`,
      };
    });
  }

  /** Devices taken and not returned for a long time: told to the holder, once per loan. */
  private async devices(now: Date): Promise<NotificationInput[]> {
    const devices = await this.prisma.db.device.findMany({
      where: {
        status: 'in_use',
        holderId: { not: null },
        heldSince: { not: null, lte: daysBefore(now, this.config.deviceHeldReminderDays) },
      },
      select: { id: true, name: true, projectId: true, holderId: true, heldSince: true },
      take: BATCH_LIMIT,
    });
    return devices.map((d) => ({
      userId: d.holderId,
      projectId: d.projectId,
      kind: 'device_held' as const,
      message: {
        title: {
          key: 'device_held' as const,
          vars: { name: d.name, days: wholeDaysSince(d.heldSince!, now) },
        },
        body: { key: 'device_held_body' as const },
      },
      link: `/projects/${d.projectId}/devices/${d.id}`,
      dedupeKey: `held:device:${d.id}:${d.heldSince!.toISOString()}`,
    }));
  }
}
