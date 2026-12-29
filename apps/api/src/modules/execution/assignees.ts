/** Who may be given a run or a case, and what a tester may decide about it. */
import { roleAtLeast, type UserRef } from '@tmt/shared';
import { forbidden, unprocessable } from '../../common/errors/app.exception.js';
import type { AuthUser, ProjectContext } from '../../common/types/auth.js';
import { toUserRef } from '../../common/users/user-refs.js';
import type { Db } from '../../prisma/prisma.service.js';

const ASSIGNEE_ROLES = ['tester', 'lead'] as const;

/** Active testers and leads of the project, and active administrators. */
const assignableWhere = (projectId: number) => ({
  isActive: true,
  OR: [
    { isAdmin: true },
    { memberships: { some: { projectId, role: { in: [...ASSIGNEE_ROLES] } } } },
  ],
});

export async function isAssignable(db: Db, projectId: number, userId: number): Promise<boolean> {
  const u = await db.user.findUnique({
    where: { id: userId },
    select: {
      isActive: true,
      isAdmin: true,
      memberships: { where: { projectId }, select: { role: true } },
    },
  });
  const role = u?.memberships[0]?.role;
  return Boolean(u?.isActive && (u.isAdmin || role === 'tester' || role === 'lead'));
}

/** An assignee must be an active tester or lead of the project, or an administrator. */
export async function assertAssignee(db: Db, projectId: number, userId: number): Promise<void> {
  if (!(await isAssignable(db, projectId, userId))) {
    throw unprocessable(
      'UNKNOWN_USER',
      'The assignee must be an active tester or lead of this project',
    );
  }
}

export async function assignablePeople(db: Db, projectId: number): Promise<UserRef[]> {
  const users = await db.user.findMany({
    where: assignableWhere(projectId),
    orderBy: [{ displayName: 'asc' }, { id: 'asc' }],
  });
  return users.map(toUserRef);
}

/** Below lead, a person decides only about their own work. */
export const decidesForOthers = (ctx: ProjectContext): boolean => roleAtLeast(ctx.role, 'lead');

/** The tester given on New run, Duplicate or Re-run: a tester may name only themselves or nobody. */
export async function assertNewTester(
  db: Db,
  ctx: ProjectContext,
  me: AuthUser,
  testerId: number | null | undefined,
): Promise<void> {
  if (testerId === null || testerId === undefined) return;
  if (testerId !== me.id && !decidesForOthers(ctx)) {
    throw forbidden('Only a lead can give a run to somebody else', 'ONLY_LEAD_ASSIGNS');
  }
  await assertAssignee(db, ctx.id, testerId);
}

/** The person a copy of a run takes over: left empty when the copier may not give it to them. */
export async function inheritedTester(
  db: Db,
  ctx: ProjectContext,
  me: AuthUser,
  testerId: number | null,
): Promise<number | null> {
  if (testerId === null || (testerId !== me.id && !decidesForOthers(ctx))) return null;
  return (await isAssignable(db, ctx.id, testerId)) ? testerId : null;
}
