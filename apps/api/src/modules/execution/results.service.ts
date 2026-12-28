import { Injectable } from '@nestjs/common';
import type { RunCase } from '@tmt/database';
import {
  ngStepsWithoutNote,
  normalizeText,
  RESULT_LABELS,
  type BulkChangedCase,
  type BulkResultDTO,
  type BulkResultInput,
  type ResultConflictDetails,
  type ResultSource,
  type RunCaseDetailDTO,
  type RunCaseDTO,
  type SavedRunCaseDTO,
  type SetResultInput,
  type StepResultDTO,
} from '@tmt/shared';
import { conflict, forbidden, unprocessable } from '../../common/errors/app.exception.js';
import type { AuthUser, ProjectContext } from '../../common/types/auth.js';
import { loadUserRefs, refOf } from '../../common/users/user-refs.js';
import { PrismaService, type Db } from '../../prisma/prisma.service.js';
import { ActivityService } from '../activity/activity.service.js';
import { toAttachmentDTO } from '../collab/attachments.mapper.js';
import { attachmentsOf } from '../collab/attachments.queries.js';
import { defectRefsByRunCase } from '../defects/defects.queries.js';
import {
  runStepsOf,
  stepResultsInput,
  stepResultsOf,
  toResultHistoryDTO,
} from './execution.mapper.js';
import {
  assertPlanEditable,
  BULK_TX,
  caseRunHistory,
  getRunCaseInProject,
  getRunInProject,
  lastResultIds,
  loadRunCaseDTOs,
  lockEditablePlan,
  markPlanInProgress,
} from './execution.queries.js';
import { markReviewsChanged } from './review-changes.js';

const HISTORY_CHUNK = 500;
/** Other runs of the same library case shown on a run case. */
const OTHER_RUNS_LIMIT = 20;

export interface ResultValues {
  actualResult: string | null;
  remark: string | null;
  elapsedSec: number | null;
  waitingSec: number | null;
  stepResults: StepResultDTO[] | null;
}

/**
 * Values stored with a new result: omitted fields keep their current value, null or '' clears
 * them; an empty step result list clears the step results.
 */
export function nextResultValues(
  current: Pick<
    RunCase,
    'actualResult' | 'resultRemark' | 'elapsedSec' | 'waitingSec' | 'stepResults'
  >,
  input: SetResultInput,
): ResultValues {
  return {
    actualResult:
      input.actualResult === undefined ? current.actualResult : normalizeText(input.actualResult),
    remark: input.remark === undefined ? current.resultRemark : normalizeText(input.remark),
    elapsedSec: input.elapsedSec === undefined ? current.elapsedSec : input.elapsedSec,
    waitingSec: input.waitingSec === undefined ? current.waitingSec : input.waitingSec,
    stepResults:
      input.stepResults === undefined
        ? stepResultsOf(current.stepResults)
        : input.stepResults === null || input.stepResults.length === 0
          ? null
          : input.stepResults.map((s) => ({
              status: s.status,
              actual: normalizeText(s.actual) ?? '',
            })),
  };
}

/**
 * A person saving a result in the app must write what was different for every NG step. Results
 * sent with an API token (automation) and bulk / JUnit updates, which keep the stored step
 * results, are not checked.
 */
export function assertNgStepNotes(input: SetResultInput): void {
  const missing = ngStepsWithoutNote(input.stepResults);
  if (missing.length === 0) return;
  const list = missing.join(', ');
  throw unprocessable(
    'STEP_NOTE_REQUIRED',
    `${missing.length === 1 ? 'Step' : 'Steps'} ${list} ${missing.length === 1 ? 'is' : 'are'} NG: write what was different before saving`,
    { steps: missing },
  );
}

/** The key one row of a bulk save is stored under (the column is unique). */
const bulkKey = (clientKey: string, runCaseId: number) => `${clientKey}:${runCaseId}`;

/**
 * The history entry an earlier try of the same save made, or null. A key can only be repeated by
 * the person who used it, for the same case.
 */
async function replayOf(
  db: Db,
  clientKey: string | undefined,
  runCaseId: number,
  userId: number,
): Promise<number | null> {
  if (clientKey === undefined) return null;
  const found = await db.runCaseResult.findUnique({ where: { clientKey } });
  if (!found) return null;
  if (found.runCaseId !== runCaseId || found.executedById !== userId) {
    throw unprocessable('CLIENT_KEY_REUSED', 'This save key was already used for another result');
  }
  return found.id;
}

