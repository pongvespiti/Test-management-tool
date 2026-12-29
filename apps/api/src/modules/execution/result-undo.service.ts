import { Injectable } from '@nestjs/common';
import type { RunCaseResult } from '@tmt/database';
import type { UndoResultsDTO, UndoResultsInput } from '@tmt/shared';
import { forbidden } from '../../common/errors/app.exception.js';
import type { AuthUser, ProjectContext } from '../../common/types/auth.js';
import { PrismaService, type Db } from '../../prisma/prisma.service.js';
import { ActivityService } from '../activity/activity.service.js';
import { stepResultsInput, stepResultsOf } from './execution.mapper.js';
import { BULK_TX, getRunInProject, lockEditablePlan } from './execution.queries.js';
import { markReviewsChanged } from './review-changes.js';

type Outcome =
  | { kind: 'undone'; lastResultId: number | null; written: boolean }
  | { kind: 'skipped'; displayId: string };

/** The newest result of the case that still counts, older than `before` when given. */
const newestOf = (db: Db, runCaseId: number, before?: number) =>
  db.runCaseResult.findFirst({
    where: { runCaseId, undoneAt: null, ...(before !== undefined && { id: { lt: before } }) },
    orderBy: { id: 'desc' },
  });

/** What the run case shows again: the entry before the undone one, or nothing recorded. */
function restored(previous: RunCaseResult | null) {
  const executed = previous !== null && previous.status !== 'untested';
  return {
    status: previous?.status ?? ('untested' as const),
    actualResult: previous?.actualResult ?? null,
    resultRemark: previous?.remark ?? null,
    stepResults: stepResultsInput(previous ? stepResultsOf(previous.stepResults) : null),
    elapsedSec: previous?.elapsedSec ?? null,
    waitingSec: previous?.waitingSec ?? null,
    executedById: executed ? previous.executedById : null,
    executedAt: executed ? previous.executedAt : null,
  };
}

/**
 * Takes a person's own results back. The history row is marked, never deleted, and every reader of
 * results leaves marked rows out. Evidence, defects and the plan's status stay as they are.
 */
@Injectable()
export class ResultUndoService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activity: ActivityService,
  ) {}

  async undo(
    ctx: ProjectContext,
    me: AuthUser,
    runId: number,
    input: UndoResultsInput,
  ): Promise<UndoResultsDTO> {
    if (input.savedBy !== undefined && input.savedBy !== me.id) {
      throw forbidden('This result was typed by somebody else', 'SIGNED_IN_AS_OTHER');
    }
    const db = this.prisma.db;
    const { run, plan } = await getRunInProject(db, ctx.id, runId);
    const asked = {
      id: { in: input.resultIds },
      runCase: { runId: run.id },
    };
    // A repeated request whose answer was lost is answered also after the plan was completed.
    const rows = await db.runCaseResult.findMany({ where: asked });
    if (rows.length > 0 && rows.every((r) => r.undoneAt !== null && r.executedById === me.id)) {
      return this.answer(await this.alreadyUndone(db, rows));
    }
    return db.$transaction(async (tx) => {
      await lockEditablePlan(tx, plan.id);
      const ids = [...new Set(rows.map((r) => r.runCaseId))];
      await tx.$queryRaw`SELECT id FROM run_cases WHERE id = ANY(${ids}::int[]) ORDER BY id FOR UPDATE`;
      const outcomes = new Map<number, Outcome>();
      // Newest first, so that two own results of one case go back one after the other.
      const locked = await tx.runCaseResult.findMany({ where: asked, orderBy: { id: 'desc' } });
      // Apart from the answer: another id of the same case must not hide what was written.
      const written = new Set<number>();
      for (const row of locked) {
        const outcome = await this.one(tx, me, row);
        const wrote = outcome.kind === 'undone' && outcome.written;
        if (wrote) written.add(row.runCaseId);
        if (wrote || !written.has(row.runCaseId)) outcomes.set(row.runCaseId, outcome);
      }
      await this.record(tx, ctx, me, { run, planId: plan.id }, [...written]);
      return this.answer(outcomes);
    }, BULK_TX);
  }

  private async one(tx: Db, me: AuthUser, row: RunCaseResult): Promise<Outcome> {
    const skipped = async (): Promise<Outcome> => {
      const rc = await tx.runCase.findUniqueOrThrow({
        where: { id: row.runCaseId },
        select: { displayId: true },
      });
      return { kind: 'skipped', displayId: rc.displayId };
    };
    if (row.executedById !== me.id) return skipped();
    if (row.undoneAt !== null) {
      const before = await newestOf(tx, row.runCaseId, row.id);
      return { kind: 'undone', lastResultId: before?.id ?? null, written: false };
    }
    if ((await newestOf(tx, row.runCaseId))?.id !== row.id) return skipped();
    await tx.runCaseResult.update({ where: { id: row.id }, data: { undoneAt: new Date() } });
    const previous = await newestOf(tx, row.runCaseId);
    await tx.runCase.update({ where: { id: row.runCaseId }, data: restored(previous) });
    return { kind: 'undone', lastResultId: previous?.id ?? null, written: true };
  }

  private async alreadyUndone(db: Db, rows: RunCaseResult[]): Promise<Map<number, Outcome>> {
    const outcomes = new Map<number, Outcome>();
    for (const row of rows.toSorted((a, b) => b.id - a.id)) {
      const before = await newestOf(db, row.runCaseId, row.id);
      outcomes.set(row.runCaseId, {
        kind: 'undone',
        lastResultId: before?.id ?? null,
        written: false,
      });
    }
    return outcomes;
  }

  private async record(
    tx: Db,
    ctx: ProjectContext,
    me: AuthUser,
    { run, planId }: { run: { id: number; code: string }; planId: number },
    ids: readonly number[],
  ): Promise<void> {
    if (ids.length === 0) return;
    await this.activity.log(tx, {
      projectId: ctx.id,
      userId: me.id,
      entityType: 'run',
      entityId: run.id,
      action: 'results_undone',
      summary: `Undid ${ids.length} result(s) in run ${run.code}`,
      data: { runCaseIds: ids },
    });
    await markReviewsChanged(tx, {
      projectId: ctx.id,
      planId,
      actorId: me.id,
      note: `${run.code}: ${ids.length} result(s) undone`,
      runIds: [run.id],
    });
  }

  private answer(outcomes: ReadonlyMap<number, Outcome>): UndoResultsDTO {
    const answer: UndoResultsDTO = { undone: [], skipped: [] };
    for (const [runCaseId, o] of outcomes) {
      if (o.kind === 'undone') answer.undone.push({ runCaseId, lastResultId: o.lastResultId });
      else answer.skipped.push({ runCaseId, displayId: o.displayId });
    }
    return answer;
  }
}
