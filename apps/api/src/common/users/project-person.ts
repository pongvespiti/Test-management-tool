import type { UserRef } from '@tmt/shared';
import type { Db } from '../../prisma/prisma.service.js';
import { unprocessable } from '../errors/app.exception.js';
import { toUserRef } from './user-refs.js';

/**
 * A person whose work in the project can be opened: a member, or somebody who tests a run or has a
 * case in it (a former member, an admin without a role). Anybody else is 422 BAD_USER, so that the
 * names of people who have nothing to do with the project are not given away.
 */
export async function loadProjectPerson(
  db: Db,
  projectId: number,
  userId: number,
): Promise<UserRef> {
  const plan = { projectId };
  const user = await db.user.findFirst({
    where: {
      id: userId,
      OR: [
        { memberships: { some: { projectId } } },
        { runsTested: { some: { plan } } },
        { runCasesAssigned: { some: { run: { plan } } } },
      ],
    },
    select: { id: true, username: true, displayName: true },
  });
  if (!user) {
    throw unprocessable(
      'BAD_USER',
      'The person is not a member of this project and has no work in it',
    );
  }
  return toUserRef(user);
}
