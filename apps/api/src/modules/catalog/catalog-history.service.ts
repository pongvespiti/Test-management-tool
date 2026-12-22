import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@tmt/database';
import type {
  CatalogHistoryEntryDTO,
  CatalogHistoryQuery,
  CatalogHistoryValues,
} from '@tmt/shared';
import { PrismaService, type Tx } from '../../prisma/prisma.service.js';
import { ActivityService } from '../activity/activity.service.js';
import type { CatalogChangeRow } from './catalog-change-rows.js';
import { loadHistory, loadHistorySizes } from './catalog-history.queries.js';
import { toCatalogHistoryEntryDTO } from './catalog.mapper.js';

const json = (values: CatalogHistoryValues | null) =>
  values === null ? Prisma.DbNull : (values as Prisma.InputJsonValue);

@Injectable()
export class CatalogHistoryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activity: ActivityService,
  ) {}

  /**
   * Writes the history of one operation and its line in the activity log, in the transaction of
   * the change. The first row is the record the person changed. Before a delete, call it first:
   * the rows point at the record until it goes.
   */
  async recordChange(
    tx: Tx,
    userId: number,
    summary: string,
    rows: readonly [CatalogChangeRow, ...CatalogChangeRow[]],
  ): Promise<void> {
    const operationId = randomUUID();
    // Not the default of the column: that is the start of the transaction, before it waited.
    const at = new Date();
    await tx.catalogChange.createMany({
      data: rows.map((r) => ({
        ...r,
        operationId,
        before: json(r.before),
        after: json(r.after),
        userId,
        at,
      })),
    });
    const { entityType, entityId, action } = rows[0];
    await this.activity.log(tx, {
      projectId: null,
      userId,
      entityType: `catalog_${entityType}`,
      entityId,
      action,
      summary,
      data: { operationId },
    });
  }

  async list(q: CatalogHistoryQuery): Promise<CatalogHistoryEntryDTO[]> {
    const rows = await loadHistory(this.prisma.db, q);
    const sizeOf = await loadHistorySizes(this.prisma.db, rows);
    return rows.map((r) => toCatalogHistoryEntryDTO(r, sizeOf(r)));
  }
}
