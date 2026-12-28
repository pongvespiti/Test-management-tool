import { Injectable } from '@nestjs/common';
import type { CatalogConfiguration } from '@tmt/database';
import {
  catalogIdsOf,
  catalogSetValues,
  proposalStep,
  type ApproveCatalogProposalInput,
  type CatalogIds,
  type CatalogProposalDTO,
  type RejectCatalogProposalInput,
} from '@tmt/shared';
import type { AuthUser } from '../../common/types/auth.js';
import { PrismaService, type Tx } from '../../prisma/prisma.service.js';
import { LONG_TX } from '../library/library.errors.js';
import { type CatalogChangeRow, fromProposal, proposalSubject } from './catalog-change-rows.js';
import { CatalogHistoryService } from './catalog-history.service.js';
import { notifyDecided } from './catalog-proposal-notify.js';
import { assertAsSeen, endProposal, proposedValues } from './catalog-proposal-write.js';
import { testOf, toCatalogProposalDTO, toProposalRecord } from './catalog-proposal.mapper.js';
import { loadProposal, type ProposalRow } from './catalog-proposal.queries.js';
import { CatalogReaderService } from './catalog-reader.service.js';
import { linkRunsOfProposal } from './catalog-run-links.js';
import {
  correctClassConfigurations,
  correctedLabel,
  isInOwnState,
  linkWhenUnused,
  setClassConfiguration,
} from './catalog-set-changes.js';
import { setsChanged, withSetConflicts } from './catalog-set-conflicts.js';
import { findSetByIds, loadSet } from './catalog-sets.queries.js';
import { classRetired, correctionReasonRequired, noSet } from './catalog.errors.js';
import { type ClassOfModelRow, lockClasses, lockFunctions, lockSets } from './catalog.queries.js';

/** The set that counts now, and the history rows when the catalog changed. */
interface Written {
  set: CatalogConfiguration;
  rows: CatalogChangeRow[];
}

/** A lead or manager approves or rejects a request to change the SW/EEPROM IDs of a class. */
@Injectable()
export class CatalogProposalDecisionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly history: CatalogHistoryService,
    private readonly readers: CatalogReaderService,
  ) {}

  /** Saves what the person sent, which need not be what was asked for. */
  async approve(
    me: AuthUser,
    id: number,
    input: ApproveCatalogProposalInput,
  ): Promise<CatalogProposalDTO> {
    const row = await withSetConflicts(() =>
      this.prisma.db.$transaction(async (tx) => {
        await lockSets(tx);
        // The sets a request gives or takes have change points, which name functions.
        await lockFunctions(tx);
        const p = await loadProposal(tx, id);
        assertAsSeen(p, input.updatedAt);
        if (input.kind === 'id_correction' && !input.note && !p.note) {
          throw correctionReasonRequired();
        }
        const { set, rows } = await writeApproval(tx, me, p, input);
        await linkRunsOfProposal(tx, p.id, set);
        const { timeZone } = await this.readers.of(tx, me);
        await endProposal(tx, me, p, timeZone, {
          status: 'approved',
          decisionNote: input.note ?? null,
          decidedKind: input.kind,
          decidedConfigurationId: set.id,
          decidedWrongConfigurationId: input.wrongConfigurationId,
        });
        const [first = approvedRow(p, set), ...others] = rows;
        const summary = `Approved a request for class ${p.class.code}`;
        await this.history.recordChange(tx, me.id, summary, [first, ...others], fromProposal(id));
        return loadProposal(tx, id);
      }, LONG_TX),
    );
    return this.decided(me, row);
  }

  /** The record does not change. */
  async reject(
    me: AuthUser,
    id: number,
    { updatedAt, note }: RejectCatalogProposalInput,
  ): Promise<CatalogProposalDTO> {
    const row = await this.prisma.db.$transaction(async (tx) => {
      await lockSets(tx);
      const p = await loadProposal(tx, id);
      assertAsSeen(p, updatedAt);
      const { timeZone } = await this.readers.of(tx, me);
      await endProposal(tx, me, p, timeZone, { status: 'rejected', decisionNote: note });
      const change: CatalogChangeRow = {
        ...proposalSubject(id, p.class),
        action: 'rejected',
        before: null,
        after: proposedValues(p, timeZone),
      };
      const summary = `Rejected a request for class ${p.class.code}`;
      await this.history.recordChange(tx, me.id, summary, [change], fromProposal(id));
      return loadProposal(tx, id);
    });
    return this.decided(me, row);
  }

  private async decided(me: AuthUser, row: ProposalRow): Promise<CatalogProposalDTO> {
    await notifyDecided(this.prisma.db, me, row);
    return toCatalogProposalDTO(row, await this.readers.of(this.prisma.db, me));
  }
}

