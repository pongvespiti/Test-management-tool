import { textMessage, type CatalogProposalKind, type Message } from '@tmt/shared';
import type { AuthUser } from '../../common/types/auth.js';
import type { Db } from '../../prisma/prisma.service.js';
import { notifyUsers } from '../notifications/notify.js';
import type { ProposalRow } from './catalog-proposal.queries.js';

const KINDS: Record<CatalogProposalKind, Message> = {
  id_correction: { key: 'catalog_kind_correction' },
  new_configuration: { key: 'catalog_kind_new_set' },
};

const linkOf = (p: ProposalRow) => `/catalog/approvals?proposal=${p.id}`;

const varsOf = (me: AuthUser, p: ProposalRow) => ({
  actor: me.displayName,
  class: p.class.code,
  kind: KINDS[p.kind],
});

/*
 * Call these after the transaction. Neither names the run or its project; the project is only that
 * of the bell, and everybody told is a member of it.
 */

/** Tells the leads and managers of the project of the run that a request waits. */
export async function notifyProposed(db: Db, me: AuthUser, p: ProposalRow): Promise<void> {
  if (p.runProjectId === null) return;
  const deciders = await db.projectMember.findMany({
    where: {
      projectId: p.runProjectId,
      role: { in: ['lead', 'manager'] },
      user: { isActive: true, isTechnician: false },
    },
    select: { userId: true },
  });
  await notifyUsers(
    db,
    deciders.map(({ userId }) => ({
      userId,
      projectId: p.runProjectId,
      kind: 'catalog_proposal' as const,
      message: { title: { key: 'catalog_proposal' as const, vars: varsOf(me, p) } },
      link: linkOf(p),
      dedupeKey: `catalog_proposal:${p.id}`,
    })),
    me.id,
  );
}

/** Tells the sender how the request ended, with the reason. */
export async function notifyDecided(db: Db, me: AuthUser, p: ProposalRow): Promise<void> {
  const sender =
    p.createdById === null
      ? null
      : await db.user.findFirst({
          where: { id: p.createdById, isActive: true, isTechnician: false },
          select: { id: true, memberships: { select: { projectId: true } } },
        });
  if (!sender) return;
  const isMember = sender.memberships.some((m) => m.projectId === p.runProjectId);
  const key =
    p.status === 'approved'
      ? ('catalog_proposal_approved' as const)
      : ('catalog_proposal_rejected' as const);
  await notifyUsers(
    db,
    [
      {
        userId: sender.id,
        // A sender who left the project cannot open its bell.
        projectId: isMember ? p.runProjectId : null,
        kind: 'catalog_proposal_decided',
        message: {
          title: { key, vars: varsOf(me, p) },
          body: p.decisionNote === null ? null : textMessage(p.decisionNote),
        },
        link: linkOf(p),
        dedupeKey: `catalog_proposal_decided:${p.id}`,
      },
    ],
    me.id,
  );
}
