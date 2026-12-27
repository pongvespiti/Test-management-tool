import { textMessage } from '@tmt/shared';
import { Injectable } from '@nestjs/common';
import {
  DEFECT_STATUS_LABELS,
  DEFECT_TRANSITIONS,
  defectKey,
  type CreateDefectInput,
  type DefectDTO,
  type DefectFacetsDTO,
  type DefectFacetsQuery,
  type DefectListItem,
  type ListDefectsQuery,
  type Paged,
  type TransitionDefectInput,
  type UpdateDefectInput,
} from '@tmt/shared';
import { conflict, notFound, unprocessable } from '../../common/errors/app.exception.js';
import { paged, pageWindow } from '../../common/http/pagination.js';
import type { AuthUser, ProjectContext } from '../../common/types/auth.js';
import { assertActiveUser } from '../../common/users/user-refs.js';
import { PrismaService, type Db } from '../../prisma/prisma.service.js';
import { ActivityService } from '../activity/activity.service.js';
import { purgeCollab } from '../collab/attachments.queries.js';
import { assertReleaseInProject, getRunCaseInProject } from '../execution/execution.queries.js';
import { StorageService } from '../storage/storage.service.js';
import {
  assigneeForTeam,
  defectListWhere,
  defectOrderBy,
  newDefectData,
  statusAfterAssignee,
  transitionPatch,
  type StuckRule,
} from './defect-rules.js';
import {
  countDefectFacet,
  DEFECT_FACET_LEFT_OUT,
  DEFECT_STUCK_LEFT_OUT,
  type DefectFacetField,
} from './defect-facets.js';
import { withoutFilters } from '../../common/lists/facets.js';
import {
  assertBuildsInProject,
  buildDefectDTO,
  buildDefectListItems,
  getDefectInProject,
} from './defects.queries.js';
import { notifyUsers } from '../notifications/notify.js';
import { loadCopySources, planCopies, type PlannedCopy } from './defect-attachment-copy.js';
import { assertTeamInProject } from '../defect-teams/defect-teams.queries.js';

/**
 * Reserves the next defect number of the project (atomic increment of `next_defect_seq`).
 * Plain SQL keeps `projects.updated_at` untouched as in API v1 — Prisma's `@updatedAt` would
 * stamp the project on every reported defect.
 */
export async function allocateDefectSeq(tx: Db, projectId: number): Promise<number> {
  const [row] = await tx.$queryRaw<{ seq: number }[]>`
    UPDATE projects SET next_defect_seq = next_defect_seq + 1
    WHERE id = ${projectId}
    RETURNING next_defect_seq - 1 AS seq`;
  if (!row) throw notFound('Project', 'PROJECT_NOT_FOUND');
  return Number(row.seq);
}

