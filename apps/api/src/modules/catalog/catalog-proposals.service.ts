import { Injectable } from '@nestjs/common';
import {
  can,
  catalogIdsOf,
  catalogSetValues,
  fillNotRead,
  placesNotRead,
  proposalStep,
  type CatalogIds,
  type CatalogProposalCountDTO,
  type CatalogProposalDetailDTO,
  type CatalogProposalDTO,
  type CatalogProposalListDTO,
  type CatalogProposalQuery,
  type CreateCatalogProposalInput,
  type ListCatalogProposalsQuery,
  type WithdrawCatalogProposalInput,
} from '@tmt/shared';
import { forbidden, notFound } from '../../common/errors/app.exception.js';
import { isUniqueViolation } from '../../common/errors/prisma-errors.js';
import { paged } from '../../common/http/pagination.js';
import type { AuthUser } from '../../common/types/auth.js';
import { dateOnly } from '../../common/users/user-refs.js';
import { type Db, PrismaService, type Tx } from '../../prisma/prisma.service.js';
import { LONG_TX } from '../library/library.errors.js';
import { fromProposal, proposalSubject } from './catalog-change-rows.js';
import {
  evidenceCopies,
  type EvidenceRunRow,
  holdEvidenceRun,
} from './catalog-evidence.queries.js';
import { CatalogHistoryService } from './catalog-history.service.js';
import { notifyProposed } from './catalog-proposal-notify.js';
import { assertWaiting, endProposal, proposedValues } from './catalog-proposal-write.js';
import { toCatalogProposalDTO, toProposalPeriods } from './catalog-proposal.mapper.js';
import {
  countWaiting,
  loadProposal,
  loadProposals,
  loadWrongSet,
  type ProposalRow,
} from './catalog-proposal.queries.js';
import { CatalogReaderService } from './catalog-reader.service.js';
import { isInOwnState } from './catalog-set-changes.js';
import { setsChanged } from './catalog-set-conflicts.js';
import { toCatalogSetClassDTO, toCatalogSetDTO } from './catalog-set.mapper.js';
import { findSetByIds, loadClassesOfSet } from './catalog-sets.queries.js';
import {
  classNotFound,
  classRetired,
  noSet,
  nothingToCorrect,
  proposalWaiting,
  recordChanged,
  setKnown,
} from './catalog.errors.js';
import { type ClassOfModelRow, loadClass, lockClasses, lockSets } from './catalog.queries.js';

const WAITING_KEY = 'catalog_proposals_waiting_key';