/**
 * The cases an earlier try of the same bulk save wrote, also when somebody recorded on top since:
 * a retry neither records them again nor reports them as changed. Like `replayOf`, a key can only
 * be repeated by the person who used it.
 */
async function bulkReplaysOf(
  db: Db,
  userId: number,
  clientKey: string | undefined,
  cases: readonly { id: number }[],
): Promise<Set<number>> {
  if (clientKey === undefined) return new Set();
  const found = await db.runCaseResult.findMany({
    where: { clientKey: { in: cases.map((c) => bulkKey(clientKey, c.id)) } },
    select: { runCaseId: true, executedById: true },
  });
  if (found.some((e) => e.executedById !== userId)) {
    throw unprocessable('CLIENT_KEY_REUSED', 'This save key was already used for another result');
  }
  return new Set(found.map((e) => e.runCaseId));
}

/** 409 RESULT_CHANGED when the newest result of the case is not the one the sender saw. */
async function assertSeen(db: Db, runCaseId: number, seen: number | null): Promise<void> {
  const latest = await db.runCaseResult.findFirst({
    where: { runCaseId },
    orderBy: { id: 'desc' },
  });
  if ((latest?.id ?? null) === seen) return;
  const users = await loadUserRefs(db, [latest?.executedById ?? null]);
  const details: ResultConflictDetails = {
    result: latest && { ...toResultHistoryDTO(latest, users), clientKey: latest.clientKey },
  };
  throw conflict(
    'RESULT_CHANGED',
    'Somebody recorded a result for this case after you opened it',
    details,
  );
}

