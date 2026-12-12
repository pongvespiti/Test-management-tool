import { Injectable } from '@nestjs/common';
import {
  buildTopicSummary,
  safeFileName,
  topicKeyOf,
  runsInScope,
  scopesOfRuns,
  type MatrixGroupBy,
  type TopicNotesDTO,
  type TopicNotesInput,
  type TopicRunInput,
  type TopicScope,
  type TopicSummaryDTO,
  type TopicSummaryPartDTO,
  type TopicSummaryQuery,
} from '@tmt/shared';
import type { TestPlan } from '@tmt/database';
import { AppConfig } from '../../config/app-config.js';
import { notFound } from '../../common/errors/app.exception.js';
import type { AuthUser, ProjectContext } from '../../common/types/auth.js';
import { toUserRef } from '../../common/users/user-refs.js';
import { PrismaService, type Db } from '../../prisma/prisma.service.js';
import { ActivityService } from '../activity/activity.service.js';
import { envOf } from './execution.mapper.js';
import { getPlanInProject, lockEditablePlan } from './execution.queries.js';
import { markReviewsChanged } from './review-changes.js';
import { loadReviews } from './reviews.service.js';
import { loadSignBoxes } from '../templates/sign-boxes.js';
import { topicSummaryWorkbook } from './topic-summary-xlsx.js';

interface LoadedPart {
  dto: TopicSummaryPartDTO;
  scopes: TopicScope[];
  envLabels: string[];
}

const topicNotFound = () => notFound('Topic', 'TOPIC_NOT_FOUND');

/** Loads the runs of a plan with their suite, build and run cases and builds one report part. */
async function loadPart(
  db: Db,
  plan: TestPlan,
  topic: string,
  columns: MatrixGroupBy,
  groupBy: string | null,
): Promise<LoadedPart> {
  const runs = await db.testRun.findMany({
    where: { planId: plan.id },
    select: {
      id: true,
      code: true,
      scenario: true,
      sortOrder: true,
      environment: true,
      build: { select: { name: true } },
      suite: { select: { id: true, name: true, topic: true, sortOrder: true } },
    },
    orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
  });
  const inputs: TopicRunInput[] = runs.map((r) => ({
    id: r.id,
    code: r.code,
    scenario: r.scenario,
    sortOrder: r.sortOrder,
    environment: envOf(r),
    build: r.build?.name ?? null,
    suite: r.suite,
  }));
  const mine = runsInScope(inputs, topic);
  const runCases =
    mine.length === 0
      ? []
      : await db.runCase.findMany({
          where: { runId: { in: mine.map((r) => r.id) } },
          select: {
            runId: true,
            summaryGroup: true,
            sectionPath: true,
            caseType: true,
            status: true,
            sortOrder: true,
          },
          orderBy: [{ runId: 'asc' }, { sortOrder: 'asc' }, { id: 'asc' }],
        });
  const part = buildTopicSummary(
    topic,
    mine,
    runCases.map((rc) => ({ ...rc, sectionPath: rc.sectionPath ?? [] })),
    columns,
    groupBy,
  );
  const release = plan.releaseId
    ? await db.release.findUnique({
        where: { id: plan.releaseId },
        select: { id: true, name: true },
      })
    : null;
  const envLabels = new Map<string, string>();
  for (const r of mine) {
    for (const e of r.environment) {
      if (e.value && !envLabels.has(e.label.toLowerCase()))
        envLabels.set(e.label.toLowerCase(), e.label);
    }
  }
  return {
    dto: {
      ...part,
      plan: { id: plan.id, docNo: plan.docNo, title: plan.title, release },
    },
    scopes: scopesOfRuns(inputs),
    envLabels: [...envLabels.values()],
  };
}

const EMPTY_NOTES: TopicNotesDTO = {
  docNo: '',
  devices: '',
  pic: '',
  result: '',
  planRemark: '',
  purpose: '',
  method: '',
  criteria: '',
  scope: '',
  remarks: '',
  copiedFrom: null,
  updatedAt: null,
  updatedBy: null,
};

/**
 * Report texts of topics of a plan, by topic key: the texts saved for this plan, else the latest
 * ones saved for the same topic in another plan (without its document number, which belongs to
 * that plan's report).
 */
export async function loadTopicNotes(
  db: Db,
  projectId: number,
  planId: number,
  topics: readonly string[],
): Promise<Map<string, TopicNotesDTO>> {
  const keys = [...new Set(topics.map(topicKeyOf))];
  const rows =
    keys.length === 0
      ? []
      : await db.topicReportNote.findMany({
          where: { projectId, topicKey: { in: keys } },
          orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
          include: {
            updatedBy: { select: { id: true, username: true, displayName: true } },
            plan: { select: { id: true, docNo: true, title: true } },
          },
        });
  const out = new Map<string, TopicNotesDTO>();
  for (const key of keys) {
    const own = rows.find((r) => r.topicKey === key && r.planId === planId);
    const row = own ?? rows.find((r) => r.topicKey === key);
    out.set(
      key,
      row
        ? {
            docNo: own ? row.docNo : '',
            devices: own ? row.devices : '',
            pic: own ? row.pic : '',
            result: own ? row.result : '',
            planRemark: own ? row.planRemark : '',
            purpose: row.purpose,
            method: row.method,
            criteria: row.criteria,
            scope: row.scope,
            remarks: row.remarks,
            copiedFrom: own
              ? null
              : { planId: row.plan.id, docNo: row.plan.docNo, title: row.plan.title },
            updatedAt: own ? row.updatedAt.toISOString() : null,
            updatedBy: own && row.updatedBy ? toUserRef(row.updatedBy) : null,
          }
        : { ...EMPTY_NOTES },
    );
  }
  return out;
}

