import { Injectable } from '@nestjs/common';
import type { ReportReview, TestPlan } from '@tmt/database';
import {
  PLAN_REVIEW_TOPIC,
  runsInScope,
  scopesOfRuns,
  can,
  statusOfSlots,
  topicKeyOf,
  type ReportReviewDTO,
  type SignSlot,
} from '@tmt/shared';
import { conflict, forbidden, notFound, unprocessable } from '../../common/errors/app.exception.js';
import type { AuthUser, ProjectContext } from '../../common/types/auth.js';
import { iso, loadUserRefs, refOf } from '../../common/users/user-refs.js';
import { PrismaService, type Db } from '../../prisma/prisma.service.js';
import { ActivityService } from '../activity/activity.service.js';
import { notifyUsers } from '../notifications/notify.js';
import { getPlanInProject } from './execution.queries.js';
import { CLEARED, reportLink, reportName } from './review-changes.js';

const topicNotFound = () => notFound('Topic', 'TOPIC_NOT_FOUND');

export type SignAction = 'submit' | 'check' | 'approve';

interface PlanRun {
  testerId: number | null;
  suite: { id: number; name: string; topic: string | null; sortOrder: number };
}

async function planRuns(db: Db, planId: number): Promise<PlanRun[]> {
  return db.testRun.findMany({
    where: { planId },
    select: {
      testerId: true,
      suite: { select: { id: true, name: true, topic: true, sortOrder: true } },
    },
  });
}

/** The report names of a plan: its topics and sub-topics, then the test plan document. */
function reportTopics(runs: readonly PlanRun[]): string[] {
  return [...scopesOfRuns(runs).map((s) => s.value), PLAN_REVIEW_TOPIC];
}

/** Canonical name of a report of the plan, or 404 TOPIC_NOT_FOUND. */
function canonicalTopic(runs: readonly PlanRun[], topic: string): string {
  const key = topicKeyOf(topic);
  const found = reportTopics(runs).find((t) => topicKeyOf(t) === key);
  if (!found) throw topicNotFound();
  return found;
}

/** Open (not fixed) top-level comment threads per review id. */
async function openThreads(db: Db, reviewIds: readonly number[]): Promise<Map<number, number>> {
  if (reviewIds.length === 0) return new Map();
  const rows = await db.comment.groupBy({
    by: ['entityId'],
    where: {
      entityType: 'topic_report',
      entityId: { in: [...reviewIds] },
      parentId: null,
      resolvedAt: null,
    },
    _count: { _all: true },
  });
  return new Map(rows.map((r) => [r.entityId, r._count._all]));
}

/** Review DTOs of the given topics (rows that do not exist yet are drafts with `id: null`). */
export async function loadReviews(
  db: Db,
  planId: number,
  topics: readonly string[],
): Promise<ReportReviewDTO[]> {
  const rows = await db.reportReview.findMany({ where: { planId } });
  const byKey = new Map(rows.map((r) => [r.topicKey, r]));
  const users = await loadUserRefs(db, reviewUserIds(rows));
  const open = await openThreads(
    db,
    rows.map((r) => r.id),
  );
  return topics.map((topic) => {
    const r = byKey.get(topicKeyOf(topic));
    return r ? toDTO(r, topic, users, open.get(r.id) ?? 0) : emptyReview(topic);
  });
}

function emptyReview(topic: string): ReportReviewDTO {
  return {
    id: null,
    topic,
    status: 'draft',
    approvedBy: null,
    approvedAt: null,
    changedAfterApprovalAt: null,
    changedBy: null,
    changeNote: '',
    openComments: 0,
    made: null,
    checked: null,
    approved: null,
    complete: false,
  };
}

/** Users named on review rows (signers, approver for, who changed). */
export function reviewUserIds(rows: readonly ReportReview[]): (number | null)[] {
  return rows.flatMap((r) => [
    r.approvedById,
    r.changedById,
    r.madeById,
    r.checkedById,
    r.approvedForId,
  ]);
}

