import { Injectable } from '@nestjs/common';
import { Prisma, type TestPlan } from '@tmt/database';
import type {
  CreateTestPlanRowInput,
  DeviceTable,
  PrintSetup,
  MoveInput,
  TestPlanDocDTO,
  TestPlanTopicInput,
  UpdateTestPlanRowInput,
} from '@tmt/shared';
import { conflict, forbidden, notFound } from '../../common/errors/app.exception.js';
import type { AuthUser, ProjectContext } from '../../common/types/auth.js';
import { AppConfig } from '../../config/app-config.js';
import { PrismaService, type Db } from '../../prisma/prisma.service.js';
import { ActivityService } from '../activity/activity.service.js';
import { getPlanInProject, lockEditablePlan } from '../execution/execution.queries.js';
import { markReviewsChanged } from '../execution/review-changes.js';
import { StorageService } from '../storage/storage.service.js';
import { buildPlanReportData } from '../templates/report-data.js';
import { loadTestPlan } from './test-plan.queries.js';

const PICTURE_TYPES = ['plan_row_env', 'plan_row_device'] as const;
const topicNotFound = () => notFound('Test plan topic', 'TEST_PLAN_TOPIC_NOT_FOUND');
const rowNotFound = () => notFound('Test plan row', 'TEST_PLAN_ROW_NOT_FOUND');

/**
 * A plan's own test plan table: created on first open from the runs (one topic per suite topic,
 * one row per suite, with the texts typed before), then edited freely; or copied from another step.
 */
