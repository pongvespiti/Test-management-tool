import { Injectable } from '@nestjs/common';
import type { Prisma } from '@tmt/database';
import type {
  CaseSetCasesInput,
  CaseSetDetailDTO,
  CaseSetDTO,
  CreateCaseSetInput,
  ListCaseSetsQuery,
  UpdateCaseSetInput,
} from '@tmt/shared';
import { conflict, notFound, unprocessable } from '../../common/errors/app.exception.js';
import { isUniqueViolation } from '../../common/errors/prisma-errors.js';
import type { AuthUser, ProjectContext } from '../../common/types/auth.js';
import { loadUserRefs } from '../../common/users/user-refs.js';
import { PrismaService, type Db } from '../../prisma/prisma.service.js';
import { ActivityService } from '../activity/activity.service.js';
import { sortInTreeOrder } from '../execution/snapshot.js';
import { toCaseSetCaseDTO, toCaseSetDTO, type CaseSetRow } from './case-sets.mapper.js';
import { getSuite } from './library.queries.js';
import { loadSectionTree } from './section-tree.js';

/** Suite name, and the number of live cases of each set. */
const WITH_COUNT = {
  suite: { select: { name: true } },
  _count: { select: { items: { where: { testCase: { isDeleted: false } } } } },
} satisfies Prisma.CaseSetInclude;

const nameTaken = (name: string) =>
  conflict('CASE_SET_NAME_TAKEN', `A case set named “${name}” already exists in this suite`);

/** A case set of the project (404 CASE_SET_NOT_FOUND otherwise). */
async function getCaseSet(db: Db, projectId: number, id: number): Promise<CaseSetRow> {
  const row = await db.caseSet.findFirst({ where: { id, projectId }, include: WITH_COUNT });
  if (!row) throw notFound('Case set', 'CASE_SET_NOT_FOUND');
  return row;
}

/** Every id must be a live case of the suite (422 BAD_CASE). */
async function assertLiveCases(db: Db, suiteId: number, ids: number[]): Promise<number[]> {
  const unique = [...new Set(ids)];
  if (unique.length === 0) return unique;
  const found = await db.testCase.count({
    where: { suiteId, isDeleted: false, id: { in: unique } },
  });
  if (found !== unique.length)
    throw unprocessable('BAD_CASE', 'A selected test case does not belong to this suite');
  return unique;
}

