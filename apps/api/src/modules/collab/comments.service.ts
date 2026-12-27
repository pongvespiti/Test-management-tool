import { Injectable } from '@nestjs/common';
import type { Comment, CommentEntityType } from '@tmt/database';
import {
  can,
  requiredRoleText,
  roleAtLeast,
  runsInScope,
  PLAN_REVIEW_TOPIC,
  type CommentDTO,
  type CreateCommentInput,
} from '@tmt/shared';
import { forbidden, notFound, unprocessable } from '../../common/errors/app.exception.js';
import type { AuthUser, ProjectContext } from '../../common/types/auth.js';
import { loadUserRefs } from '../../common/users/user-refs.js';
import { PrismaService, type Db } from '../../prisma/prisma.service.js';
import { ActivityService } from '../activity/activity.service.js';
import { reportLink, reportName } from '../execution/review-changes.js';
import { notifyUsers } from '../notifications/notify.js';
import { StorageService } from '../storage/storage.service.js';
import { purgeAttachments } from './attachments.queries.js';
import { toCommentDTO } from './comments.mapper.js';
import { resolveEntity, type EntityInfo } from './entities.queries.js';

/** Longest part of a comment quoted in its activity entry. */
const SUMMARY_QUOTE = 120;

const quoteOf = (body: string) => body.replace(/\s+/g, ' ').slice(0, SUMMARY_QUOTE);

async function dtoOf(db: Db, c: Comment): Promise<CommentDTO> {
  return toCommentDTO(c, await loadUserRefs(db, [c.authorId, c.resolvedById]));
}

/**
 * Comments on defects, run cases, test cases, plans (also allowed on completed plans) and test
 * reports. Test report comments form threads (one level of replies) that are marked fixed.
 */
