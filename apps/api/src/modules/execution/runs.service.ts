import { textMessage } from '@tmt/shared';
import { Injectable } from '@nestjs/common';
import type { TestPlan, TestRun } from '@tmt/database';
import type {
  RunFacetsDTO,
  CreateRunInput,
  DuplicateRunInput,
  ListProjectRunsQuery,
  ListRunGroupsQuery,
  Paged,
  RunDTO,
  RunGroupsDTO,
  UpdateRunInput,
  UserRef,
} from '@tmt/shared';
import { conflict, forbidden, unprocessable } from '../../common/errors/app.exception.js';
import { pageWindow, paged } from '../../common/http/pagination.js';
import { isUniqueViolation } from '../../common/errors/prisma-errors.js';
import type { AuthUser, ProjectContext } from '../../common/types/auth.js';
import { dateOnly, parseDateOnly } from '../../common/users/user-refs.js';
import { PrismaService, type Db } from '../../prisma/prisma.service.js';
import { ActivityService } from '../activity/activity.service.js';
import { DimensionsService } from '../dimensions/dimensions.service.js';
import { keepEvidence } from '../catalog/catalog-evidence.queries.js';
import { lockSets } from '../catalog/catalog.queries.js';
import { purgeCollab } from '../collab/attachments.queries.js';
import { envTemplateOf } from '../library/library.mapper.js';
import { RunUnitsService } from '../run-units/run-units.service.js';
import { StorageService } from '../storage/storage.service.js';
import {
  assertAssignee,
  assertNewTester,
  assignablePeople,
  decidesForOthers,
  inheritedTester,
} from './assignees.js';
import { envInput, envOf } from './execution.mapper.js';
import {
  assertBuildForPlan,
  assertPlanEditable,
  BULK_TX,
  buildRunDTOs,
  countsByRun,
  getPlanInProject,
  getRunInProject,
  holdProject,
  lockEditablePlan,
  nextRunSortOrder,
} from './execution.queries.js';
import { groupRuns, runIdsInGroupOrder } from './run-groups.js';
import { countRunFacet, RUN_FACET_LEFT_OUT } from './run-facets.js';
import { withoutFilters } from '../../common/lists/facets.js';
import { projectRunsWhere } from './run-list.js';
import { copyRunSnapshot, insertRunCases, snapshotCases } from './snapshot.js';
import { markReviewsChanged } from './review-changes.js';
import { notifyUsers } from '../notifications/notify.js';

/** Unique index of `(plan_id, code)`. */
export const RUN_CODE_KEY = 'test_runs_plan_id_code_key';

export function runCodeTaken(code: string) {
  return conflict('RUN_CODE_TAKEN', `Run code ${code} is already used in this test plan`);
}

/** Bumps the plan's `updated_at` (its runs changed). */
export async function touchPlan(tx: Db, planId: number): Promise<void> {
  await tx.testPlan.update({ where: { id: planId }, data: { updatedAt: new Date() } });
}

