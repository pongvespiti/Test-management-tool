import { Injectable } from '@nestjs/common';
import type { ReportReview, TestPlan } from '@tmt/database';
import {
  PLAN_REVIEW_TOPIC,
  runsInScope,
  scopesOfRuns,
  topicKeyOf,
  type ReportReviewDTO,
} from '@tmt/shared';
import { notFound } from '../../common/errors/app.exception.js';
import type { AuthUser, ProjectContext } from '../../common/types/auth.js';
import { iso, loadUserRefs, refOf } from '../../common/users/user-refs.js';
import { PrismaService, type Db } from '../../prisma/prisma.service.js';
import { ActivityService } from '../activity/activity.service.js';
import { notifyUsers } from '../notifications/notify.js';
import { getPlanInProject } from './execution.queries.js';
import { reportLink, reportName } from './review-changes.js';

const topicNotFound = () => notFound('Topic', 'TOPIC_NOT_FOUND');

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
  const users = await loadUserRefs(
    db,
    rows.flatMap((r) => [r.approvedById, r.changedById]),
  );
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
  };
}

function toDTO(
  r: ReportReview,
  topic: string,
  users: Awaited<ReturnType<typeof loadUserRefs>>,
  openComments: number,
): ReportReviewDTO {
  const approved = r.status === 'approved';
  return {
    id: r.id,
    topic,
    status: r.status,
    // The last approver stays known after a change, so "was approved by …" can be shown.
    approvedBy: refOf(users, r.approvedById),
    approvedAt: iso(r.approvedAt),
    changedAfterApprovalAt: approved ? null : iso(r.changedAfterApprovalAt),
    changedBy: approved ? null : refOf(users, r.changedById),
    changeNote: approved ? '' : r.changeNote,
    openComments,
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

  async approve(
    ctx: ProjectContext,
    me: AuthUser,
    planId: number,
    topic: string,
  ): Promise<ReportReviewDTO> {
    return this.setStatus(ctx, me, planId, topic, true);
  }

  async unapprove(
    ctx: ProjectContext,
    me: AuthUser,
    planId: number,
    topic: string,
  ): Promise<ReportReviewDTO> {
    return this.setStatus(ctx, me, planId, topic, false);
  }

  private async upsert(db: Db, projectId: number, plan: TestPlan, topic: string) {
    return db.reportReview.upsert({
      where: { planId_topicKey: { planId: plan.id, topicKey: topicKeyOf(topic) } },
      create: { projectId, planId: plan.id, topic, topicKey: topicKeyOf(topic) },
      update: { topic },
    });
  }

  private async setStatus(
    ctx: ProjectContext,
    me: AuthUser,
    planId: number,
    topic: string,
    approve: boolean,
  ): Promise<ReportReviewDTO> {
    const db = this.prisma.db;
    const plan = await getPlanInProject(db, ctx.id, planId);
    const runs = await planRuns(db, plan.id);
    const name = canonicalTopic(runs, topic);
    await db.$transaction(async (tx) => {
      const row = await this.upsert(tx, ctx.id, plan, name);
      await tx.reportReview.update({
        where: { id: row.id },
        data: approve
          ? {
              status: 'approved',
              approvedById: me.id,
              approvedAt: new Date(),
              changedAfterApprovalAt: null,
              changedById: null,
              changeNote: '',
            }
          : { status: 'draft', changedAfterApprovalAt: null, changedById: null, changeNote: '' },
      });
      const label = name === PLAN_REVIEW_TOPIC ? 'test plan' : `${name} test report`;
      await this.activity.log(tx, {
        projectId: ctx.id,
        userId: me.id,
        entityType: 'plan',
        entityId: plan.id,
        action: approve ? 'report_approved' : 'report_unapproved',
        summary: `${approve ? 'Approved' : 'Undid the approval of'} the ${label} of ${plan.docNo}`,
      });
      if (approve) {
        const testers = new Set(
          (name === PLAN_REVIEW_TOPIC ? runs : runsInScope(runs, name)).map((r) => r.testerId),
        );
        await notifyUsers(
          tx,
          [...testers].map((userId) => ({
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
          })),
          me.id,
        );
      }
    });
    return (await loadReviews(db, plan.id, [name]))[0]!;
  }
}
