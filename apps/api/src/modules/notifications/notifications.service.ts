import { Injectable } from '@nestjs/common';
import type { Prisma } from '@tmt/database';
import type {
  ListNotificationsQuery,
  NotificationDTO,
  NotificationListDTO,
  NotificationMessage,
} from '@tmt/shared';
import { notFound } from '../../common/errors/app.exception.js';
import type { AuthUser, ProjectContext } from '../../common/types/auth.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { RemindersService } from './reminders.service.js';

/** Notifications visible in a project (its own and lab-wide), or lab-wide only outside projects. */
function scopeOf(ctx: ProjectContext | null): Prisma.NotificationWhereInput {
  return ctx ? { OR: [{ projectId: ctx.id }, { projectId: null }] } : { projectId: null };
}

@Injectable()
export class NotificationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly reminders: RemindersService,
  ) {}

  async list(
    ctx: ProjectContext,
    me: AuthUser,
    q: ListNotificationsQuery,
  ): Promise<NotificationListDTO> {
    await this.refreshDue(ctx, me);
    return this.listWhere({ userId: me.id, OR: [{ projectId: ctx.id }, { projectId: null }] }, q);
  }

  /** Lab-wide notifications only (test stand requests): the bell outside projects. */
  listLab(me: AuthUser, q: ListNotificationsQuery): Promise<NotificationListDTO> {
    return this.listWhere({ userId: me.id, projectId: null }, q);
  }

  private async listWhere(
    where: Prisma.NotificationWhereInput,
    q: ListNotificationsQuery,
  ): Promise<NotificationListDTO> {
    const db = this.prisma.db;
    const [rows, unread] = await Promise.all([
      db.notification.findMany({
        where: { ...where, ...(q.unread && { readAt: null }) },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: q.limit,
      }),
      db.notification.count({ where: { ...where, readAt: null } }),
    ]);
    const items: NotificationDTO[] = rows.map((n) => ({
      id: n.id,
      kind: n.kind,
      title: n.title,
      body: n.body,
      link: n.link,
      message: (n.message as unknown as NotificationMessage | null) ?? null,
      read: n.readAt !== null,
      createdAt: n.createdAt.toISOString(),
    }));
    return { items, unread };
  }

  /** In a project: its notifications and the lab-wide ones; outside (`ctx` null): lab-wide only. */
  async markRead(ctx: ProjectContext | null, me: AuthUser, id: number): Promise<void> {
    const where = { id, userId: me.id, ...scopeOf(ctx) };
    const { count } = await this.prisma.db.notification.updateMany({
      where: { ...where, readAt: null },
      data: { readAt: new Date() },
    });
    if (count === 0) {
      const exists = await this.prisma.db.notification.count({ where });
      if (exists === 0) throw notFound('Notification', 'NOTIFICATION_NOT_FOUND');
    }
  }

  async markAllRead(ctx: ProjectContext | null, me: AuthUser): Promise<void> {
    await this.prisma.db.notification.updateMany({
      where: { userId: me.id, readAt: null, ...scopeOf(ctx) },
      data: { readAt: new Date() },
    });
  }

  /** Due dates have no event: a user looking at the bell gets theirs up to date first. */
  private refreshDue(ctx: ProjectContext, me: AuthUser): Promise<void> {
    return this.reminders.sweepRuns(new Date(), { userId: me.id, projectId: ctx.id });
  }
}