/** Defects: list, report (optionally from a run case), edit, workflow, result links, delete. */
@Injectable()
export class DefectsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activity: ActivityService,
    private readonly storage: StorageService,
  ) {}

  /** One page of the project's defects, most recently changed first unless `sort` says else. */
  async list(projectId: number, q: ListDefectsQuery): Promise<Paged<DefectListItem>> {
    const db = this.prisma.db;
    const where = defectListWhere(projectId, q, await this.stuckRule(projectId));
    const total = await db.defect.count({ where });
    const rows = await db.defect.findMany({
      where,
      orderBy: defectOrderBy(q.sort),
      ...pageWindow(q.page, q.pageSize),
    });
    return paged(await buildDefectListItems(db, rows), total, q.page, q.pageSize);
  }

  /** How many defects each value of each filter menu matches, that menu's own filter left out. */
  async facets(projectId: number, q: DefectFacetsQuery): Promise<DefectFacetsDTO> {
    const db = this.prisma.db;
    const rule = await this.stuckRule(projectId);
    const fields = Object.keys(DEFECT_FACET_LEFT_OUT) as DefectFacetField[];
    const stuckWhere = { ...withoutFilters(q, DEFECT_STUCK_LEFT_OUT), stuck: true };
    const [stuck, lists] = await Promise.all([
      db.defect.count({ where: defectListWhere(projectId, stuckWhere, rule) }),
      Promise.all(
        fields.map((field) =>
          db.defect.findMany({
            where: defectListWhere(
              projectId,
              withoutFilters(q, DEFECT_FACET_LEFT_OUT[field]),
              rule,
            ),
            select: {
              status: true,
              severity: true,
              priority: true,
              releaseId: true,
              assigneeId: true,
              fixingTeamId: true,
              foundInBuildId: true,
              fixedInBuildId: true,
            },
          }),
        ),
      ),
    ]);
    const counts = Object.fromEntries(
      fields.map((field, i) => [field, countDefectFacet(field, lists[i]!)]),
    ) as Record<DefectFacetField, DefectFacetsDTO['status']>;
    return { ...counts, stuck };
  }

  /** The project's "stuck after N days" setting, with the current time. */
  private async stuckRule(projectId: number): Promise<StuckRule> {
    const project = await this.prisma.db.project.findUnique({
      where: { id: projectId },
      select: { defectStuckDays: true },
    });
    if (!project) throw notFound('Project', 'PROJECT_NOT_FOUND');
    return { stuckDays: project.defectStuckDays, now: new Date() };
  }

  async get(projectId: number, defectId: number): Promise<DefectDTO> {
    const db = this.prisma.db;
    return buildDefectDTO(db, await getDefectInProject(db, projectId, defectId));
  }

  /** Reports a defect; with `runCaseId` it is prefilled from and linked to that result. */
  async create(ctx: ProjectContext, me: AuthUser, body: CreateDefectInput): Promise<DefectDTO> {
    const db = this.prisma.db;
    // Sending the defect to a team assigns the team's lead (unless an assignee was chosen).
    const team = await assertTeamInProject(db, ctx.id, body.fixingTeamId);
    const assigneeId = assigneeForTeam(body.assigneeId, team);
    await assertActiveUser(db, assigneeId);
    await assertReleaseInProject(db, ctx.id, body.releaseId);
    await assertBuildsInProject(db, ctx.id, [body.foundInBuildId, body.fixedInBuildId]);
    const source = body.runCaseId ? await getRunCaseInProject(db, ctx.id, body.runCaseId) : null;
    if (source && body.stepIndex !== undefined) {
      const stepCount = Array.isArray(source.rc.steps) ? source.rc.steps.length : 0;
      if (body.stepIndex >= stepCount) {
        throw unprocessable('BAD_STEP', `The run case has no step ${body.stepIndex + 1}`);
      }
    }
    const copies = source
      ? planCopies(
          await loadCopySources(db, ctx.id, source.rc, body.copyAttachmentIds ?? []),
          body.stepIndex,
        )
      : [];
    // Each copy gets its own stored file; they are removed again if the defect is not saved.
    const copiedKeys: string[] = [];
    try {
      const stored: { copy: PlannedCopy; storageKey: string }[] = [];
      for (const copy of copies) {
        if (!(await this.storage.exists(copy.source.storageKey))) {
          throw unprocessable(
            'FILE_MISSING',
            `The stored file ${copy.source.fileName} is missing and cannot be copied`,
          );
        }
        const storageKey = await this.storage.copy(copy.source.storageKey);
        copiedKeys.push(storageKey);
        stored.push({ copy, storageKey });
      }
      const created = await db.$transaction(async (tx) => {
        const seq = await allocateDefectSeq(tx, ctx.id);
        const d = await tx.defect.create({
          data: newDefectData(ctx.id, seq, me.id, { ...body, assigneeId }, source),
        });
        if (source) {
          await tx.defectLink.create({
            data: {
              defectId: d.id,
              runCaseId: source.rc.id,
              testCaseId: source.rc.testCaseId,
              sourceStepIndex: body.stepIndex ?? null,
            },
          });
        }
        if (stored.length > 0) {
          // Staggered times keep the order the tester ticked the files in (lists sort by time).
          const start = Date.now();
          await tx.attachment.createMany({
            data: stored.map(({ copy: { source: a, role }, storageKey }, i) => ({
              createdAt: new Date(start + i),
              projectId: ctx.id,
              entityType: 'defect' as const,
              entityId: d.id,
              role,
              fileName: a.fileName,
              mimeType: a.mimeType,
              sizeBytes: a.sizeBytes,
              sha256: a.sha256,
              storageKey,
              createdById: me.id,
              originalById: a.originalById ?? a.createdById,
            })),
          });
        }
        const origin = source ? ` from ${source.rc.displayId} in run ${source.run.code}` : '';
        await this.activity.log(tx, {
          projectId: ctx.id,
          userId: me.id,
          entityType: 'defect',
          entityId: d.id,
          action: 'created',
          summary: `Reported ${defectKey(seq)} ${d.title}${origin}`,
        });
        if (stored.length > 0) {
          await this.activity.log(tx, {
            projectId: ctx.id,
            userId: me.id,
            entityType: 'defect',
            entityId: d.id,
            action: 'attachment_added',
            summary: `Copied ${stored.length} file${stored.length === 1 ? '' : 's'} into ${defectKey(seq)}`,
          });
        }
        return d;
      });
      return buildDefectDTO(db, created);
    } catch (e) {
      await this.storage.removeMany(copiedKeys);
      throw e;
    }
  }

  /** Changes the fields present in the body (PATCH semantics). */
  async update(
    ctx: ProjectContext,
    me: AuthUser,
    defectId: number,
    body: UpdateDefectInput,
  ): Promise<DefectDTO> {
    const db = this.prisma.db;
    const d = await getDefectInProject(db, ctx.id, defectId);
    const team = await assertTeamInProject(db, ctx.id, body.fixingTeamId);
    const assigneeId = assigneeForTeam(body.assigneeId, team);
    await assertActiveUser(db, assigneeId);
    await assertReleaseInProject(db, ctx.id, body.releaseId);
    await assertBuildsInProject(db, ctx.id, [body.foundInBuildId, body.fixedInBuildId]);
    // Setting or clearing the assignee moves a New/Open defect to Assigned and back.
    const status = statusAfterAssignee(d.status, assigneeId);
    const changes = assigneeId === undefined ? body : { ...body, assigneeId };
    const updated = await db.$transaction(async (tx) => {
      const now = new Date();
      const u = await tx.defect.update({
        where: { id: d.id },
        data: {
          ...changes,
          updatedAt: now,
          ...(status !== d.status ? { status, ...transitionPatch(status, now) } : {}),
        },
      });
      await this.activity.log(tx, {
        projectId: ctx.id,
        userId: me.id,
        entityType: 'defect',
        entityId: d.id,
        action: 'updated',
        summary:
          status === d.status
            ? `Updated ${defectKey(d.seq)} ${u.title}`
            : `Updated ${defectKey(d.seq)} ${u.title} (${DEFECT_STATUS_LABELS[d.status]} → ${DEFECT_STATUS_LABELS[status]})`,
        data: status === d.status ? changes : { ...changes, status },
      });
      return u;
    });
    return buildDefectDTO(db, updated);
  }

  /**
   * Moves the defect along DEFECT_TRANSITIONS (422 INVALID_TRANSITION otherwise). The status is
   * compared on write, so a concurrent move answers 409 DEFECT_CHANGED instead of overwriting.
   */
  async transition(
    ctx: ProjectContext,
    me: AuthUser,
    defectId: number,
    body: TransitionDefectInput,
  ): Promise<DefectDTO> {
    const db = this.prisma.db;
    const d = await getDefectInProject(db, ctx.id, defectId);
    const from = d.status;
    const allowed = DEFECT_TRANSITIONS[from];
    if (!allowed.includes(body.to)) {
      throw unprocessable(
        'INVALID_TRANSITION',
        `${defectKey(d.seq)} cannot move from ${DEFECT_STATUS_LABELS[from]} to ${DEFECT_STATUS_LABELS[body.to]}`,
        { from, to: body.to, allowed },
      );
    }
    // A fix build is what makes a defect ready to retest: the one sent now, else the one it has.
    const fixBuildId = body.fixedInBuildId ?? d.fixedInBuildId;
    if (body.to === 'ready_for_verification') {
      if (fixBuildId === null) {
        throw unprocessable(
          'FIXED_IN_BUILD_REQUIRED',
          `${defectKey(d.seq)} needs the build with the fix before it can be verified`,
        );
      }
      await assertBuildsInProject(db, ctx.id, [fixBuildId]);
    }
    const updated = await db.$transaction(async (tx) => {
      const now = new Date();
      const { count } = await tx.defect.updateMany({
        where: { id: d.id, status: from },
        data: {
          status: body.to,
          updatedAt: now,
          ...transitionPatch(body.to, now),
          ...(body.to === 'ready_for_verification' ? { fixedInBuildId: fixBuildId } : {}),
        },
      });
      if (count === 0) {
        throw conflict(
          'DEFECT_CHANGED',
          'The defect was changed by someone else — reload and try again',
        );
      }
      if (body.comment) {
        await tx.comment.create({
          data: {
            projectId: ctx.id,
            entityType: 'defect',
            entityId: d.id,
            body: body.comment,
            authorId: me.id,
          },
        });
      }
      await this.activity.log(tx, {
        projectId: ctx.id,
        userId: me.id,
        entityType: 'defect',
        entityId: d.id,
        action: 'transitioned',
        summary: `${defectKey(d.seq)}: ${DEFECT_STATUS_LABELS[from]} → ${DEFECT_STATUS_LABELS[body.to]}`,
        data: { from, to: body.to },
      });
      const after = await tx.defect.findUniqueOrThrow({ where: { id: d.id } });
      if (body.to === 'ready_for_verification') {
        // The reporter (and the assignee) can now retest the fix.
        await notifyUsers(
          tx,
          [after.reporterId, after.assigneeId].map((userId) => ({
            userId,
            projectId: ctx.id,
            kind: 'retest' as const,
            message: {
              title: { key: 'defect_retest' as const, vars: { key: defectKey(d.seq) } },
              body: textMessage(d.title),
            },
            link: `/projects/${ctx.id}/defects/${d.id}`,
            dedupeKey: `retest:${d.id}:${now.getTime()}`,
          })),
          me.id,
        );
      }
      return after;
    });
    return buildDefectDTO(db, updated);
  }

  /** Links the defect to a run case of the project; linking twice is a no-op. */
  async link(
    ctx: ProjectContext,
    me: AuthUser,
    defectId: number,
    runCaseId: number,
  ): Promise<DefectDTO> {
    const db = this.prisma.db;
    const d = await getDefectInProject(db, ctx.id, defectId);
    const { rc, run } = await getRunCaseInProject(db, ctx.id, runCaseId);
    await db.$transaction(async (tx) => {
      // ON CONFLICT DO NOTHING on the (defect, run case) unique index keeps the call idempotent.
      const { count } = await tx.defectLink.createMany({
        data: [{ defectId: d.id, runCaseId: rc.id, testCaseId: rc.testCaseId }],
        skipDuplicates: true,
      });
      if (count === 0) return;
      await tx.defect.update({ where: { id: d.id }, data: { updatedAt: new Date() } });
      await this.activity.log(tx, {
        projectId: ctx.id,
        userId: me.id,
        entityType: 'defect',
        entityId: d.id,
        action: 'linked',
        summary: `Linked ${defectKey(d.seq)} to ${rc.displayId} in run ${run.code}`,
      });
    });
    return this.get(ctx.id, d.id);
  }

  /** Removes one result link of the defect (404 LINK_NOT_FOUND). */
  async unlink(ctx: ProjectContext, me: AuthUser, defectId: number, linkId: number): Promise<void> {
    const db = this.prisma.db;
    const d = await getDefectInProject(db, ctx.id, defectId);
    await db.$transaction(async (tx) => {
      const { count } = await tx.defectLink.deleteMany({ where: { id: linkId, defectId: d.id } });
      if (count === 0) throw notFound('Defect link', 'LINK_NOT_FOUND');
      await tx.defect.update({ where: { id: d.id }, data: { updatedAt: new Date() } });
      await this.activity.log(tx, {
        projectId: ctx.id,
        userId: me.id,
        entityType: 'defect',
        entityId: d.id,
        action: 'unlinked',
        summary: `Removed a result link from ${defectKey(d.seq)}`,
      });
    });
  }

  /** Deletes the defect with its comments and files (files are removed after the commit). */
  async remove(ctx: ProjectContext, me: AuthUser, defectId: number): Promise<void> {
    const db = this.prisma.db;
    const d = await getDefectInProject(db, ctx.id, defectId);
    const keys = await db.$transaction(async (tx) => {
      const removed = await purgeCollab(tx, 'defect', [d.id]);
      await tx.defect.delete({ where: { id: d.id } });
      await this.activity.log(tx, {
        projectId: ctx.id,
        userId: me.id,
        entityType: 'defect',
        entityId: d.id,
        action: 'deleted',
        summary: `Deleted ${defectKey(d.seq)} ${d.title}`,
      });
      return removed;
    });
    await this.storage.removeMany(keys);
  }
}