/** Only for an approval that changed nothing in the catalog; every other one has its own rows. */
const approvedRow = (p: ProposalRow, set: CatalogConfiguration): CatalogChangeRow => ({
  ...proposalSubject(p.id, p.class),
  action: 'approved',
  before: null,
  after: catalogSetValues(set, null),
});

async function writeApproval(
  tx: Tx,
  me: AuthUser,
  p: ProposalRow,
  input: ApproveCatalogProposalInput,
): Promise<Written> {
  const others = input.classIds.filter((id) => id !== p.classId);
  const locked = await lockClasses(tx, [p.classId, ...others]);
  // It cannot be gone: a class with a request is never deleted.
  const cls = locked.find((c) => c.id === p.classId)!;
  const current = cls.periods.find((period) => period.validTo === null);
  if ((current?.id ?? null) !== input.currentPeriodId) throw await setsChanged(tx, cls);

  const ids = catalogIdsOf(input);
  const step = proposalStep(toProposalRecord(cls), {
    kind: input.kind,
    ids,
    wrongSetId: input.wrongConfigurationId,
  });
  switch (step.step) {
    case 'refused':
      throw step.problem === 'no_set' ? noSet(cls.code) : await setsChanged(tx, cls);
    case 'nothing':
      if (input.wrongConfigurationId !== null) await loadSet(tx, input.wrongConfigurationId);
      return { set: await loadSet(tx, step.set.id), rows: [] };
    case 'record':
      return recordSet(tx, me, p, cls, ids, input);
    case 'correct': {
      const goneId = others.find((id) => !locked.some((c) => c.id === id));
      if (goneId !== undefined) {
        throw await setsChanged(tx, { id: goneId, updatedBy: null, updatedAt: cls.updatedAt });
      }
      const classes = [cls, ...locked.filter((c) => c.id !== cls.id)];
      return correctSet(tx, me, p, classes, ids, await loadSet(tx, step.wrong.id));
    }
  }
}

async function recordSet(
  tx: Tx,
  me: AuthUser,
  p: ProposalRow,
  cls: ClassOfModelRow,
  ids: CatalogIds,
  { label, validFrom = null }: ApproveCatalogProposalInput,
): Promise<Written> {
  if (cls.retiredAt !== null || cls.model.retiredAt !== null) throw classRetired(cls.code);
  const existing = await findSetByIds(tx, ids);
  const next = {
    ...ids,
    validFrom,
    // A request never changes the label of a set that exists, and the label never refuses it.
    label: isInOwnState(existing) ? existing.label : label,
  };
  const reading = { readOn: testOf(p) };
  const rows = await setClassConfiguration(tx, me.id, cls, next, fromProposal(p.id), reading);
  return { set: (await findSetByIds(tx, ids))!, rows };
}

async function correctSet(
  tx: Tx,
  me: AuthUser,
  p: ProposalRow,
  classes: readonly ClassOfModelRow[],
  ids: CatalogIds,
  wrong: CatalogConfiguration,
): Promise<Written> {
  const label = correctedLabel(await findSetByIds(tx, ids), wrong);
  const { right, rows } = await correctClassConfigurations(
    tx,
    me.id,
    classes,
    wrong,
    { ...ids, label },
    fromProposal(p.id),
  );
  await linkWhenUnused(tx, me.id, wrong.id, right.id);
  return { set: right, rows };
}