/** The topic summary report of a plan (JSON page and Excel), and its texts. */
@Injectable()
export class TopicSummaryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: AppConfig,
    private readonly activity: ActivityService,
  ) {}

  async report(
    ctx: ProjectContext,
    planId: number,
    q: TopicSummaryQuery,
  ): Promise<TopicSummaryDTO> {
    const db = this.prisma.db;
    const plan = await getPlanInProject(db, ctx.id, planId);
    let current = await loadPart(db, plan, q.topic ?? '', q.columns, q.groupBy);
    const key = topicKeyOf(q.topic ?? current.scopes[0]?.value ?? '');
    const topic = current.scopes.find((t) => topicKeyOf(t.value) === key)?.value;
    if (topic && q.topic === undefined)
      current = await loadPart(db, plan, topic, q.columns, q.groupBy);
    if (!topic) throw topicNotFound();
    let reference: TopicSummaryPartDTO | null = null;
    if (q.refPlanId !== undefined) {
      const refPlan = await getPlanInProject(db, ctx.id, q.refPlanId);
      reference = (await loadPart(db, refPlan, topic, q.columns, q.groupBy)).dto;
    }
    return {
      topic,
      scopes: current.scopes,
      columns: q.columns,
      groupBy: q.groupBy,
      groupByOptions: current.envLabels,
      project: { id: ctx.id, key: ctx.key, name: ctx.name },
      current: current.dto,
      reference,
      notes: await this.notesOf(ctx.id, plan.id, topic),
      review: (await loadReviews(db, plan.id, [topic]))[0]!,
      generatedAt: new Date().toISOString(),
    };
  }

  async workbook(
    ctx: ProjectContext,
    planId: number,
    q: TopicSummaryQuery,
  ): Promise<{ fileName: string; buffer: Buffer }> {
    const data = await this.report(ctx, planId, q);
    return {
      fileName: `${safeFileName(`${data.current.plan.docNo} ${data.topic} summary`)}.xlsx`,
      buffer: await topicSummaryWorkbook(
        data,
        this.config.reportTimezone,
        await loadSignBoxes(
          this.prisma.db,
          planId,
          data.topic,
          q.blank ?? false,
          this.config.reportTimezone,
        ),
      ),
    };
  }

  private async notesOf(projectId: number, planId: number, topic: string): Promise<TopicNotesDTO> {
    const notes = await loadTopicNotes(this.prisma.db, projectId, planId, [topic]);
    return notes.get(topicKeyOf(topic))!;
  }

  async saveNotes(
    ctx: ProjectContext,
    me: AuthUser,
    planId: number,
    input: TopicNotesInput,
  ): Promise<TopicNotesDTO> {
    const db = this.prisma.db;
    const plan = await getPlanInProject(db, ctx.id, planId);
    const runs = await db.testRun.findMany({
      where: { planId: plan.id },
      select: { suite: { select: { id: true, name: true, topic: true, sortOrder: true } } },
    });
    const topicKey = topicKeyOf(input.topic);
    const topic = scopesOfRuns(runs).find((t) => topicKeyOf(t.value) === topicKey)?.value;
    if (!topic) throw topicNotFound();
    // Fields left out keep what the report shows now (its own values, or the ones offered
    // from an earlier plan), so editing one row of the test plan does not drop the texts.
    const current = await this.notesOf(ctx.id, plan.id, topic);
    const texts = {
      docNo: input.docNo ?? current.docNo,
      purpose: input.purpose ?? current.purpose,
      method: input.method ?? current.method,
      criteria: input.criteria ?? current.criteria,
      scope: input.scope ?? current.scope,
      remarks: input.remarks ?? current.remarks,
      devices: input.devices ?? current.devices,
      pic: input.pic ?? current.pic,
      result: input.result ?? current.result,
      planRemark: input.planRemark ?? current.planRemark,
    };
    await db.$transaction(async (tx) => {
      await lockEditablePlan(tx, plan.id);
      await tx.topicReportNote.upsert({
        where: { planId_topicKey: { planId: plan.id, topicKey } },
        create: {
          projectId: ctx.id,
          planId: plan.id,
          topic,
          topicKey,
          updatedById: me.id,
          ...texts,
        },
        update: { topic, updatedById: me.id, ...texts },
      });
      await this.activity.log(tx, {
        projectId: ctx.id,
        userId: me.id,
        entityType: 'plan',
        entityId: plan.id,
        action: 'updated',
        summary: `Updated the ${topic} summary texts of test plan ${plan.docNo}`,
      });
      await markReviewsChanged(tx, {
        projectId: ctx.id,
        planId: plan.id,
        actorId: me.id,
        note: `Texts of ${topic} edited`,
        topics: [topic],
      });
    });
    return this.notesOf(ctx.id, plan.id, topic);
  }
}
