import type { ProjectRole } from '@tmt/shared';
import type { Db } from '../../prisma/prisma.service.js';

/**
 * The roles an account has in its projects, each role once. Archived projects count. For rights
 * outside a project, e.g. `catalogRights()`.
 */
export async function loadUserRoles(db: Db, userId: number): Promise<ProjectRole[]> {
  const rows = await db.projectMember.findMany({
    where: { userId },
    select: { role: true },
    distinct: ['role'],
  });
  return rows.map((r) => r.role);
}
