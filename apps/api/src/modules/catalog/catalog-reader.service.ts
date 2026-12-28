import { Injectable } from '@nestjs/common';
import { catalogRights } from '@tmt/shared';
import type { AuthUser } from '../../common/types/auth.js';
import { AppConfig } from '../../config/app-config.js';
import type { Db } from '../../prisma/prisma.service.js';

/** Who reads the evidence of requests: decides what `catalog-evidence.mapper.ts` leaves out. */
export interface CatalogReader {
  userId: number;
  isAdmin: boolean;
  /** The person decides requests. */
  edit: boolean;
  /** Projects in which the person has any role. */
  projectIds: ReadonlySet<number>;
  /** Time zone of "today" in the proposed start of a new set. */
  timeZone: string;
}

@Injectable()
export class CatalogReaderService {
  constructor(private readonly config: AppConfig) {}

  /** Of the reports. */
  get timeZone(): string {
    return this.config.reportTimezone;
  }

  async of(db: Db, me: AuthUser): Promise<CatalogReader> {
    const memberships = await db.projectMember.findMany({
      where: { userId: me.id },
      select: { projectId: true, role: true },
    });
    return {
      userId: me.id,
      isAdmin: me.isAdmin,
      edit: catalogRights({ ...me, roles: memberships.map((m) => m.role) }).edit,
      projectIds: new Set(memberships.map((m) => m.projectId)),
      timeZone: this.timeZone,
    };
  }
}
