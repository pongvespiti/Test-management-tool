import { Injectable } from '@nestjs/common';
import { Prisma } from '@tmt/database';
import type {
  TeamAssignItem,
  TeamAssignResultDTO,
  TeamAssignRunsDTO,
  TeamAssignRunsInput,
} from '@tmt/shared';
import { unprocessable } from '../../common/errors/app.exception.js';
import type { AuthUser, ProjectContext } from '../../common/types/auth.js';
import { dateOnly, loadUserRefs, parseDateOnly } from '../../common/users/user-refs.js';
import { AppConfig } from '../../config/app-config.js';
import { PrismaService, type Db } from '../../prisma/prisma.service.js';
import { ActivityService } from '../activity/activity.service.js';
import { assertAssignee, isAssignable } from '../execution/assignees.js';
import { BULK_TX, countsByRun, holdProject } from '../execution/execution.queries.js';
import { markReviewsChanged } from '../execution/review-changes.js';
import { notifyUsers } from '../notifications/notify.js';
import { stateOf } from '../topics/topics.compute.js';
import {
  decide,
  handoverMessages,
  resultOf,
  type Decision,
  type Handover,
  type WantedChange,
} from './team-assign.rules.js';

/** One run to hand out; without `expected…` nothing is compared (the single-run route). */
export type AssignItem = Pick<TeamAssignItem, 'runId' | 'testerId' | 'dueDate'> &
  Partial<Pick<TeamAssignItem, 'expectedTesterId' | 'expectedDueDate'>>;

export interface AssignOptions {
  undo?: boolean;
  /** Refuse a run whose cases all have a result. */
  checkDone: boolean;
}

interface Row {
  id: number;
  code: string;
  planId: number;
  testerId: number | null;
  dueDate: Date | null;
  plan: { docNo: string; status: string; releaseId: number | null };
}

/** A run that is written, with what it becomes. */
interface Change {
  row: Row;
  testerId: number | null;
  dueDate: string | null;
}

/** Hands runs to people, or back to nobody: the one writer behind both assignment routes. */
@Injectable()
export class TeamAssignService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: AppConfig,
    private readonly activity: ActivityService,
  ) {}

  async assignRuns(
    ctx: ProjectContext,
    me: AuthUser,
    input: TeamAssignRunsInput,
  ): Promise<TeamAssignRunsDTO> {
    const max = this.config.teamAssignMaxRuns;
    if (input.items.length > max) {
      throw unprocessable('TOO_MANY_RUNS', `One request takes at most ${max} runs`, { max });
    }
    if (new Set(input.items.map((i) => i.runId)).size !== input.items.length) {
      throw unprocessable('DUPLICATE_RUN', 'A run is listed twice');
    }
    const results = await this.assign(ctx, me, input.items, {
      undo: input.undo,
      checkDone: true,
    });
    return { results };
  }

  /**
   * Locks the project, then the plans in ascending id, and decides every item from what it reads
   * under them. A person who may not be given runs fails the whole request before any write.
   */
  assign(
    ctx: ProjectContext,
    me: AuthUser,
    items: readonly AssignItem[],
    options: AssignOptions,
  ): Promise<TeamAssignResultDTO[]> {
    return this.prisma.db.$transaction(async (tx) => {
      const rows = await lockRuns(
        tx,
        ctx.id,
        items.map((i) => i.runId),
      );
      const counts = options.checkDone ? await countsByRun(tx, [...rows.keys()]) : null;
      const gone = await this.checkPeople(tx, ctx.id, rows, items, options.undo === true);

      const changes: Change[] = [];
      const decisions = items.map((item) => {
        const row = rows.get(item.runId);
        const wanted = wantedOf(item, row, gone);
        const runCounts = counts?.get(item.runId);
        const decision: Decision = decide(
          row && {
            testerId: row.testerId,
            dueDate: dateOnly(row.dueDate),
            planCompleted: row.plan.status === 'completed',
            done: runCounts !== undefined && stateOf(runCounts) === 'done',
          },
          wanted,
          options.checkDone,
        );
        const stored = row && { testerId: row.testerId, dueDate: dateOnly(row.dueDate) };
        if (!row || !decision.write) return resultOf(item.runId, decision, stored);
        const change: Change = {
          row,
          testerId: wanted.testerId,
          dueDate: wanted.dueDate === undefined ? dateOnly(row.dueDate) : wanted.dueDate,
        };
        changes.push(change);
        return resultOf(item.runId, decision, change);
      });

      await this.write(tx, ctx, me, changes, options.undo === true);
      return decisions;
    }, BULK_TX);
  }

  /** Testers who would be new: refused, or (undo) remembered as gone. */
  private async checkPeople(
    tx: Db,
    projectId: number,
    rows: ReadonlyMap<number, Row>,
    items: readonly AssignItem[],
    undo: boolean,
  ): Promise<Set<number>> {
    const incoming = new Set<number>();
    for (const item of items) {
      const row = rows.get(item.runId);
      if (row && item.testerId !== null && item.testerId !== row.testerId) {
        incoming.add(item.testerId);
      }
    }
    const gone = new Set<number>();
    for (const userId of incoming) {
      if (!undo) await assertAssignee(tx, projectId, userId);
      else if (!(await isAssignable(tx, projectId, userId))) gone.add(userId);
    }
    return gone;
  }

  private async write(
    tx: Db,
    ctx: ProjectContext,
    me: AuthUser,
    changes: readonly Change[],
    undo: boolean,
  ): Promise<void> {
    const people = await loadUserRefs(
      tx,
      changes.map((c) => c.testerId),
    );
    const handovers: Handover[] = [];
    for (const { row, testerId, dueDate } of changes) {
      const from = row.testerId;
      const fromDueDate = dateOnly(row.dueDate);
      await tx.testRun.update({
        where: { id: row.id },
        data: {
          testerId,
          ...(dueDate !== fromDueDate && { dueDate: parseDateOnly(dueDate) }),
        },
      });
      const moved = testerId !== from;
      const person = testerId === null ? null : people.get(testerId);
      await this.activity.log(tx, {
        projectId: ctx.id,
        userId: me.id,
        entityType: 'run',
        entityId: row.id,
        action: moved ? 'assigned' : 'updated',
        summary: !moved
          ? `Changed the due date of run ${row.code} in ${row.plan.docNo}`
          : person
            ? `Gave run ${row.code} in ${row.plan.docNo} to ${person.displayName}`
            : `Took run ${row.code} in ${row.plan.docNo} away from its tester`,
        data: { testerId, from, dueDate, fromDueDate, undo },
      });
      handovers.push({
        runId: row.id,
        code: row.code,
        docNo: row.plan.docNo,
        releaseId: row.plan.releaseId,
        from,
        to: testerId,
      });
    }
    await clearSignatures(tx, ctx.id, me.id, changes);
    await notifyUsers(tx, handoverMessages(ctx.id, handovers), me.id);
  }
}