function toDTO(
  r: ReportReview,
  topic: string,
  users: Awaited<ReturnType<typeof loadUserRefs>>,
  openComments: number,
): ReportReviewDTO {
  const slot = (by: number | null, at: Date | null, forId: number | null = null) =>
    at ? { by: refOf(users, by), at: at.toISOString(), for: refOf(users, forId) } : null;
  const made = slot(r.madeById, r.madeAt);
  const checked = slot(r.checkedById, r.checkedAt);
  const approved = slot(r.approvedById, r.approvedAt, r.approvedForId);
  const signed = Boolean(made || checked || approved);
  return {
    id: r.id,
    topic,
    status: statusOfSlots({ made: !!made, checked: !!checked, approved: !!approved }),
    approvedBy: approved ? refOf(users, r.approvedById) : null,
    approvedAt: approved ? iso(r.approvedAt) : null,
    changedAfterApprovalAt: signed ? null : iso(r.changedAfterApprovalAt),
    changedBy: signed ? null : refOf(users, r.changedById),
    changeNote: signed ? '' : r.changeNote,
    openComments,
    made,
    checked,
    approved,
    complete: Boolean(made && checked && approved),
  };
}

/**
 * Review of the test reports of a plan (one per topic / sub-topic) and of the test plan document
 * (`@plan`): approve, undo, and the row comments hang on. Approval does not lock anything and is
 * allowed on completed plans (signing happens after completion).
 */
