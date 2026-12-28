import { Injectable } from '@nestjs/common';
import {
  can,
  catalogIdsOf,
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
import { type Db, PrismaService, type Tx } from '../../prisma/prisma.service.js';
import { LONG_TX } from '../library/library.errors.js';
import { type EvidenceRunRow, holdEvidenceRun } from './catalog-evidence.queries.js';
import { notifyProposed } from './catalog-proposal-notify.js';
import { assertWaiting } from './catalog-proposal-write.js';
import { CatalogProposalWriterService } from './catalog-proposal-writer.service.js';
import { isShared, toCatalogProposalDTO, toProposalRecord } from './catalog-proposal.mapper.js';
import {
  countWaiting,
  loadProposal,
  loadProposals,
  loadWrongSet,
} from './catalog-proposal.queries.js';
import { CatalogReaderService } from './catalog-reader.service.js';
import { loadRunsOfSet, usedSetOf } from './catalog-run-links.js';
import { isInOwnState } from './catalog-set-changes.js';
import { setsChanged } from './catalog-set-conflicts.js';
import { toCatalogRunRefDTO } from './catalog-evidence.mapper.js';
import { toCatalogSetClassDTO, toCatalogSetDTO } from './catalog-set.mapper.js';
import { findSetByIds, loadClassesOfSet } from './catalog-sets.queries.js';
import {
  classNotFound,
  classRetired,
  noSet,
  nothingToCorrect,
  proposalShared,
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
    private readonly writer: CatalogProposalWriterService,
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
    const wrong = await loadWrongSet(db, cls, p.configuration);
    const classes = wrong ? await loadClassesOfSet(db, wrong.id) : [];
    const runs = wrong ? await loadRunsOfSet(db, wrong.id) : [];
    const existing = await findSetByIds(db, { ...catalogIdsOf(p), ...ids });
    const reader = await this.readers.of(db, me);
    return {
      ...toCatalogProposalDTO(p, reader),
      currentPeriodId: currentPeriodId(cls),
      ...toProposalRecord(cls),
      wrongSet: wrong && toCatalogSetDTO(wrong),
      otherClasses: classes.filter((c) => c.id !== cls.id).map(toCatalogSetClassDTO),
      wrongSetRuns: runs.map((r) => toCatalogRunRefDTO(r, reader)),
      shared: isShared(p),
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
        const { kind, label, note, wrongConfigurationId: wrongSetId } = input;
        const request = { kind, origin: 'classes', ...sent, label, note, wrongSetId } as const;
        return this.writer.send(tx, me, cls, run, request);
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
      if (isShared(p)) throw proposalShared();
      await this.writer.withdraw(tx, me, p, note ?? null);
      return toCatalogProposalDTO(await loadProposal(tx, id), await this.readers.of(tx, me));
    });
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
  const wrong = usedSetOf(cls, wrongConfigurationId);
  const typed = catalogIdsOf(input);
  const ids = wrong ? fillNotRead(typed, wrong) : typed;
  const step = proposalStep(toProposalRecord(cls), {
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
