import type { Prisma } from '@tmt/database';
import { catalogIdsOf, catalogSetValues, type CatalogHistoryValues } from '@tmt/shared';
import type { AuthUser } from '../../common/types/auth.js';
import { parseDateOnly } from '../../common/users/user-refs.js';
import type { Tx } from '../../prisma/prisma.service.js';
import { evidenceCopies } from './catalog-evidence.queries.js';
import { startOfProposal } from './catalog-proposal.mapper.js';
import type { ProposalRow } from './catalog-proposal.queries.js';
import { recordChanged } from './catalog.errors.js';

/** 409 with who ended it: a request ends once. Call it with a row read under `lockSets`. */
export function assertWaiting(p: ProposalRow): void {
  if (p.status !== 'waiting') throw recordChanged(p.decidedBy, p.decidedAt ?? p.updatedAt);
}

/** Also 409 when its runs are no longer those that the person saw. */
export function assertAsSeen(p: ProposalRow, updatedAt: string): void {
  assertWaiting(p);
  if (p.updatedAt.getTime() !== Date.parse(updatedAt)) throw recordChanged(null, p.updatedAt);
}

type End = Pick<
  Prisma.CatalogProposalUncheckedUpdateInput,
  'decidedKind' | 'decidedConfigurationId' | 'decidedWrongConfigurationId'
> & { status: 'approved' | 'rejected' | 'withdrawn'; decisionNote: string | null };

/** Ends a waiting request. What was sent stays; the start proposed and the evidence are kept now. */
export async function endProposal(
  tx: Tx,
  me: AuthUser,
  p: ProposalRow,
  timeZone: string,
  end: End,
): Promise<void> {
  const now = new Date();
  // An editor of one of its runs that was opened before is out of date now.
  await tx.runConfiguration.updateMany({ where: { proposalId: p.id }, data: { updatedAt: now } });
  await tx.catalogProposal.update({
    where: { id: p.id },
    data: {
      ...end,
      decidedById: me.id,
      decidedAt: now,
      validFrom: parseDateOnly(startOfProposal(p, timeZone, now)),
      ...(p.run && evidenceCopies(p.run)),
    },
  });
}

/** What was asked for, as the history shows it. */
export const proposedValues = (p: ProposalRow, timeZone: string): CatalogHistoryValues =>
  catalogSetValues({ ...catalogIdsOf(p), label: p.label }, startOfProposal(p, timeZone));
