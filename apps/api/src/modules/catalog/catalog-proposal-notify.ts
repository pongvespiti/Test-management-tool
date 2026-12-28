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

/** Who read a unit in one of the runs of the request, each with one of these runs. */
const readersOf = (p: ProposalRow): Map<number, ProposalRow['runs'][number]> =>
  new Map(p.runs.flatMap((r) => (r.linkedById === null ? [] : [[r.linkedById, r] as const])));

/**
 * Tells the sender how the request ended, with the reason, and everybody else who read a unit with
 * these IDs: without the reason, which they may not be allowed to see, and with their own run.
 */
export async function notifyDecided(db: Db, me: AuthUser, p: ProposalRow): Promise<void> {
  const readers = readersOf(p);
  const users = await db.user.findMany({
    where: {
      id: { in: [...readers.keys(), ...(p.createdById === null ? [] : [p.createdById])] },
      isActive: true,
      isTechnician: false,
    },
    select: { id: true, isAdmin: true, memberships: { select: { projectId: true } } },
  });
  const key =
    p.status === 'approved'
      ? ('catalog_proposal_approved' as const)
      : ('catalog_proposal_rejected' as const);
  const notice = { title: { key, vars: varsOf(me, p) } };
  await notifyUsers(
    db,
    users.flatMap(({ id: userId, isAdmin, memberships }) => {
      const isMember = (projectId: number | null) =>
        memberships.some((m) => m.projectId === projectId);
      const common = {
        userId,
        kind: 'catalog_proposal_decided' as const,
        dedupeKey: `catalog_proposal_decided:${p.id}`,
      };
      if (userId === p.createdById) {
        const body = p.decisionNote === null ? null : textMessage(p.decisionNote);
        // A sender who left the project cannot open its bell.
        const projectId = isMember(p.runProjectId) ? p.runProjectId : null;
        return [{ ...common, projectId, message: { ...notice, body }, link: linkOf(p) }];
      }
      const { run } = readers.get(userId)!;
      const { projectId } = run.plan;
      if (!isAdmin && !isMember(projectId)) return [];
      const link = `/projects/${projectId}/runs/${run.id}`;
      return [
        { ...common, projectId: isMember(projectId) ? projectId : null, message: notice, link },
      ];
    }),
    me.id,
  );
}