/** Run cases of a run, their detail and results (single and bulk). */
@Injectable()
export class ResultsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activity: ActivityService,
  ) {}

  async listRunCases(projectId: number, runId: number): Promise<RunCaseDTO[]> {
    const { run } = await getRunInProject(this.prisma.db, projectId, runId);
    return loadRunCaseDTOs(this.prisma.db, { runId: run.id });
  }

  /** Run case with its result history, attachments, defects and the case's other runs. */
  async detail(projectId: number, runCaseId: number): Promise<RunCaseDetailDTO> {
    const db = this.prisma.db;
    const { rc } = await getRunCaseInProject(db, projectId, runCaseId);
    const [base] = await loadRunCaseDTOs(db, { ids: [rc.id] });
    const history = await db.runCaseResult.findMany({
      where: { runCaseId: rc.id },
      orderBy: [{ executedAt: 'desc' }, { id: 'desc' }],
    });
    const files = await attachmentsOf(db, projectId, 'run_case', [rc.id]);
    const libraryCase =
      rc.testCaseId !== null
        ? await db.testCase.findUnique({
            where: { id: rc.testCaseId },
            select: { createdById: true, ownerId: true },
          })
        : null;
    const users = await loadUserRefs(db, [
      ...history.map((h) => h.executedById),
      ...files.map((f) => f.createdById),
      libraryCase?.createdById ?? null,
      libraryCase?.ownerId ?? null,
    ]);
    const defects = await defectRefsByRunCase(db, [rc.id]);
    const otherRuns =
      rc.testCaseId !== null
        ? await caseRunHistory(db, rc.testCaseId, rc.id, OTHER_RUNS_LIMIT)
        : [];
    return {
      ...base!,
      history: history.map((h) => toResultHistoryDTO(h, users)),
      attachments: files.map((f) => toAttachmentDTO(f, users)),
      defects: defects.get(rc.id) ?? [],
      otherRuns,
      caseCreatedBy: refOf(users, libraryCase?.createdById),
      caseOwner: refOf(users, libraryCase?.ownerId),
    };
  }

  /** Records a result (and its history row); step results must match the snapshot steps. */
  async setResult(
    ctx: ProjectContext,
    me: AuthUser,
    runCaseId: number,
    input: SetResultInput,
    source: Extract<ResultSource, 'ui' | 'api'>,
  ): Promise<SavedRunCaseDTO> {
    const db = this.prisma.db;
    if (input.savedBy !== undefined && input.savedBy !== me.id) {
      throw forbidden('This result was typed by somebody else', 'SIGNED_IN_AS_OTHER');
    }
    const { rc, run, plan } = await getRunCaseInProject(db, ctx.id, runCaseId);
    const saved = async (savedResultId: number): Promise<SavedRunCaseDTO> => {
      const [dto] = await loadRunCaseDTOs(db, { ids: [rc.id] });
      return { ...dto!, savedResultId };
    };
    // Before every other check: a save that did land must be answered as saved, also when the
    // plan was completed or somebody else recorded in the meantime.
    const earlier = await replayOf(db, input.clientKey, rc.id, me.id);
    if (earlier !== null) return saved(earlier);
    assertPlanEditable(plan);
    // Step results are index-aligned with the snapshot steps (immutable after the snapshot).
    const stepCount = runStepsOf(rc).length;
    if (input.stepResults && input.stepResults.length !== stepCount) {
      throw unprocessable(
        'STEP_COUNT_MISMATCH',
        `This run case has ${stepCount} step(s) but ${input.stepResults.length} step result(s) were sent`,
        { expected: stepCount, received: input.stepResults.length },
      );
    }
    if (source === 'ui') assertNgStepNotes(input);
    const resultId = await db.$transaction(async (tx) => {
      await lockEditablePlan(tx, plan.id);
      await tx.$queryRaw`SELECT id FROM run_cases WHERE id = ${rc.id} FOR UPDATE`;
      // Asked again under the lock: two tries of one save can arrive together.
      const again = await replayOf(tx, input.clientKey, rc.id, me.id);
      if (again !== null) return again;
      if (input.lastResultId !== undefined) await assertSeen(tx, rc.id, input.lastResultId);
      const current = (await tx.runCase.findUnique({ where: { id: rc.id } })) ?? rc;
      const next = nextResultValues(current, input);
      const now = new Date();
      const executed = input.status !== 'untested';
      await tx.runCase.update({
        where: { id: rc.id },
        data: {
          status: input.status,
          actualResult: next.actualResult,
          resultRemark: next.remark,
          elapsedSec: next.elapsedSec,
          waitingSec: next.waitingSec,
          stepResults: stepResultsInput(next.stepResults),
          executedById: executed ? me.id : null,
          executedAt: executed ? now : null,
        },
      });
      const entry = await tx.runCaseResult.create({
        data: {
          clientKey: input.clientKey ?? null,
          runCaseId: rc.id,
          status: input.status,
          actualResult: next.actualResult,
          remark: next.remark,
          stepResults: stepResultsInput(next.stepResults),
          source,
          executedById: me.id,
          executedAt: now,
          elapsedSec: next.elapsedSec,
          waitingSec: next.waitingSec,
        },
      });
      if (executed) await markPlanInProgress(tx, plan.id);
      await this.activity.log(tx, {
        projectId: ctx.id,
        userId: me.id,
        entityType: 'run_case',
        entityId: rc.id,
        action: 'result_set',
        summary: `${rc.displayId} → ${RESULT_LABELS[input.status]} in run ${run.code}`,
        data: { status: input.status, previous: current.status },
      });
      await markReviewsChanged(tx, {
        projectId: ctx.id,
        planId: plan.id,
        actorId: me.id,
        note: `${run.code} · ${rc.displayId} → ${RESULT_LABELS[input.status]}`,
        runIds: [run.id],
      });
      return entry.id;
    });
    return saved(resultId);
  }

  /**
   * Sets one result on many run cases of the run (ids of other runs are ignored). A case recorded
   * since the sender saw it (`lastResults`) is left alone and named in the answer.
   */
  async bulk(
    ctx: ProjectContext,
    me: AuthUser,
    runId: number,
    input: BulkResultInput,
  ): Promise<BulkResultDTO> {
    if (input.savedBy !== undefined && input.savedBy !== me.id) {
      throw forbidden('This result was typed by somebody else', 'SIGNED_IN_AS_OTHER');
    }
    const db = this.prisma.db;
    const { run, plan } = await getRunInProject(db, ctx.id, runId);
    // As in `setResult`: a save that did land is answered as saved after the plan was completed.
    // It was one transaction, so any row of its key means that it landed.
    if (plan.status === 'completed') {
      const asked = input.runCaseIds.map((id) => ({ id }));
      const landed = await bulkReplaysOf(db, me.id, input.clientKey, asked);
      if (landed.size > 0) return { affected: landed.size, changed: [] };
    }
    assertPlanEditable(plan);
    return db.$transaction(async (tx) => {
      await lockEditablePlan(tx, plan.id);
      // Row locks in id order: the same order for everyone, so two writers cannot deadlock.
      await tx.$queryRaw`SELECT id FROM run_cases WHERE run_id = ${run.id} AND id = ANY(${input.runCaseIds}::int[]) ORDER BY id FOR UPDATE`;
      const { ids, done, changed } = await this.sortBulk(tx, me, run.id, input);
      if (ids.length === 0) return { affected: done, changed };
      const now = new Date();
      const updated = await tx.runCase.updateManyAndReturn({
        where: { runId: run.id, id: { in: ids } },
        data: { status: input.status, executedById: me.id, executedAt: now },
        select: {
          id: true,
          actualResult: true,
          resultRemark: true,
          elapsedSec: true,
          waitingSec: true,
          stepResults: true,
        },
      });
      if (updated.length === 0) return { affected: done, changed };
      for (let i = 0; i < updated.length; i += HISTORY_CHUNK) {
        await tx.runCaseResult.createMany({
          data: updated.slice(i, i + HISTORY_CHUNK).map((u) => ({
            runCaseId: u.id,
            status: input.status,
            actualResult: u.actualResult,
            remark: u.resultRemark,
            stepResults: stepResultsInput(stepResultsOf(u.stepResults)),
            source: 'bulk' as const,
            executedById: me.id,
            executedAt: now,
            elapsedSec: u.elapsedSec,
            waitingSec: u.waitingSec,
            clientKey: input.clientKey ? bulkKey(input.clientKey, u.id) : null,
          })),
        });
      }
      await markPlanInProgress(tx, plan.id);
      await this.activity.log(tx, {
        projectId: ctx.id,
        userId: me.id,
        entityType: 'run',
        entityId: run.id,
        action: 'results_bulk',
        summary: `Set ${updated.length} result(s) to ${RESULT_LABELS[input.status]} in run ${run.code}`,
        data: { status: input.status, runCaseIds: updated.map((u) => u.id) },
      });
      await markReviewsChanged(tx, {
        projectId: ctx.id,
        planId: plan.id,
        actorId: me.id,
        note: `${run.code}: ${updated.length} result(s) → ${RESULT_LABELS[input.status]}`,
        runIds: [run.id],
      });
      return { affected: updated.length + done, changed };
    }, BULK_TX);
  }

  /** Which cases of a bulk save to write, were written by an earlier try, or changed meanwhile. */
  private async sortBulk(
    tx: Db,
    me: AuthUser,
    runId: number,
    input: BulkResultInput,
  ): Promise<{ ids: number[]; done: number; changed: BulkChangedCase[] }> {
    if (!input.lastResults && !input.clientKey)
      return { ids: input.runCaseIds, done: 0, changed: [] };
    const cases = await tx.runCase.findMany({
      where: { runId, id: { in: input.runCaseIds } },
      select: { id: true, displayId: true, status: true, executedById: true },
    });
    const last = await lastResultIds(
      tx,
      cases.map((c) => c.id),
    );
    const replayed = await bulkReplaysOf(tx, me.id, input.clientKey, cases);
    const seen = new Map((input.lastResults ?? []).map((r) => [r.runCaseId, r.lastResultId]));
    const stale = cases.filter(
      (c) => !replayed.has(c.id) && seen.has(c.id) && seen.get(c.id) !== (last.get(c.id) ?? null),
    );
    const users = await loadUserRefs(
      tx,
      stale.map((c) => c.executedById),
    );
    const staleIds = new Set(stale.map((c) => c.id));
    return {
      ids: cases.filter((c) => !replayed.has(c.id) && !staleIds.has(c.id)).map((c) => c.id),
      done: replayed.size,
      changed: stale.map((c) => ({
        runCaseId: c.id,
        displayId: c.displayId,
        status: c.status,
        lastResultId: last.get(c.id) ?? null,
        executedBy: refOf(users, c.executedById),
      })),
    };
  }
}
