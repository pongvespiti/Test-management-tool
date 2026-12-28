import { Injectable } from '@nestjs/common';
import {
  catalogSetValues,
  type CatalogIds,
  type CatalogProposalKind,
  type CatalogProposalOrigin,
  type CatalogSetLabel,
} from '@tmt/shared';
import type { AuthUser } from '../../common/types/auth.js';
import { dateOnly } from '../../common/users/user-refs.js';
import type { Tx } from '../../prisma/prisma.service.js';
import { fromProposal, proposalSubject } from './catalog-change-rows.js';
import { evidenceCopies, type EvidenceRunRow } from './catalog-evidence.queries.js';
import { CatalogHistoryService } from './catalog-history.service.js';
import { endProposal, proposedValues } from './catalog-proposal-write.js';
import { loadProposal, type ProposalRow } from './catalog-proposal.queries.js';
import { CatalogReaderService } from './catalog-reader.service.js';
import type { ClassOfModelRow } from './catalog.queries.js';

export interface NewProposal {
  kind: CatalogProposalKind;
  origin: CatalogProposalOrigin;
  ids: CatalogIds;
  /** The places nobody read; those of a correction hold the recorded ID in `ids`. */
  notRead: string[];
  label: CatalogSetLabel;
  /** The set that is wrong; null for a new set. */
  wrongSetId: number | null;
  note: string | null;
}

/**
 * Writes requests and their history: sent from the Classes tab or by a reading in a run, joined and
 * left by runs, withdrawn. The caller holds `lockSets`, then the class.
 */
@Injectable()
export class CatalogProposalWriterService {
  constructor(
    private readonly history: CatalogHistoryService,
    private readonly readers: CatalogReaderService,
  ) {}

  /** Call it when no request with these IDs waits, and `notifyProposed` after the transaction. */
  async send(
    tx: Tx,
    me: AuthUser,
    cls: ClassOfModelRow,
    run: EvidenceRunRow,
    { wrongSetId, ids, ...request }: NewProposal,
  ): Promise<ProposalRow> {
    const { id } = await tx.catalogProposal.create({
      data: {
        ...request,
        ...ids,
        classId: cls.id,
        configurationId: wrongSetId,
        runId: run.id,
        runProjectId: run.plan.projectId,
        ...evidenceCopies(run),
        createdById: me.id,
      },
    });
    const p = await loadProposal(tx, id);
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
    return p;
  }

  /** `p` waits. */
  async withdraw(tx: Tx, me: AuthUser, p: ProposalRow, note: string | null): Promise<void> {
    const { timeZone } = await this.readers.of(tx, me);
    await endProposal(tx, me, p, timeZone, { status: 'withdrawn', decisionNote: note });
    const row = {
      ...proposalSubject(p.id, p.class),
      action: 'withdrawn' as const,
      before: null,
      after: proposedValues(p, timeZone),
    };
    const summary = `Withdrew a request for class ${p.class.code}`;
    await this.history.recordChange(tx, me.id, summary, [row], fromProposal(p.id));
  }

  /** The reading of the run belongs to the request from now on. Set the link of the run after it. */
  async join(tx: Tx, proposalId: number, runId: number): Promise<void> {
    const now = new Date();
    await tx.catalogProposal.update({ where: { id: proposalId }, data: { updatedAt: now } });
    // The run that it was read in is back.
    await tx.catalogProposal.updateMany({
      where: { id: proposalId, runId },
      data: { runLeftAt: null },
    });
  }

  /**
   * The run was read again or has no unit any more; its link is changed already. A request that was
   * sent by a reading and has no run left is withdrawn; a decided one never changes.
   */
  async leave(tx: Tx, me: AuthUser, proposalId: number, runId: number): Promise<void> {
    const p = await loadProposal(tx, proposalId);
    if (p.status !== 'waiting') return;
    if (p.origin === 'run' && p.runs.length === 0) return this.withdraw(tx, me, p, null);
    const now = new Date();
    const isItsRun = p.origin === 'run' && p.runId === runId;
    await tx.catalogProposal.update({
      where: { id: p.id },
      data: { updatedAt: now, ...(isItsRun && { runLeftAt: now }) },
    });
  }
}