/** Requests to change the SW/EEPROM IDs of a class: read, send, withdraw. */
@Injectable()
export class CatalogProposalsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly history: CatalogHistoryService,
    private readonly readers: CatalogReaderService,
  ) {}

  async list(me: AuthUser, query: ListCatalogProposalsQuery): Promise<CatalogProposalListDTO> {
    const db = this.prisma.db;
    const reader = await this.readers.of(db, me);
    const { rows, total, counts } = await loadProposals(db, me.id, query);
    const items = rows.map((p) => toCatalogProposalDTO(p, reader));
    return { ...paged(items, total, query.page, query.pageSize), counts };
  }

  async count(): Promise<CatalogProposalCountDTO> {
    return { waiting: await countWaiting(this.prisma.db) };
  }

  /** With what is recorded now; `ids` when the person who decides typed others. */
  async get(
    me: AuthUser,
    id: number,
    ids: CatalogProposalQuery,
  ): Promise<CatalogProposalDetailDTO> {
    const db = this.prisma.db;
    // First: what changes meanwhile then comes with the old `updatedAt`.
    const p = await loadProposal(db, id);
    const cls = await loadClass(db, p.classId);
    const wrong = await loadWrongSet(db, cls.periods, p.configuration);
    const classes = wrong ? await loadClassesOfSet(db, wrong.id) : [];
    const existing = await findSetByIds(db, { ...catalogIdsOf(p), ...ids });
    return {
      ...toCatalogProposalDTO(p, await this.readers.of(db, me)),
      currentPeriodId: currentPeriodId(cls),
      periods: toProposalPeriods(cls),
      wrongSet: wrong && toCatalogSetDTO(wrong),
      otherClasses: classes.filter((c) => c.id !== cls.id).map(toCatalogSetClassDTO),
      existingSet: isInOwnState(existing) ? toCatalogSetDTO(existing) : null,
    };
  }

  /** Sent from the Classes tab: the run is only evidence, and nothing in it changes. */
  async create(me: AuthUser, input: CreateCatalogProposalInput): Promise<CatalogProposalDTO> {
    const row = await this.withOneWaiting(input, () =>
      this.prisma.db.$transaction(async (tx) => {
        await lockSets(tx);
        const [cls] = await lockClasses(tx, [input.classId]);
        if (!cls) throw classNotFound();
        const run = await holdRunOf(tx, me, input.runId);
        const sent = await checkProposal(tx, cls, input);
        const waiting = await findWaiting(tx, cls.id, sent.ids);
        if (waiting) throw proposalWaiting(waiting.id);
        const { id } = await tx.catalogProposal.create({
          data: {
            kind: input.kind,
            origin: 'classes',
            classId: cls.id,
            configurationId: input.wrongConfigurationId,
            ...sent.ids,
            notRead: sent.notRead,
            label: input.label,
            note: input.note,
            runId: run.id,
            runProjectId: run.plan.projectId,
            ...evidenceCopies(run),
            createdById: me.id,
          },
        });
        const p = await loadProposal(tx, id);
        await this.recordProposed(tx, me, cls, p);
        return p;
      }, LONG_TX),
    );
    await notifyProposed(this.prisma.db, me, row);
    return toCatalogProposalDTO(row, await this.readers.of(this.prisma.db, me));
  }

  async withdraw(
    me: AuthUser,
    id: number,
    { note }: WithdrawCatalogProposalInput,
  ): Promise<CatalogProposalDTO> {
    return this.prisma.db.$transaction(async (tx) => {
      await lockSets(tx);
      const p = await loadProposal(tx, id);
      if (p.createdById !== me.id) {
        throw forbidden('Only the person who sent a request can withdraw it');
      }
      assertWaiting(p);
      const reader = await this.readers.of(tx, me);
      await endProposal(tx, me, p, reader.timeZone, {
        status: 'withdrawn',
        decisionNote: note ?? null,
      });
      const row = {
        ...proposalSubject(p.id, p.class),
        action: 'withdrawn' as const,
        before: null,
        after: proposedValues(p, reader.timeZone),
      };
      const summary = `Withdrew a request for class ${p.class.code}`;
      await this.history.recordChange(tx, me.id, summary, [row], fromProposal(p.id));
      return toCatalogProposalDTO(await loadProposal(tx, id), reader);
    });
  }

  private async recordProposed(
    tx: Tx,
    me: AuthUser,
    cls: ClassOfModelRow,
    p: ProposalRow,
  ): Promise<void> {
    const { timeZone } = await this.readers.of(tx, me);
    const current = cls.periods.find((period) => period.validTo === null);
    const before = p.configuration
      ? catalogSetValues(p.configuration, null)
      : current && catalogSetValues(current.configuration, dateOnly(current.validFrom));
    const row = {
      ...proposalSubject(p.id, cls),
      action: 'proposed' as const,
      before: before ?? null,
      after: proposedValues(p, timeZone),
    };
    const summary = `Sent a request for class ${cls.code}`;
    await this.history.recordChange(tx, me.id, summary, [row], fromProposal(p.id));
  }

  /** What the check inside does not see (a writer without `lockSets`) gives the same 409. */
  private async withOneWaiting<T>(
    input: CreateCatalogProposalInput,
    send: () => Promise<T>,
  ): Promise<T> {
    try {
      return await send();
    } catch (e) {
      if (!isUniqueViolation(e, WAITING_KEY)) throw e;
      const cls = await loadClass(this.prisma.db, input.classId);
      const { ids } = await checkProposal(this.prisma.db, cls, input);
      const waiting = await findWaiting(this.prisma.db, cls.id, ids);
      throw waiting ? proposalWaiting(waiting.id) : recordChanged(null, new Date());
    }
  }
}

const currentPeriodId = ({ periods }: Pick<ClassOfModelRow, 'periods'>): number | null =>
  periods.find((p) => p.validTo === null)?.id ?? null;

const findWaiting = (db: Db, classId: number, ids: CatalogIds) =>
  db.catalogProposal.findFirst({
    where: { classId, ...ids, status: 'waiting' },
    select: { id: true },
  });

/** The run, when the person records results in its project; else 404, as if there were none. */
async function holdRunOf(tx: Tx, me: AuthUser, runId: number): Promise<EvidenceRunRow> {
  const run = await holdEvidenceRun(tx, runId);
  const member =
    run &&
    (await tx.projectMember.findFirst({
      where: { projectId: run.plan.projectId, userId: me.id },
      select: { role: true },
    }));
  if (!run || !can(me.isAdmin ? 'lead' : member?.role, 'execute')) {
    throw notFound('Test run', 'RUN_NOT_FOUND');
  }
  return run;
}

/** The IDs to store: a correction gets the recorded ID where nothing was read. */
async function checkProposal(
  db: Db,
  cls: ClassOfModelRow,
  input: CreateCatalogProposalInput,
): Promise<{ ids: CatalogIds; notRead: string[] }> {
  const { kind, wrongConfigurationId } = input;
  const isNew = kind === 'new_configuration';
  if (isNew && (cls.retiredAt !== null || cls.model.retiredAt !== null)) {
    throw classRetired(cls.code);
  }
  if (currentPeriodId(cls) !== input.currentPeriodId) throw await setsChanged(db, cls);
  const wrong = cls.periods.find((p) => p.configurationId === wrongConfigurationId)?.configuration;
  const typed = catalogIdsOf(input);
  const ids = wrong ? fillNotRead(typed, wrong) : typed;
  const step = proposalStep(toProposalPeriods(cls), {
    kind,
    ids,
    wrongSetId: wrongConfigurationId,
  });
  if (step.step === 'refused') {
    throw step.problem === 'no_set' ? noSet(cls.code) : await setsChanged(db, cls);
  }
  if (step.step === 'nothing') throw isNew ? setKnown() : nothingToCorrect();
  return { ids, notRead: placesNotRead(typed) };
}