/** Test runs of a plan: create from a library selection, update, delete, duplicate. */
@Injectable()
export class RunsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activity: ActivityService,
    private readonly storage: StorageService,
    private readonly dimensions: DimensionsService,
    private readonly units: RunUnitsService,
  ) {}

  async listForPlan(projectId: number, planId: number): Promise<RunDTO[]> {
    const db = this.prisma.db;
    const plan = await getPlanInProject(db, projectId, planId);
    const runs = await db.testRun.findMany({
      where: { planId: plan.id },
      orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
    });
    return buildRunDTOs(
      db,
      runs.map((run) => ({ run, plan })),
    );
  }

  /** One page of the runs of every plan of the project, most recently changed first (or created last). */
  async listForProject(projectId: number, q: ListProjectRunsQuery): Promise<Paged<RunDTO>> {
    const db = this.prisma.db;
    const where = projectRunsWhere(projectId, q);
    const total = await db.testRun.count({ where });
    const window = pageWindow(q.page, q.pageSize);
    let rows;
    if (q.group === 'topic') {
      // Group order cannot be a database ORDER BY (a suite without a topic stands for its name).
      const all = await db.testRun.findMany({
        where,
        select: {
          id: true,
          updatedAt: true,
          suite: { select: { name: true, topic: true } },
        },
      });
      const ids = runIdsInGroupOrder(
        all.map((r) => ({
          id: r.id,
          updatedAt: r.updatedAt,
          suiteName: r.suite.name,
          suiteTopic: r.suite.topic,
        })),
      ).slice(window.skip, window.skip + window.take);
      const found = await db.testRun.findMany({
        where: { id: { in: ids } },
        include: { plan: true },
      });
      const byId = new Map(found.map((r) => [r.id, r]));
      rows = ids.map((id) => byId.get(id)!);
    } else {
      rows = await db.testRun.findMany({
        where,
        include: { plan: true },
        orderBy: [{ [q.order === 'newest' ? 'createdAt' : 'updatedAt']: 'desc' }, { id: 'desc' }],
        ...window,
      });
    }
    const items = await buildRunDTOs(
      db,
      rows.map(({ plan, ...run }) => ({ run, plan })),
    );
    return paged(items, total, q.page, q.pageSize);
  }

  /** Every run matching the list filters, counted by Topic → Sub topic with its results summed. */
  async groups(projectId: number, q: ListRunGroupsQuery): Promise<RunGroupsDTO> {
    const db = this.prisma.db;
    const rows = await db.testRun.findMany({
      where: projectRunsWhere(projectId, q),
      select: { id: true, suite: { select: { id: true, name: true, topic: true } } },
    });
    const counts = await countsByRun(
      db,
      rows.map((r) => r.id),
    );
    return groupRuns(
      rows.map((r) => ({
        suiteId: r.suite.id,
        suiteName: r.suite.name,
        suiteTopic: r.suite.topic,
        counts: counts.get(r.id)!,
      })),
    );
  }

  /** How many runs each value of each filter menu matches, that menu's own filter left out. */
  async facets(projectId: number, q: ListRunGroupsQuery): Promise<RunFacetsDTO> {
    const db = this.prisma.db;
    const fields = Object.keys(RUN_FACET_LEFT_OUT) as (keyof RunFacetsDTO)[];
    const lists = await Promise.all(
      fields.map((field) =>
        db.testRun.findMany({
          where: projectRunsWhere(projectId, withoutFilters(q, RUN_FACET_LEFT_OUT[field])),
          select: {
            planId: true,
            testerId: true,
            buildId: true,
            plan: { select: { status: true } },
            suite: { select: { id: true, name: true, topic: true } },
          },
        }),
      ),
    );
    return Object.fromEntries(
      fields.map((field, i) => [field, countRunFacet(field, lists[i]!)]),
    ) as unknown as RunFacetsDTO;
  }

  assignees(projectId: number): Promise<UserRef[]> {
    return assignablePeople(this.prisma.db, projectId);
  }

  async get(projectId: number, runId: number): Promise<RunDTO> {
    const { run, plan } = await getRunInProject(this.prisma.db, projectId, runId);
    return this.dto(run, plan);
  }

  /**
   * New run with snapshots of the selected library cases (environment from the suite template). Its
   * unit, with the request it may send, is saved with it or not at all.
   */
  async create(
    ctx: ProjectContext,
    me: AuthUser,
    planId: number,
    input: CreateRunInput,
  ): Promise<RunDTO> {
    const db = this.prisma.db;
    const plan = await getPlanInProject(db, ctx.id, planId);
    assertPlanEditable(plan);
    const suite = await db.suite.findFirst({ where: { id: input.suiteId, projectId: ctx.id } });
    if (!suite) throw unprocessable('BAD_SUITE', 'The suite does not belong to this project');
    await assertNewTester(db, ctx, me, input.testerId);
    await assertBuildForPlan(db, ctx.id, plan, input.buildId);
    const snapshot = await snapshotCases(db, suite, input);
    if (snapshot.length === 0) {
      throw unprocessable('NO_CASES', 'No test cases match the selected filters');
    }
    const environment =
      input.environment.length > 0
        ? input.environment
        : envTemplateOf(suite).map((label) => ({ label, value: '' }));
    try {
      const { run, sent } = await db.$transaction(async (tx) => {
        await lockEditablePlan(tx, plan.id);
        await holdProject(tx, ctx.id);
        const listed = await this.dimensions.canonicalize(tx, ctx.id, environment);
        const r = await tx.testRun.create({
          data: {
            planId: plan.id,
            suiteId: suite.id,
            code: input.code,
            scenario: input.scenario ?? null,
            reportDocNo: input.reportDocNo ?? '',
            environment: envInput(listed),
            testerId: input.testerId ?? null,
            buildId: input.buildId ?? null,
            testedDate: parseDateOnly(input.testedDate) ?? null,
            dueDate: parseDateOnly(input.dueDate) ?? null,
            sortOrder: await nextRunSortOrder(tx, plan.id),
            createdById: me.id,
          },
        });
        await insertRunCases(tx, r.id, snapshot);
        await touchPlan(tx, plan.id);
        await this.activity.log(tx, {
          projectId: ctx.id,
          userId: me.id,
          entityType: 'run',
          entityId: r.id,
          action: 'created',
          summary: `Created run ${r.code} in ${plan.docNo} with ${snapshot.length} cases from ${suite.name}`,
        });
        await markReviewsChanged(tx, {
          projectId: ctx.id,
          planId: plan.id,
          actorId: me.id,
          note: `Run ${r.code} added`,
          runIds: [r.id],
        });
        await notifyUsers(
          tx,
          [
            {
              userId: r.testerId,
              projectId: ctx.id,
              kind: 'assigned',
              message: {
                title: { key: 'run_assigned', vars: { code: r.code, suite: suite.name } },
                body: textMessage(plan.docNo),
              },
              link: `/projects/${ctx.id}/runs/${r.id}`,
            },
          ],
          me.id,
        );
        if (!input.unit) return { run: r, sent: null };
        const owner = { ctx, me, plan, run: r };
        const request = await this.units.saveNew(tx, owner, input.unit);
        // Read again: empty rows of its environment say now what was read.
        return { run: await tx.testRun.findUniqueOrThrow({ where: { id: r.id } }), sent: request };
      }, BULK_TX);
      await this.units.notify(me, sent);
      return await this.dto(run, plan);
    } catch (e) {
      if (isUniqueViolation(e, RUN_CODE_KEY)) throw runCodeTaken(input.code);
      throw e;
    }
  }

  async update(
    ctx: ProjectContext,
    me: AuthUser,
    runId: number,
    input: UpdateRunInput,
  ): Promise<RunDTO> {
    const db = this.prisma.db;
    const { run, plan } = await getRunInProject(db, ctx.id, runId);
    assertPlanEditable(plan);
    await assertBuildForPlan(db, ctx.id, plan, input.buildId);
    try {
      const updated = await db.$transaction(async (tx) => {
        await lockEditablePlan(tx, plan.id);
        // Read under the lock: the run may have been handed back since it was first read.
        const current = await tx.testRun.findUniqueOrThrow({
          where: { id: run.id },
          select: { testerId: true, dueDate: true },
        });
        // The same tester is always fine, so that a run of a former member can still be edited.
        const testerChanges = input.testerId !== undefined && input.testerId !== current.testerId;
        if (testerChanges) {
          if (!decidesForOthers(ctx)) {
            throw forbidden('Only a lead can change the tester of a run', 'ONLY_LEAD_ASSIGNS');
          }
          if (input.testerId) await assertAssignee(tx, ctx.id, input.testerId);
        }
        const environment =
          input.environment !== undefined
            ? envInput(await this.dimensions.canonicalize(tx, ctx.id, input.environment))
            : undefined;
        const r = await tx.testRun.update({
          where: { id: run.id },
          data: {
            ...(input.code !== undefined && { code: input.code }),
            ...(input.scenario !== undefined && { scenario: input.scenario }),
            ...(environment !== undefined && { environment }),
            ...(testerChanges && { testerId: input.testerId }),
            ...(input.buildId !== undefined && { buildId: input.buildId }),
            ...(input.testedDate !== undefined && {
              testedDate: parseDateOnly(input.testedDate),
            }),
            ...(input.dueDate !== undefined && { dueDate: parseDateOnly(input.dueDate) }),
            ...(input.judgement !== undefined && { judgement: input.judgement }),
            ...(input.judgementNote !== undefined && { judgementNote: input.judgementNote }),
            ...(input.remark !== undefined && { remark: input.remark }),
            ...(input.reportDocNo !== undefined && { reportDocNo: input.reportDocNo ?? '' }),
            ...(input.sortOrder !== undefined && { sortOrder: input.sortOrder }),
          },
        });
        await this.activity.log(tx, {
          projectId: ctx.id,
          userId: me.id,
          entityType: 'run',
          entityId: run.id,
          action: 'updated',
          summary: `Updated run ${r.code} in ${plan.docNo}`,
          // Who had the run and when it was due, when the edit changes that.
          data: {
            ...input,
            ...(testerChanges && { from: current.testerId }),
            ...(input.dueDate !== undefined && { fromDueDate: dateOnly(current.dueDate) }),
          },
        });
        await markReviewsChanged(tx, {
          projectId: ctx.id,
          planId: plan.id,
          actorId: me.id,
          note: `Run ${r.code} edited`,
          runIds: [r.id],
        });
        if (testerChanges) {
          await notifyUsers(
            tx,
            [
              {
                userId: r.testerId,
                projectId: ctx.id,
                kind: 'assigned',
                message: {
                  title: { key: 'run_assigned_plain', vars: { code: r.code } },
                  body: textMessage(plan.docNo),
                },
                link: `/projects/${ctx.id}/runs/${r.id}`,
              },
            ],
            me.id,
          );
        }
        return r;
      });
      return await this.dto(updated, plan);
    } catch (e) {
      if (isUniqueViolation(e, RUN_CODE_KEY)) throw runCodeTaken(input.code ?? run.code);
      throw e;
    }
  }

  /** Deletes the run with its run cases, their comments and attachments (files included). */
  async remove(ctx: ProjectContext, me: AuthUser, runId: number): Promise<void> {
    const db = this.prisma.db;
    const { run, plan } = await getRunInProject(db, ctx.id, runId);
    assertPlanEditable(plan);
    const keys = await db.$transaction(async (tx) => {
      await lockEditablePlan(tx, plan.id);
      await holdProject(tx, ctx.id);
      const runCases = await tx.runCase.findMany({
        where: { runId: run.id },
        select: { id: true },
      });
      const removed = await purgeCollab(
        tx,
        'run_case',
        runCases.map((r) => r.id),
      );
      // Before the delete: the run's suite says which reports it belonged to.
      await markReviewsChanged(tx, {
        projectId: ctx.id,
        planId: plan.id,
        actorId: me.id,
        note: `Run ${run.code} deleted`,
        runIds: [run.id],
      });
      await lockSets(tx);
      await keepEvidence(tx, [run.id]);
      await tx.testRun.delete({ where: { id: run.id } });
      await touchPlan(tx, plan.id);
      await this.activity.log(tx, {
        projectId: ctx.id,
        userId: me.id,
        entityType: 'run',
        entityId: run.id,
        action: 'deleted',
        summary: `Deleted run ${run.code} from ${plan.docNo}`,
      });
      return removed;
    }, BULK_TX);
    await this.storage.removeMany(keys);
  }

  /** Same case snapshot (steps included), fresh untested results; of the unit only its class. */
  async duplicate(
    ctx: ProjectContext,
    me: AuthUser,
    runId: number,
    input: DuplicateRunInput,
  ): Promise<RunDTO> {
    const db = this.prisma.db;
    const { run, plan } = await getRunInProject(db, ctx.id, runId);
    assertPlanEditable(plan);
    await assertNewTester(db, ctx, me, input.testerId);
    await assertBuildForPlan(db, ctx.id, plan, input.buildId);
    const testerId =
      input.testerId !== undefined
        ? input.testerId
        : await inheritedTester(db, ctx, me, run.testerId);
    try {
      const created = await db.$transaction(async (tx) => {
        await lockEditablePlan(tx, plan.id);
        await holdProject(tx, ctx.id);
        const listed = await this.dimensions.canonicalize(
          tx,
          ctx.id,
          input.environment ?? envOf(run),
        );
        const r = await tx.testRun.create({
          data: {
            planId: plan.id,
            suiteId: run.suiteId,
            code: input.code,
            scenario: input.scenario !== undefined ? input.scenario : run.scenario,
            reportDocNo:
              input.reportDocNo !== undefined ? (input.reportDocNo ?? '') : run.reportDocNo,
            environment: envInput(listed),
            testerId,
            buildId: input.buildId !== undefined ? input.buildId : run.buildId,
            sortOrder: await nextRunSortOrder(tx, plan.id),
            createdById: me.id,
          },
        });
        await copyRunSnapshot(tx, run.id, r.id);
        await touchPlan(tx, plan.id);
        await this.activity.log(tx, {
          projectId: ctx.id,
          userId: me.id,
          entityType: 'run',
          entityId: r.id,
          action: 'created',
          summary: `Duplicated run ${run.code} as ${r.code} in ${plan.docNo}`,
          data: { sourceRunId: run.id },
        });
        await markReviewsChanged(tx, {
          projectId: ctx.id,
          planId: plan.id,
          actorId: me.id,
          note: `Run ${r.code} added (copy of ${run.code})`,
          runIds: [r.id],
        });
        await this.units.copy(tx, me, run.id, r.id);
        return r;
      }, BULK_TX);
      return await this.dto(created, plan);
    } catch (e) {
      if (isUniqueViolation(e, RUN_CODE_KEY)) throw runCodeTaken(input.code);
      throw e;
    }
  }

  private async dto(run: TestRun, plan: TestPlan): Promise<RunDTO> {
    return (await buildRunDTOs(this.prisma.db, [{ run, plan }]))[0]!;
  }
}
