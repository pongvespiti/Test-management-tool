import { Injectable } from '@nestjs/common';
import type { Prisma, TestPlan, TestRun } from '@tmt/database';
import {
  catalogIdsOf,
  placesNotRead,
  runUnitEnvironment,
  type RunUnitEnvValues,
  type RunUnitInput,
  type RunUnitAnswerDetails,
} from '@tmt/shared';
import type { AuthUser, ProjectContext } from '../../common/types/auth.js';
import { dateOnly } from '../../common/users/user-refs.js';
import type { Tx } from '../../prisma/prisma.service.js';
import { ActivityService } from '../activity/activity.service.js';
import { loadEvidenceRun } from '../catalog/catalog-evidence.queries.js';
import type { ProposalRow } from '../catalog/catalog-proposal.queries.js';
import { CatalogProposalWriterService } from '../catalog/catalog-proposal-writer.service.js';
import { CatalogReaderService } from '../catalog/catalog-reader.service.js';
import { stateOfUnit } from '../catalog/catalog-run-state.js';
import { classNotFound } from '../catalog/catalog.errors.js';
import { type ClassOfModelRow, lockClasses } from '../catalog/catalog.queries.js';
import { DimensionsService } from '../dimensions/dimensions.service.js';
import { envInput, envOf } from '../execution/execution.mapper.js';
import { markReviewsChanged } from '../execution/review-changes.js';
import { unitAnswerRequired } from './run-unit.errors.js';
import { entriesInput, envEntriesOf } from './run-unit.mapper.js';
import { isSameReading, planReading, type SavePlan } from './run-unit-plan.js';
import { hasResults, type RunUnitRow } from './run-units.queries.js';

/** The run whose unit is written, under the locks of `lockRunForUnit`, then `lockSets`. */
export interface UnitOwner {
  ctx: ProjectContext;
  me: AuthUser;
  plan: Pick<TestPlan, 'id'>;
  run: TestRun;
}

/** The run is linked to a set, or waits for its request; a new reading was corrected by nobody. */
const linkOf = (me: AuthUser, plan: SavePlan, proposalId: number | null) => ({
  proposalId,
  configurationId: plan.step === 'link' ? plan.set.id : null,
  label: plan.step === 'link' ? plan.label : null,
  labelRead: plan.label,
  labelAnswered: plan.step === 'link' ? plan.answered : true,
  linkedById: me.id,
  linkedAt: new Date(),
  correctedById: null,
  correctedAt: null,
});

const NOTHING_ELSE: Omit<RunUnitAnswerDetails, 'ask'> = {
  sets: [],
  places: [],
  incomplete: false,
  recorded: null,
};

/** What was read, for the activity of the project: the run keeps only the last reading. */
const readingOf = (unit: RunUnitRow | null) =>
  unit && { classCode: unit.classCode, ...catalogIdsOf(unit), label: unit.labelRead };

/**
 * Writes the unit of a run with everything that goes with it: the link to the set, the request, the
 * rows of the environment and the activity.
 */
@Injectable()
export class RunUnitWriterService {
  constructor(
    private readonly proposals: CatalogProposalWriterService,
    private readonly readers: CatalogReaderService,
    private readonly dimensions: DimensionsService,
    private readonly activity: ActivityService,
  ) {}

  /** Returns the request that was sent; tell about it after the transaction. */
  async save(
    tx: Tx,
    owner: UnitOwner,
    old: RunUnitRow | null,
    input: RunUnitInput,
  ): Promise<ProposalRow | null> {
    const { me, run } = owner;
    const classIds = [...new Set([input.classId, ...(old ? [old.classId] : [])])];
    const cls = (await lockClasses(tx, classIds)).find((c) => c.id === input.classId);
    if (!cls) throw classNotFound();
    if (old && isSameReading(old, input)) {
      await this.saveAgain(tx, owner, old, input);
      return null;
    }
    const { timeZone } = await this.readers.of(tx, me);
    const test = { testedOn: dateOnly(run.testedDate), hasResults: await hasResults(tx, run.id) };
    const plan = planReading(cls, old, input, test, timeZone);

    const sent = plan.step === 'request' ? await this.send(tx, owner, cls, plan, input) : null;
    if (plan.step === 'join') await this.proposals.join(tx, plan.proposalId, run.id);
    const proposalId = plan.step === 'join' ? plan.proposalId : (sent?.id ?? null);
    const read = { classCode: cls.code, ...plan.ids };
    const data = {
      ...linkOf(me, plan, proposalId),
      ...plan.ids,
      classId: cls.id,
      source: 'at_test' as const,
      copiedFromRunId: null,
      modelCode: cls.model.code,
      classCode: cls.code,
      envEntries: await this.fillEnvironment(tx, owner, old, read),
    };
    await tx.runConfiguration.upsert({
      where: { runId: run.id },
      create: { runId: run.id, ...data },
      update: data,
    });
    if (old?.proposalId && old.proposalId !== proposalId) {
      await this.proposals.leave(tx, me, old.proposalId, run.id);
    }
    await this.log(tx, owner, `Recorded the unit of run ${run.code}: ${cls.code}`, {
      before: readingOf(old),
      after: { ...read, label: plan.label },
    });
    return sent;
  }