@Injectable()
export class CommentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activity: ActivityService,
    private readonly storage: StorageService,
  ) {}

  /** Comments of one entity, oldest first. */
  async list(
    projectId: number,
    entityType: CommentEntityType,
    entityId: number,
  ): Promise<CommentDTO[]> {
    const db = this.prisma.db;
    const rows = await db.comment.findMany({
      where: { projectId, entityType, entityId },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });
    const users = await loadUserRefs(
      db,
      rows.flatMap((r) => [r.authorId, r.resolvedById]),
    );
    return rows.map((r) => toCommentDTO(r, users));
  }

  async create(ctx: ProjectContext, me: AuthUser, body: CreateCommentInput): Promise<CommentDTO> {
    const db = this.prisma.db;
    const target = await resolveEntity(db, ctx.id, body.entityType, body.entityId);
    assertMay(ctx, target);
    if (body.parentId !== undefined) {
      const parent = await db.comment.findFirst({
        where: { id: body.parentId, projectId: ctx.id },
      });
      if (
        body.entityType !== 'topic_report' ||
        !parent ||
        parent.parentId !== null ||
        parent.entityType !== body.entityType ||
        parent.entityId !== body.entityId
      ) {
        throw unprocessable('BAD_PARENT', 'Replies go to a top-level comment of the same report');
      }
    }
    const created = await db.$transaction(async (tx) => {
      const c = await tx.comment.create({
        data: {
          projectId: ctx.id,
          entityType: body.entityType,
          entityId: body.entityId,
          body: body.body,
          authorId: me.id,
          parentId: body.parentId ?? null,
          // Cell anchors: top-level test report comments only.
          anchor:
            body.entityType === 'topic_report' && body.parentId === undefined
              ? (body.anchor ?? null)
              : null,
        },
      });
      await this.activity.log(tx, {
        projectId: ctx.id,
        userId: me.id,
        entityType: body.entityType,
        entityId: body.entityId,
        action: 'commented',
        summary: `Commented on ${target.label}: ${quoteOf(body.body)}`,
      });
      if (target.review) await this.notifyReportComment(tx, ctx, me, target, c);
      return c;
    });
    return dtoOf(db, created);
  }

  /** Marks a test report thread fixed (`resolved = true`) or opens it again. */
  async setResolved(
    ctx: ProjectContext,
    me: AuthUser,
    commentId: number,
    resolved: boolean,
  ): Promise<CommentDTO> {
    const db = this.prisma.db;
    const c = await db.comment.findFirst({ where: { id: commentId, projectId: ctx.id } });
    if (!c) throw notFound('Comment', 'COMMENT_NOT_FOUND');
    if (c.entityType !== 'topic_report' || c.parentId !== null) {
      throw unprocessable('NOT_RESOLVABLE', 'Only test report comment threads can be marked fixed');
    }
    const target = await resolveEntity(db, ctx.id, c.entityType, c.entityId);
    assertMay(ctx, target);
    const updated = await db.$transaction(async (tx) => {
      const u = await tx.comment.update({
        where: { id: c.id },
        data: resolved
          ? { resolvedAt: new Date(), resolvedById: me.id }
          : { resolvedAt: null, resolvedById: null },
      });
      await this.activity.log(tx, {
        projectId: ctx.id,
        userId: me.id,
        entityType: c.entityType,
        entityId: c.entityId,
        action: resolved ? 'comment_resolved' : 'comment_reopened',
        summary: `${resolved ? 'Marked fixed' : 'Reopened'} a comment on ${target.label}: ${quoteOf(c.body)}`,
      });
      return u;
    });
    return dtoOf(db, updated);
  }

  /** Deletes a comment (with its replies) and its files — the author or a lead only. */
  async remove(ctx: ProjectContext, me: AuthUser, commentId: number): Promise<void> {
    const db = this.prisma.db;
    const c = await db.comment.findFirst({ where: { id: commentId, projectId: ctx.id } });
    if (!c) throw notFound('Comment', 'COMMENT_NOT_FOUND');
    if (c.authorId !== me.id && !roleAtLeast(ctx.role, 'lead')) {
      throw forbidden('Only the author or a project lead can delete this comment');
    }
    const keys = await db.$transaction(async (tx) => {
      const replies = await tx.comment.findMany({
        where: { parentId: c.id },
        select: { id: true },
      });
      const removed = await purgeAttachments(tx, 'comment', [c.id, ...replies.map((r) => r.id)]);
      await tx.comment.delete({ where: { id: c.id } });
      await this.activity.log(tx, {
        projectId: ctx.id,
        userId: me.id,
        entityType: c.entityType,
        entityId: c.entityId,
        action: 'comment_deleted',
        summary: 'Deleted a comment',
      });
      return removed;
    });
    await this.storage.removeMany(keys);
  }

  /**
   * A new test report comment tells the testers of the report's runs and everybody who already
   * wrote on that report (the author is skipped).
   */
  private async notifyReportComment(
    tx: Db,
    ctx: ProjectContext,
    me: AuthUser,
    target: EntityInfo,
    c: Comment,
  ): Promise<void> {
    const review = target.review!;
    const runs = await tx.testRun.findMany({
      where: { planId: review.planId },
      select: {
        testerId: true,
        suite: { select: { id: true, name: true, topic: true, sortOrder: true } },
      },
    });
    const scoped = review.topic === PLAN_REVIEW_TOPIC ? runs : runsInScope(runs, review.topic);
    const earlier = await tx.comment.findMany({
      where: { entityType: 'topic_report', entityId: review.id, id: { not: c.id } },
      select: { authorId: true },
    });
    const people = new Set([...scoped.map((r) => r.testerId), ...earlier.map((e) => e.authorId)]);
    await notifyUsers(
      tx,
      [...people].map((userId) => ({
        userId,
        projectId: ctx.id,
        kind: 'report_comment' as const,
        message: {
          title: {
            key: 'report_commented',
            vars: {
              actor: me.displayName,
              report: reportName(review.topic, target.plan?.docNo ?? ''),
            },
          },
          body: { key: 'text', vars: { text: quoteOf(c.body) } },
        },
        link: reportLink(ctx.id, review.planId, review.topic),
        dedupeKey: `report_comment:${c.id}`,
      })),
      me.id,
    );
  }
}

/** Test reports are open to managers too; other comments need the tester role. */
function assertMay(ctx: ProjectContext, target: EntityInfo): void {
  if (!can(ctx.role, target.permission)) {
    throw forbidden(
      `This action needs the ${requiredRoleText(target.permission)} role in project ${ctx.key}`,
    );
  }
}
