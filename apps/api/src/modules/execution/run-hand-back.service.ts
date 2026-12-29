import { Injectable } from '@nestjs/common';
import { roleAtLeast, textMessage, type RunDTO } from '@tmt/shared';
import { conflict, forbidden } from '../../common/errors/app.exception.js';
import type { AuthUser, ProjectContext } from '../../common/types/auth.js';
import { PrismaService, type Db } from '../../prisma/prisma.service.js';
import { ActivityService } from '../activity/activity.service.js';
import { notifyUsers } from '../notifications/notify.js';
import { buildRunDTOs, getRunInProject, lockEditablePlan } from './execution.queries.js';
import { markReviewsChanged } from './review-changes.js';

/** A run goes back to nobody: its tester gives it up, or a lead or manager takes it away. */
@Injectable()
export class RunHandBackService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activity: ActivityService,
  ) {}

  async handBack(ctx: ProjectContext, me: AuthUser, runId: number): Promise<RunDTO> {
    const db = this.prisma.db;
    const { run, plan } = await getRunInProject(db, ctx.id, runId);
    const updated = await db.$transaction(async (tx) => {
      // Refuses a completed plan (409 PLAN_LOCKED).
      await lockEditablePlan(tx, plan.id);
      const current = await tx.testRun.findUniqueOrThrow({ where: { id: run.id } });
      // A manager is below a tester in rank but may take any run back.
      if (ctx.role !== 'manager' && !roleAtLeast(ctx.role, 'lead') && current.testerId !== me.id) {
        throw forbidden('This run was given to somebody else', 'NOT_YOUR_RUN');
      }
      if (current.testerId === null) {
        throw conflict('RUN_HAS_NO_TESTER', 'Nobody has this run');
      }
      const untested = await tx.runCase.count({ where: { runId: run.id, status: 'untested' } });
      if (current.judgement !== null || untested === 0) {
        throw conflict('RUN_FINISHED', 'This run is finished');
      }
      await tx.runCase.updateMany({
        where: { runId: run.id, assigneeId: current.testerId },
        data: { assigneeId: null },
      });
      const r = await tx.testRun.update({ where: { id: run.id }, data: { testerId: null } });
      await this.activity.log(tx, {
        projectId: ctx.id,
        userId: me.id,
        entityType: 'run',
        entityId: run.id,
        action: 'handed_back',
        summary: `Handed back run ${run.code} in ${plan.docNo}`,
        data: { testerId: current.testerId },
      });
      await markReviewsChanged(tx, {
        projectId: ctx.id,
        planId: plan.id,
        actorId: me.id,
        note: `Run ${run.code} handed back`,
        runIds: [run.id],
      });
      await this.tellLeads(tx, ctx, me, r, plan.docNo);
      return r;
    });
    return (await buildRunDTOs(db, [{ run: updated, plan }]))[0]!;
  }

  private async tellLeads(
    tx: Db,
    ctx: ProjectContext,
    me: AuthUser,
    run: { id: number; code: string; suiteId: number },
    docNo: string,
  ): Promise<void> {
    const suite = await tx.suite.findUniqueOrThrow({
      where: { id: run.suiteId },
      select: { name: true },
    });
    const leads = await tx.projectMember.findMany({
      where: { projectId: ctx.id, role: 'lead', user: { isActive: true } },
      select: { userId: true },
    });
    await notifyUsers(
      tx,
      leads.map(({ userId }) => ({
        userId,
        projectId: ctx.id,
        kind: 'assigned' as const,
        message: {
          title: {
            key: 'run_handed_back' as const,
            vars: { actor: me.displayName, code: run.code, suite: suite.name },
          },
          body: textMessage(docNo),
        },
        link: `/projects/${ctx.id}/runs/${run.id}`,
      })),
      me.id,
    );
  }
}