  /** The reading stays; only Develop or Final can have another answer. */
  private async saveAgain(
    tx: Tx,
    owner: UnitOwner,
    old: RunUnitRow,
    { label }: RunUnitInput,
  ): Promise<void> {
    const { me, run } = owner;
    const { timeZone } = await this.readers.of(tx, me);
    if (label === undefined && stateOfUnit(old, run, timeZone).labelQuestion) {
      throw unitAnswerRequired({ ...NOTHING_ELSE, ask: ['label'] });
    }
    // A Develop set gives Develop, without a choice.
    const answer = old.configuration!.label === 'final' ? label : undefined;
    const read = { classCode: old.classCode, ...catalogIdsOf(old) };
    const unit = await tx.runConfiguration.update({
      where: { runId: run.id },
      data: {
        ...(answer && { label: answer, labelRead: answer, labelAnswered: true }),
        envEntries: await this.fillEnvironment(tx, owner, old, read),
      },
    });
    await this.log(tx, owner, `Recorded the unit of run ${run.code}: ${old.classCode}`, {
      before: readingOf(old),
      after: { ...read, label: unit.labelRead },
    });
  }

  /** The run tested no unit. */
  async remove(tx: Tx, owner: UnitOwner, old: RunUnitRow): Promise<void> {
    const { me, run } = owner;
    await lockClasses(tx, [old.classId]);
    await this.fillEnvironment(tx, owner, old, null);
    await tx.runConfiguration.delete({ where: { runId: run.id } });
    if (old.proposalId !== null) await this.proposals.leave(tx, me, old.proposalId, run.id);
    await this.log(tx, owner, `Removed the unit of run ${run.code}`, {
      before: readingOf(old),
      after: null,
    });
  }

  /**
   * A copied run has the class of its source, but no IDs until somebody reads them from the unit:
   * it is linked to no set and belongs to no request. The entries of the environment come along, so
   * that a new reading can replace the old text.
   */
  async copy(tx: Tx, me: AuthUser, unit: RunUnitRow, runId: number): Promise<void> {
    const [cls] = await lockClasses(tx, [unit.classId]);
    await tx.runConfiguration.create({
      data: {
        runId,
        classId: unit.classId,
        source: 'copied',
        // An unconfirmed source has no IDs itself: the run that it came from offers them.
        copiedFromRunId: unit.source === 'copied' ? unit.copiedFromRunId : unit.runId,
        modelCode: cls!.model.code,
        classCode: cls!.code,
        envEntries: entriesInput(envEntriesOf(unit)),
        linkedById: me.id,
      },
    });
  }

  private async send(
    tx: Tx,
    { me, run }: UnitOwner,
    cls: ClassOfModelRow,
    plan: Extract<SavePlan, { step: 'request' }>,
    { note }: RunUnitInput,
  ): Promise<ProposalRow> {
    const evidence = await loadEvidenceRun(tx, run.id);
    return this.proposals.send(tx, me, cls, evidence!, {
      kind: plan.kind,
      origin: 'run',
      ids: plan.requested,
      notRead: placesNotRead(plan.ids),
      label: plan.label,
      wrongSetId: plan.wrongSetId,
      note: note ?? null,
    });
  }

  /** Writes the run only when a row changed; its reports then go back to review, as for an edit. */
  private async fillEnvironment(
    tx: Tx,
    { ctx, me, plan, run }: UnitOwner,
    old: RunUnitRow | null,
    read: RunUnitEnvValues | null,
  ): Promise<Prisma.InputJsonValue> {
    const before = old ? envEntriesOf(old) : [];
    const next = runUnitEnvironment(envOf(run), before, read);
    if (next.changed.length === 0) return entriesInput(next.entries);
    // In the spelling of the device library, as typed values are.
    const listed = await this.dimensions.canonicalize(tx, ctx.id, next.environment);
    const environment = next.environment.map((row, i) =>
      next.changed.includes(i) ? { ...row, value: listed[i]!.value } : row,
    );
    await tx.testRun.update({
      where: { id: run.id },
      data: { environment: envInput(environment) },
    });
    await markReviewsChanged(tx, {
      projectId: ctx.id,
      planId: plan.id,
      actorId: me.id,
      note: `Unit of run ${run.code} edited`,
      runIds: [run.id],
    });
    const filled = new Map(next.changed.map((i) => [environment[i]!.label, environment[i]!.value]));
    return entriesInput(
      next.entries.map((entry) =>
        entry.by === 'filled' ? { ...entry, value: filled.get(entry.label) ?? entry.value } : entry,
      ),
    );
  }

  private log(tx: Tx, { ctx, me, run }: UnitOwner, summary: string, data: Record<string, unknown>) {
    return this.activity.log(tx, {
      projectId: ctx.id,
      userId: me.id,
      entityType: 'run',
      entityId: run.id,
      action: 'updated',
      summary,
      data,
    });
  }
}