@Injectable()
export class TestPlanService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activity: ActivityService,
    private readonly storage: StorageService,
    private readonly config: AppConfig,
  ) {}

  async get(ctx: ProjectContext, planId: number): Promise<TestPlanDocDTO> {
    const db = this.prisma.db;
    const plan = await getPlanInProject(db, ctx.id, planId);
    if ((await db.testPlanTopic.count({ where: { planId: plan.id } })) === 0) {
      await this.convert(ctx, plan);
    }
    return loadTestPlan(db, plan, { suites: true });
  }

  /**
   * Page setup of the printout and Excel export: presentation only, so it does not clear signatures
   * and may change on completed plans. Breaks before rows of other plans are dropped.
   */
  async savePrintSetup(
    ctx: ProjectContext,
    planId: number,
    input: PrintSetup,
  ): Promise<PrintSetup> {
    const db = this.prisma.db;
    const plan = await getPlanInProject(db, ctx.id, planId);
    const rows = await db.testPlanRow.findMany({
      where: { planId: plan.id, id: { in: input.breaks } },
      select: { id: true },
    });
    const own = new Set(rows.map((r) => r.id));
    const setup: PrintSetup = {
      ...input,
      breaks: [...new Set(input.breaks)].filter((id) => own.has(id)),
    };
    await db.testPlan.update({
      where: { id: plan.id },
      data: { printSetup: setup as unknown as Prisma.InputJsonValue },
    });
    return setup;
  }

  /** Fills an empty table from the rows the plan showed so far (also on completed plans). */
  private async convert(ctx: ProjectContext, plan: TestPlan): Promise<void> {
    const db = this.prisma.db;
    const seed = (
      await buildPlanReportData(db, {
        project: { name: ctx.name, key: ctx.key },
        plan,
        timezone: this.config.reportTimezone,
      })
    ).testPlanRows;
    if (seed.length === 0) return;
    await db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM test_plans WHERE id = ${plan.id} FOR UPDATE`;
      // Two first opens at once: the second one finds the table filled.
      if ((await tx.testPlanTopic.count({ where: { planId: plan.id } })) > 0) return;
      const topicIds = new Map<string, number>();
      let order = 0;
      for (const s of seed) {
        let topicId = topicIds.get(s.topicAll);
        if (topicId === undefined) {
          topicId = (
            await tx.testPlanTopic.create({
              data: { planId: plan.id, name: s.topicAll, sortOrder: topicIds.size + 1 },
            })
          ).id;
          topicIds.set(s.topicAll, topicId);
        }
        order += 1;
        await tx.testPlanRow.create({
          data: {
            topicId,
            planId: plan.id,
            sortOrder: order,
            subTopic: s.subTopic,
            purpose: s.shown.purpose,
            category: s.shown.category,
            device: s.notes.devices,
            pic: s.notes.pic,
            result: s.notes.result,
            remark: s.notes.planRemark,
            suiteIds: s.suiteIds,
          },
        });
      }
    });
  }

  // ---------------------------------------------------------------- topics

  async addTopic(ctx: ProjectContext, me: AuthUser, planId: number, input: TestPlanTopicInput) {
    return this.edit(ctx, me, planId, `Added topic ${input.name}`, async (tx, plan) => {
      const last = await tx.testPlanTopic.aggregate({
        where: { planId: plan.id },
        _max: { sortOrder: true },
      });
      const topic = await tx.testPlanTopic.create({
        data: { planId: plan.id, name: input.name, sortOrder: (last._max.sortOrder ?? 0) + 1 },
      });
      // A topic starts with one sub-topic to type into.
      await tx.testPlanRow.create({
        data: {
          topicId: topic.id,
          planId: plan.id,
          sortOrder: 1,
          subTopic: 'New sub-topic',
          updatedById: me.id,
        },
      });
    });
  }

  async renameTopic(
    ctx: ProjectContext,
    me: AuthUser,
    planId: number,
    topicId: number,
    input: TestPlanTopicInput,
  ) {
    return this.edit(ctx, me, planId, `Renamed a topic to ${input.name}`, async (tx, plan) => {
      await this.topicOf(tx, plan.id, topicId);
      await tx.testPlanTopic.update({ where: { id: topicId }, data: { name: input.name } });
    });
  }

  async deleteTopic(ctx: ProjectContext, me: AuthUser, planId: number, topicId: number) {
    const keys: string[] = [];
    const out = await this.edit(ctx, me, planId, 'Deleted a topic', async (tx, plan) => {
      const topic = await this.topicOf(tx, plan.id, topicId);
      const rows = await tx.testPlanRow.findMany({ where: { topicId }, select: { id: true } });
      keys.push(
        ...(await this.purgePictures(
          tx,
          rows.map((r) => r.id),
        )),
      );
      await tx.testPlanTopic.delete({ where: { id: topic.id } });
    });
    await this.storage.removeMany(keys);
    return out;
  }

  async moveTopic(
    ctx: ProjectContext,
    me: AuthUser,
    planId: number,
    topicId: number,
    input: MoveInput,
  ) {
    return this.edit(ctx, me, planId, 'Moved a topic', async (tx, plan) => {
      await this.topicOf(tx, plan.id, topicId);
      const topics = await tx.testPlanTopic.findMany({
        where: { planId: plan.id },
        orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
        select: { id: true },
      });
      const ids = topics.map((t) => t.id);
      const i = ids.indexOf(topicId);
      const j = input.direction === 'up' ? i - 1 : i + 1;
      if (j < 0 || j >= ids.length) return;
      [ids[i], ids[j]] = [ids[j]!, ids[i]!];
      await renumber(tx, 'topic', ids);
    });
  }

  // ---------------------------------------------------------------- rows

  async addRow(ctx: ProjectContext, me: AuthUser, planId: number, input: CreateTestPlanRowInput) {
    return this.edit(ctx, me, planId, 'Added a sub-topic', async (tx, plan) => {
      await this.topicOf(tx, plan.id, input.topicId);
      const last = await tx.testPlanRow.aggregate({
        where: { topicId: input.topicId },
        _max: { sortOrder: true },
      });
      await tx.testPlanRow.create({
        data: {
          topicId: input.topicId,
          planId: plan.id,
          sortOrder: (last._max.sortOrder ?? 0) + 1,
          subTopic: input.subTopic ?? 'New sub-topic',
          updatedById: me.id,
        },
      });
    });
  }

  async updateRow(
    ctx: ProjectContext,
    me: AuthUser,
    planId: number,
    rowId: number,
    input: UpdateTestPlanRowInput,
  ) {
    return this.edit(ctx, me, planId, null, async (tx, plan) => {
      const row = await this.rowOf(tx, plan.id, rowId);
      if (input.suiteIds) {
        const known = await tx.suite.count({
          where: { id: { in: input.suiteIds }, projectId: ctx.id },
        });
        if (known !== new Set(input.suiteIds).size) throw notFound('Suite', 'SUITE_NOT_FOUND');
      }
      const { deviceTable, ...fields } = input;
      await tx.testPlanRow.update({
        where: { id: row.id },
        data: {
          ...fields,
          ...(input.suiteIds && { suiteIds: [...new Set(input.suiteIds)] }),
          ...(deviceTable !== undefined && tableChange(deviceTable, me.id)),
          updatedById: me.id,
          // An edited row needs to be reviewed again.
          leadReviewedById: null,
          leadReviewedAt: null,
          managerReviewedById: null,
          managerReviewedAt: null,
        },
      });
      return `Edited ${row.subTopic}`;
    });
  }

  /**
   * The caller's own "reviewed" mark on a row: leads (and admins) set the lead mark, managers the
   * manager mark. Marks do not clear signatures and are allowed on completed plans.
   */
  async markRow(ctx: ProjectContext, me: AuthUser, planId: number, rowId: number, on: boolean) {
    const db = this.prisma.db;
    const plan = await getPlanInProject(db, ctx.id, planId);
    const row = await this.rowOf(db, plan.id, rowId);
    const asManager = ctx.role === 'manager';
    if (!asManager && ctx.role !== 'lead')
      throw forbidden('Only a lead or a manager marks rows as reviewed');
    const by = on ? me.id : null;
    const at = on ? new Date() : null;
    await db.testPlanRow.update({
      where: { id: row.id },
      data: asManager
        ? { managerReviewedById: by, managerReviewedAt: at }
        : { leadReviewedById: by, leadReviewedAt: at },
    });
    return loadTestPlan(db, plan, { suites: true });
  }

  async deleteRow(ctx: ProjectContext, me: AuthUser, planId: number, rowId: number) {
    const keys: string[] = [];
    const out = await this.edit(ctx, me, planId, null, async (tx, plan) => {
      const row = await this.rowOf(tx, plan.id, rowId);
      keys.push(...(await this.purgePictures(tx, [row.id])));
      await tx.testPlanRow.delete({ where: { id: row.id } });
      return `Deleted ${row.subTopic}`;
    });
    await this.storage.removeMany(keys);
    return out;
  }

  /** Up / down inside the topic; past the edge it moves to the end / start of the next topic. */
  async moveRow(
    ctx: ProjectContext,
    me: AuthUser,
    planId: number,
    rowId: number,
    input: MoveInput,
  ) {
    return this.edit(ctx, me, planId, 'Moved a sub-topic', async (tx, plan) => {
      const row = await this.rowOf(tx, plan.id, rowId);
      const topics = await tx.testPlanTopic.findMany({
        where: { planId: plan.id },
        orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
        include: { rows: { orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }], select: { id: true } } },
      });
      const ti = topics.findIndex((t) => t.id === row.topicId);
      const ids = topics[ti]!.rows.map((r) => r.id);
      const i = ids.indexOf(row.id);
      const j = input.direction === 'up' ? i - 1 : i + 1;
      if (j >= 0 && j < ids.length) {
        [ids[i], ids[j]] = [ids[j]!, ids[i]!];
        await renumber(tx, 'row', ids);
        return;
      }
      const target = topics[input.direction === 'up' ? ti - 1 : ti + 1];
      if (!target) return;
      const targetIds = target.rows.map((r) => r.id);
      if (input.direction === 'up') targetIds.push(row.id);
      else targetIds.unshift(row.id);
      await tx.testPlanRow.update({ where: { id: row.id }, data: { topicId: target.id } });
      await renumber(tx, 'row', targetIds);
      await renumber(
        tx,
        'row',
        ids.filter((id) => id !== row.id),
      );
    });
  }

  // ---------------------------------------------------------------- copy

  /**
   * Replaces a table nobody has edited yet (empty, or only filled from the runs) with a copy of
   * another plan's table: texts, links, grey rows and pictures; Result is left empty.
   */
  async copy(ctx: ProjectContext, me: AuthUser, planId: number, fromPlanId: number) {
    const db = this.prisma.db;
    const from = await getPlanInProject(db, ctx.id, fromPlanId);
    const source = await db.testPlanTopic.findMany({
      where: { planId: from.id },
      orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
      include: { rows: { orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }] } },
    });
    const pictures = await db.attachment.findMany({
      where: {
        entityType: { in: [...PICTURE_TYPES] },
        entityId: { in: source.flatMap((t) => t.rows.map((r) => r.id)) },
      },
      orderBy: { createdAt: 'asc' },
    });
    // Picture files are copied (each table owns its files).
    const stored = new Map<string, { storageKey: string; sha256: string; sizeBytes: number }>();
    for (const p of pictures) {
      if (!(await this.storage.exists(p.storageKey))) continue;
      stored.set(p.id, await this.storage.saveBuffer(await this.storage.readBuffer(p.storageKey)));
    }
    let removed: string[] = [];
    try {
      const out = await this.edit(
        ctx,
        me,
        planId,
        `Copied the test plan of ${from.docNo}`,
        async (tx, plan) => {
          if (from.id === plan.id)
            throw conflict('TEST_PLAN_NOT_EMPTY', 'A plan cannot copy itself');
          const edited = await tx.testPlanRow.count({
            where: { planId: plan.id, updatedById: { not: null } },
          });
          if (edited > 0) {
            throw conflict(
              'TEST_PLAN_NOT_EMPTY',
              'This test plan was already edited — copy only into a new or untouched one',
            );
          }
          const oldRows = await tx.testPlanRow.findMany({
            where: { planId: plan.id },
            select: { id: true },
          });
          removed = await this.purgePictures(
            tx,
            oldRows.map((r) => r.id),
          );
          await tx.testPlanTopic.deleteMany({ where: { planId: plan.id } });
          for (const t of source) {
            const topic = await tx.testPlanTopic.create({
              data: { planId: plan.id, name: t.name, sortOrder: t.sortOrder },
            });
            for (const r of t.rows) {
              const row = await tx.testPlanRow.create({
                data: {
                  topicId: topic.id,
                  planId: plan.id,
                  sortOrder: r.sortOrder,
                  subTopic: r.subTopic,
                  purpose: r.purpose,
                  category: r.category,
                  environment: r.environment,
                  device: r.device,
                  ...(r.deviceTable !== null && {
                    deviceTable: r.deviceTable as Prisma.InputJsonValue,
                    deviceTableById: me.id,
                    deviceTableAt: new Date(),
                  }),
                  pic: r.pic,
                  result: '',
                  docNo: r.docNo,
                  remark: r.remark,
                  notTested: r.notTested,
                  suiteIds: r.suiteIds,
                  updatedById: me.id,
                },
              });
              for (const p of pictures.filter((x) => x.entityId === r.id)) {
                const file = stored.get(p.id);
                if (!file) continue;
                await tx.attachment.create({
                  data: {
                    projectId: ctx.id,
                    entityType: p.entityType,
                    entityId: row.id,
                    fileName: p.fileName,
                    mimeType: p.mimeType,
                    sizeBytes: file.sizeBytes,
                    sha256: file.sha256,
                    storageKey: file.storageKey,
                    createdById: me.id,
                  },
                });
              }
            }
          }
        },
      );
      await this.storage.removeMany(removed);
      return out;
    } catch (e) {
      await this.storage.removeMany([...stored.values()].map((f) => f.storageKey));
      throw e;
    }
  }

  // ---------------------------------------------------------------- helpers

  /**
   * One edit of the table: plan locked (409 PLAN_LOCKED when completed), activity entry, and the
   * test plan document goes back to review if it was approved. `work` may return the summary.
   */
  private async edit(
    ctx: ProjectContext,
    me: AuthUser,
    planId: number,
    summary: string | null,
    work: (tx: Db, plan: TestPlan) => Promise<string | void>,
  ): Promise<TestPlanDocDTO> {
    const db = this.prisma.db;
    const plan = await getPlanInProject(db, ctx.id, planId);
    await db.$transaction(async (tx) => {
      await lockEditablePlan(tx, plan.id);
      const text = (await work(tx, plan)) || summary || 'Edited the test plan';
      await this.activity.log(tx, {
        projectId: ctx.id,
        userId: me.id,
        entityType: 'plan',
        entityId: plan.id,
        action: 'test_plan_edited',
        summary: `${text} (test plan ${plan.docNo})`,
      });
      await markReviewsChanged(tx, {
        projectId: ctx.id,
        planId: plan.id,
        actorId: me.id,
        note: `Test plan: ${text}`,
      });
    });
    return loadTestPlan(db, plan, { suites: true });
  }

  private async topicOf(tx: Db, planId: number, topicId: number) {
    const topic = await tx.testPlanTopic.findFirst({ where: { id: topicId, planId } });
    if (!topic) throw topicNotFound();
    return topic;
  }

  private async rowOf(tx: Db, planId: number, rowId: number) {
    const row = await tx.testPlanRow.findFirst({ where: { id: rowId, planId } });
    if (!row) throw rowNotFound();
    return row;
  }

  private async purgePictures(tx: Db, rowIds: number[]): Promise<string[]> {
    if (rowIds.length === 0) return [];
    const where = { entityType: { in: [...PICTURE_TYPES] }, entityId: { in: rowIds } };
    const files = await tx.attachment.findMany({ where, select: { storageKey: true } });
    await tx.attachment.deleteMany({ where });
    return files.map((f) => f.storageKey);
  }
}

/** Gives the listed topics / rows the sort orders 1, 2, 3 … in that order. */
/** Saving a table replaces the typed text; null goes back to the values from the runs. */
function tableChange(table: DeviceTable | null, userId: number) {
  return table === null
    ? { deviceTable: Prisma.DbNull, deviceTableById: null, deviceTableAt: null }
    : {
        deviceTable: table as unknown as Prisma.InputJsonValue,
        device: '',
        deviceTableById: userId,
        deviceTableAt: new Date(),
      };
}

async function renumber(tx: Db, kind: 'topic' | 'row', ids: number[]): Promise<void> {
  for (const [i, id] of ids.entries()) {
    if (kind === 'topic')
      await tx.testPlanTopic.update({ where: { id }, data: { sortOrder: i + 1 } });
    else await tx.testPlanRow.update({ where: { id }, data: { sortOrder: i + 1 } });
  }
}