/** The runs of this project, read after the project and their plans are locked. */
async function lockRuns(
  tx: Db,
  projectId: number,
  runIds: readonly number[],
): Promise<Map<number, Row>> {
  await holdProject(tx, projectId);
  const where = { id: { in: [...runIds] }, plan: { projectId } };
  const plans = await tx.testRun.findMany({ where, select: { planId: true } });
  if (plans.length > 0) {
    const ids = [...new Set(plans.map((p) => p.planId))];
    // Always in ascending id, so two requests over the same plans cannot wait for each other.
    await tx.$queryRaw`
      SELECT id FROM test_plans WHERE id IN (${Prisma.join(ids)}) ORDER BY id FOR UPDATE`;
  }
  const rows = await tx.testRun.findMany({
    where,
    select: {
      id: true,
      code: true,
      planId: true,
      testerId: true,
      dueDate: true,
      plan: { select: { docNo: true, status: true, releaseId: true } },
    },
  });
  return new Map(rows.map((r) => [r.id, r]));
}

/** A tester who stays with the run always passes, also a former member. */
function wantedOf(item: AssignItem, row: Row | undefined, gone: ReadonlySet<number>): WantedChange {
  const testerGone =
    item.testerId !== null && item.testerId !== row?.testerId && gone.has(item.testerId);
  return {
    testerId: testerGone ? null : item.testerId,
    dueDate: item.dueDate,
    testerGone,
    ...(item.expectedTesterId !== undefined &&
      item.expectedDueDate !== undefined && {
        expected: { testerId: item.expectedTesterId, dueDate: item.expectedDueDate },
      }),
  };
}

/** Handing a run out changes its reports, like editing the run: once per plan. */
async function clearSignatures(
  tx: Db,
  projectId: number,
  actorId: number,
  changes: readonly Change[],
): Promise<void> {
  const byPlan = new Map<number, Change[]>();
  for (const change of changes) {
    byPlan.set(change.row.planId, [...(byPlan.get(change.row.planId) ?? []), change]);
  }
  for (const [planId, list] of [...byPlan].toSorted(([a], [b]) => a - b)) {
    const codes = list.map((c) => c.row.code).join(', ');
    const dateOnlyChange = list.every((c) => c.testerId === c.row.testerId);
    await markReviewsChanged(tx, {
      projectId,
      planId,
      actorId,
      note: `${list.length === 1 ? 'Run' : 'Runs'} ${codes} ${dateOnlyChange ? 'due date changed' : 'assigned'}`,
      runIds: list.map((c) => c.row.id),
    });
  }
}