@Injectable()
export class ReviewsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activity: ActivityService,
  ) {}

  async list(ctx: ProjectContext, planId: number): Promise<ReportReviewDTO[]> {
    const db = this.prisma.db;
    const plan = await getPlanInProject(db, ctx.id, planId);
    return loadReviews(db, plan.id, reportTopics(await planRuns(db, plan.id)));
  }

  /** The review row of a report, created when missing (comments need its id). */
  async ensure(ctx: ProjectContext, planId: number, topic: string): Promise<ReportReviewDTO> {
    const db = this.prisma.db;
    const plan = await getPlanInProject(db, ctx.id, planId);
    const name = canonicalTopic(await planRuns(db, plan.id), topic);
    await this.upsert(db, ctx.id, plan, name);
    return (await loadReviews(db, plan.id, [name]))[0]!;
  }

  /** Signs a box of the report with the caller's signature (see `SignAction`). */
  async sign(
    ctx: ProjectContext,
    me: AuthUser,
    planId: number,
    topic: string,
    action: SignAction,
    forUserId?: number,
  ): Promise<ReportReviewDTO> {
    const db = this.prisma.db;
    const plan = await getPlanInProject(db, ctx.id, planId);
    const runs = await planRuns(db, plan.id);
    const name = canonicalTopic(runs, topic);
    // Approve: managers, or admins for a named manager of the project.
    let approvedFor: number | null = null;
    if (action === 'approve' && !can(ctx.role, 'approveReports')) {
      if (!me.isAdmin) throw forbidden(`Only a manager can approve in project ${ctx.key}`);
      if (forUserId === undefined)
        throw unprocessable('APPROVE_FOR_REQUIRED', 'Name the manager you approve for');
      const member = await db.projectMember.findFirst({
        where: { projectId: ctx.id, userId: forUserId, role: 'manager' },
      });
      if (!member)
        throw unprocessable('APPROVE_FOR_REQUIRED', 'That user is not a manager of this project');
      approvedFor = forUserId;
    }
    const user = await db.user.findUnique({ where: { id: me.id }, select: { signature: true } });
    if (!user?.signature)
      throw unprocessable(
        'SIGNATURE_REQUIRED',
        'Save your signature first (account menu → My signature)',
      );
    const signature = user.signature;
    await db.$transaction(async (tx) => {
      const row = await this.upsert(tx, ctx.id, plan, name);
      const now = new Date();
      if (action === 'submit') {
        if (row.madeAt) throw conflict('ALREADY_SIGNED', 'Make is already signed');
        await tx.reportReview.update({
          where: { id: row.id },
          data: { madeById: me.id, madeAt: now, madeSignature: signature, ...this.fresh() },
        });
      } else if (action === 'check') {
        if (row.checkedAt) throw conflict('ALREADY_SIGNED', 'Check is already signed');
        if (!row.madeAt && !row.approvedAt)
          throw conflict('NOT_SUBMITTED', 'The tester has not submitted it for review yet');
        await tx.reportReview.update({
          where: { id: row.id },
          data: {
            checkedById: me.id,
            checkedAt: now,
            checkedSignature: signature,
            ...this.fresh(),
          },
        });
      } else {
        if (row.approvedAt) throw conflict('ALREADY_SIGNED', 'Approve is already signed');
        await tx.reportReview.update({
          where: { id: row.id },
          data: {
            approvedById: me.id,
            approvedAt: now,
            approvedSignature: signature,
            approvedForId: approvedFor,
            ...this.fresh(),
          },
        });
      }
      const after = (await tx.reportReview.findUnique({ where: { id: row.id } }))!;
      await tx.reportReview.update({
        where: { id: row.id },
        data: {
          status: statusOfSlots({
            made: !!after.madeAt,
            checked: !!after.checkedAt,
            approved: !!after.approvedAt,
          }),
        },
      });
      const label = name === PLAN_REVIEW_TOPIC ? 'test plan' : `${name} test report`;
      const verb = { submit: 'Submitted for review (Make)', check: 'Checked', approve: 'Approved' }[
        action
      ];
      await this.activity.log(tx, {
        projectId: ctx.id,
        userId: me.id,
        entityType: 'plan',
        entityId: plan.id,
        action: `report_${action}`,
        summary: `${verb} the ${label} of ${plan.docNo}${approvedFor ? ` for user #${approvedFor}` : ''}`,
      });
      if (action === 'approve') {
        const testers = new Set(
          (name === PLAN_REVIEW_TOPIC ? runs : runsInScope(runs, name)).map((r) => r.testerId),
        );
        await notifyUsers(
          tx,
          [...testers, after.madeById, after.checkedById].map((userId) => ({
            userId,
            projectId: ctx.id,
            kind: 'report_approved' as const,
            message: {
              title: {
                key: 'report_approved',
                vars: { report: reportName(name, plan.docNo), actor: me.displayName },
              },
            },
            link: reportLink(ctx.id, plan.id, name),
            dedupeKey: `report_approved:${row.id}:${now.getTime()}`,
          })),
          me.id,
        );
      }
    });
    return (await loadReviews(db, plan.id, [name]))[0]!;
  }

  /** Clears all three boxes (back to Draft). */
  async reset(
    ctx: ProjectContext,
    me: AuthUser,
    planId: number,
    topic: string,
  ): Promise<ReportReviewDTO> {
    const db = this.prisma.db;
    const plan = await getPlanInProject(db, ctx.id, planId);
    const name = canonicalTopic(await planRuns(db, plan.id), topic);
    await db.$transaction(async (tx) => {
      const row = await this.upsert(tx, ctx.id, plan, name);
      await tx.reportReview.update({
        where: { id: row.id },
        data: { ...CLEARED, ...this.fresh() },
      });
      await this.activity.log(tx, {
        projectId: ctx.id,
        userId: me.id,
        entityType: 'plan',
        entityId: plan.id,
        action: 'report_reset',
        summary: `Cleared the signatures of the ${name === PLAN_REVIEW_TOPIC ? 'test plan' : `${name} test report`} of ${plan.docNo}`,
      });
    });
    return (await loadReviews(db, plan.id, [name]))[0]!;
  }

  /** The picture signed into a box (copied at signing time). */
  async signature(ctx: ProjectContext, planId: number, reviewId: number, slot: SignSlot) {
    const db = this.prisma.db;
    const plan = await getPlanInProject(db, ctx.id, planId);
    const row = await db.reportReview.findFirst({ where: { id: reviewId, planId: plan.id } });
    const bytes =
      slot === 'made'
        ? row?.madeSignature
        : slot === 'checked'
          ? row?.checkedSignature
          : row?.approvedSignature;
    if (!bytes) throw notFound('Signature', 'SIGNATURE_NOT_FOUND');
    return Buffer.from(bytes);
  }

  private fresh() {
    return { changedAfterApprovalAt: null, changedById: null, changeNote: '' };
  }

  private async upsert(db: Db, projectId: number, plan: TestPlan, topic: string) {
    return db.reportReview.upsert({
      where: { planId_topicKey: { planId: plan.id, topicKey: topicKeyOf(topic) } },
      create: { projectId, planId: plan.id, topic, topicKey: topicKeyOf(topic) },
      update: { topic },
    });
  }
}