/** Named, reusable selections of the cases of one suite (used when creating or filling runs). */
@Injectable()
export class CaseSetsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activity: ActivityService,
  ) {}

  async list(projectId: number, q: ListCaseSetsQuery): Promise<CaseSetDTO[]> {
    const db = this.prisma.db;
    const rows = await db.caseSet.findMany({
      where: { projectId, ...(q.suiteId ? { suiteId: q.suiteId } : {}) },
      include: WITH_COUNT,
      orderBy: [{ suite: { sortOrder: 'asc' } }, { suiteId: 'asc' }, { name: 'asc' }],
    });
    const users = await loadUserRefs(
      db,
      rows.flatMap((r) => [r.createdById, r.updatedById]),
    );
    return rows.map((r) => toCaseSetDTO(r, users));
  }

  async get(projectId: number, id: number): Promise<CaseSetDetailDTO> {
    const db = this.prisma.db;
    const row = await getCaseSet(db, projectId, id);
    const suite = await getSuite(db, projectId, row.suiteId);
    const items = await db.caseSetItem.findMany({
      where: { caseSetId: id },
      select: { testCase: true },
    });
    const tree = await loadSectionTree(db, row.suiteId);
    const cases = sortInTreeOrder(
      items.map((i) => i.testCase),
      tree,
    ).map((c) => toCaseSetCaseDTO(c, suite.prefix));
    const users = await loadUserRefs(db, [row.createdById, row.updatedById]);
    return { ...toCaseSetDTO(row, users), cases };
  }

  async create(ctx: ProjectContext, me: AuthUser, input: CreateCaseSetInput): Promise<CaseSetDTO> {
    const db = this.prisma.db;
    const suite = await getSuite(db, ctx.id, input.suiteId);
    const ids = await assertLiveCases(db, suite.id, input.caseIds);
    try {
      const id = await db.$transaction(async (tx) => {
        const row = await tx.caseSet.create({
          data: {
            projectId: ctx.id,
            suiteId: suite.id,
            name: input.name,
            description: input.description ?? null,
            createdById: me.id,
            updatedById: me.id,
            items: { create: ids.map((testCaseId) => ({ testCaseId })) },
          },
        });
        await this.log(tx, ctx, me, row.id, 'created', `Created case set ${row.name}`);
        return row.id;
      });
      return await this.toDTO(ctx.id, id);
    } catch (err) {
      if (isUniqueViolation(err)) throw nameTaken(input.name);
      throw err;
    }
  }

  async update(
    ctx: ProjectContext,
    me: AuthUser,
    id: number,
    input: UpdateCaseSetInput,
  ): Promise<CaseSetDTO> {
    const db = this.prisma.db;
    await getCaseSet(db, ctx.id, id);
    try {
      await db.$transaction(async (tx) => {
        const row = await tx.caseSet.update({
          where: { id },
          data: {
            ...(input.name !== undefined ? { name: input.name } : {}),
            ...(input.description !== undefined ? { description: input.description } : {}),
            updatedById: me.id,
          },
        });
        await this.log(tx, ctx, me, id, 'updated', `Updated case set ${row.name}`);
      });
    } catch (err) {
      if (isUniqueViolation(err)) throw nameTaken(input.name ?? '');
      throw err;
    }
    return this.toDTO(ctx.id, id);
  }

  /** Adds cases; ones already in the set are skipped. */
  async addCases(
    ctx: ProjectContext,
    me: AuthUser,
    id: number,
    input: CaseSetCasesInput,
  ): Promise<CaseSetDTO> {
    const db = this.prisma.db;
    const set = await getCaseSet(db, ctx.id, id);
    const ids = await assertLiveCases(db, set.suiteId, input.caseIds);
    await db.$transaction(async (tx) => {
      const { count } = await tx.caseSetItem.createMany({
        data: ids.map((testCaseId) => ({ caseSetId: id, testCaseId })),
        skipDuplicates: true,
      });
      await tx.caseSet.update({ where: { id }, data: { updatedById: me.id } });
      await this.log(tx, ctx, me, id, 'cases_added', `Added ${count} case(s) to ${set.name}`);
    });
    return this.toDTO(ctx.id, id);
  }

  async removeCases(
    ctx: ProjectContext,
    me: AuthUser,
    id: number,
    input: CaseSetCasesInput,
  ): Promise<CaseSetDTO> {
    const db = this.prisma.db;
    const set = await getCaseSet(db, ctx.id, id);
    await db.$transaction(async (tx) => {
      const { count } = await tx.caseSetItem.deleteMany({
        where: { caseSetId: id, testCaseId: { in: input.caseIds } },
      });
      await tx.caseSet.update({ where: { id }, data: { updatedById: me.id } });
      await this.log(tx, ctx, me, id, 'cases_removed', `Removed ${count} case(s) from ${set.name}`);
    });
    return this.toDTO(ctx.id, id);
  }

  async remove(ctx: ProjectContext, me: AuthUser, id: number): Promise<void> {
    const db = this.prisma.db;
    const set = await getCaseSet(db, ctx.id, id);
    await db.$transaction(async (tx) => {
      await tx.caseSet.delete({ where: { id } });
      await this.log(tx, ctx, me, id, 'deleted', `Deleted case set ${set.name}`);
    });
  }

  private async toDTO(projectId: number, id: number): Promise<CaseSetDTO> {
    const db = this.prisma.db;
    const row = await getCaseSet(db, projectId, id);
    const users = await loadUserRefs(db, [row.createdById, row.updatedById]);
    return toCaseSetDTO(row, users);
  }

  private log(
    tx: Db,
    ctx: ProjectContext,
    me: AuthUser,
    id: number,
    action: string,
    summary: string,
  ): Promise<unknown> {
    return this.activity.log(tx, {
      projectId: ctx.id,
      userId: me.id,
      entityType: 'case_set',
      entityId: id,
      action,
      summary,
    });
  }
}
