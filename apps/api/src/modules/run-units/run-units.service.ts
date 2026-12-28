import { Injectable } from '@nestjs/common';
import type { TestRun } from '@tmt/database';
import {
  catalogCodeKey,
  runUnitCheckReason,
  runUnitFromEnvironment,
  type RunUnitCheckDTO,
  type RunUnitDTO,
  type RunUnitFromEnvironmentDTO,
  type RunUnitInput,
  type SaveRunUnitInput,
} from '@tmt/shared';
import type { AuthUser, ProjectContext } from '../../common/types/auth.js';
import { type Db, PrismaService, type Tx } from '../../prisma/prisma.service.js';
import { notifyProposed } from '../catalog/catalog-proposal-notify.js';
import type { ProposalRow } from '../catalog/catalog-proposal.queries.js';
import { CatalogReaderService } from '../catalog/catalog-reader.service.js';
import { stateOfUnit } from '../catalog/catalog-run-state.js';
import { toCatalogSetClassDTO } from '../catalog/catalog-set.mapper.js';
import { lockSets } from '../catalog/catalog.queries.js';
import { envOf } from '../execution/execution.mapper.js';
import {
  assertPlanEditable,
  BULK_TX,
  getPlanInProject,
  getRunInProject,
} from '../execution/execution.queries.js';
import { unitChanged } from './run-unit.errors.js';
import { toNoUnitDTO, toRunUnitDTO } from './run-unit.mapper.js';
import { RunUnitWriterService, type UnitOwner } from './run-unit-writer.service.js';
import { loadRunsToCheck, loadUnit, lockRunForUnit, type RunUnitRow } from './run-units.queries.js';

/** The unit a run tested: read, record, change, remove, copy, and the check of a whole plan. */
@Injectable()
export class RunUnitsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly writer: RunUnitWriterService,
    private readonly readers: CatalogReaderService,
  ) {}

  async get(ctx: ProjectContext, me: AuthUser, runId: number): Promise<RunUnitDTO> {
    return this.view(this.prisma.db, ctx, me, runId);
  }

  async save(
    ctx: ProjectContext,
    me: AuthUser,
    runId: number,
    { unit, updatedAt }: SaveRunUnitInput,
  ): Promise<RunUnitDTO> {
    const sent = await this.inChange(ctx, me, runId, updatedAt, (tx, owner, old) =>
      this.writer.save(tx, owner, old, unit),
    );
    await this.notify(me, sent);
    return this.get(ctx, me, runId);
  }

  async remove(
    ctx: ProjectContext,
    me: AuthUser,
    runId: number,
    updatedAt: string,
  ): Promise<RunUnitDTO> {
    // With `updatedAt` there is a unit, else the answer is 409.
    await this.inChange(ctx, me, runId, updatedAt, (tx, owner, old) =>
      this.writer.remove(tx, owner, old!),
    );
    return this.get(ctx, me, runId);
  }

  /** The unit of a run that `tx` makes; the caller holds the plan and the project. */
  async saveNew(tx: Tx, owner: UnitOwner, input: RunUnitInput): Promise<ProposalRow | null> {
    await lockSets(tx);
    return this.writer.save(tx, owner, null, input);
  }

  /** Gives a run that `tx` makes the class of its source; the caller holds the plan of both. */
  async copy(tx: Tx, me: AuthUser, sourceRunId: number, runId: number): Promise<void> {
    if (!(await loadUnit(tx, sourceRunId))) return;
    await lockSets(tx);
    const unit = await loadUnit(tx, sourceRunId);
    if (unit) await this.writer.copy(tx, me, unit, runId);
  }

  /** After the transaction. */
  async notify(me: AuthUser, sent: ProposalRow | null): Promise<void> {
    if (sent) await notifyProposed(this.prisma.db, me, sent);
  }

  /** The runs that the question before a plan is completed names. */
  async check(ctx: ProjectContext, planId: number): Promise<RunUnitCheckDTO> {
    const db = this.prisma.db;
    await getPlanInProject(db, ctx.id, planId);
    const timeZone = this.readers.timeZone;
    const runs = await loadRunsToCheck(db, planId);
    const planHasUnits = runs.some((run) => run.unit !== null);
    return {
      runs: runs.flatMap((run) => {
        const { state, labelQuestion } = stateOfUnit(run.unit, run, timeZone);
        const reason = runUnitCheckReason(state, { labelQuestion, planHasUnits });
        if (!reason) return [];
        const classCode = run.unit?.classCode ?? null;
        return [{ runId: run.id, runCode: run.code, classCode, reason }];
      }),
    };
  }

  /** Runs `change` under the locks, when the unit is still the one the person saw. */
  private async inChange<T>(
    ctx: ProjectContext,
    me: AuthUser,
    runId: number,
    seen: string | null,
    change: (tx: Tx, owner: UnitOwner, old: RunUnitRow | null) => Promise<T>,
  ): Promise<T> {
    const { plan } = await getRunInProject(this.prisma.db, ctx.id, runId);
    assertPlanEditable(plan);
    return this.prisma.db.$transaction(async (tx) => {
      const run = await lockRunForUnit(tx, { projectId: ctx.id, planId: plan.id, runId });
      await lockSets(tx);
      const old = await loadUnit(tx, runId);
      const isSeen = (old?.updatedAt.getTime() ?? null) === (seen && Date.parse(seen));
      if (!isSeen) throw unitChanged(await this.view(tx, ctx, me, runId));
      return change(tx, { ctx, me, plan, run }, old);
    }, BULK_TX);
  }

  private async view(
    db: Db,
    ctx: ProjectContext,
    me: AuthUser,
    runId: number,
  ): Promise<RunUnitDTO> {
    // First: what changes meanwhile then comes with the old `updatedAt`.
    const unit = await loadUnit(db, runId);
    const { run, plan } = await getRunInProject(db, ctx.id, runId);
    const planCompleted = plan.status === 'completed';
    if (!unit) return toNoUnitDTO(planCompleted, await fromEnvironment(db, run));
    return toRunUnitDTO(unit, { run, planCompleted }, await this.readers.of(db, me));
  }
}

/** What the environment says of the unit, to fill in the fields. */
async function fromEnvironment(db: Db, run: TestRun): Promise<RunUnitFromEnvironmentDTO | null> {
  const found = runUnitFromEnvironment(envOf(run));
  if (!found) return null;
  const { classCode, ...ids } = found;
  const cls =
    classCode === ''
      ? null
      : await db.catalogClass.findFirst({
          where: {
            codeKey: catalogCodeKey(classCode),
            retiredAt: null,
            model: { retiredAt: null },
          },
          include: {
            size: { select: { size: true } },
            model: { select: { code: true, retiredAt: true } },
          },
        });
  return { classCode, class: cls && toCatalogSetClassDTO(cls), ids };
}
