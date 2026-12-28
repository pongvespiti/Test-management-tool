import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { type CatalogImport, Prisma } from '@tmt/database';
import type {
  CatalogHistoryEntryDTO,
  CatalogHistoryQuery,
  CatalogHistoryValues,
} from '@tmt/shared';
import type { AuthUser } from '../../common/types/auth.js';
import { chunked } from '../../common/lists/chunked.js';
import { PrismaService, type Tx } from '../../prisma/prisma.service.js';
import { ActivityService } from '../activity/activity.service.js';
import {
  fromImport,
  TYPED,
  type CatalogChangeRow,
  type CatalogOrigin,
} from './catalog-change-rows.js';
import { loadHistory, loadHistorySizes } from './catalog-history.queries.js';
import { CatalogReaderService } from './catalog-reader.service.js';
import { toCatalogHistoryEntryDTO } from './catalog.mapper.js';

const json = (values: CatalogHistoryValues | null) =>
  values === null ? Prisma.DbNull : (values as Prisma.InputJsonValue);

@Injectable()
export class CatalogHistoryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activity: ActivityService,
    private readonly readers: CatalogReaderService,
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
    origin: CatalogOrigin = TYPED,
  ): Promise<void> {
    const operationId = await insertRows(tx, userId, rows, origin);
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

  /** The history of an import, which can be empty, and its line in the activity log. */
  async recordImport(
    tx: Tx,
    userId: number,
    { id, fileName }: Pick<CatalogImport, 'id' | 'fileName'>,
    rows: readonly CatalogChangeRow[],
  ): Promise<void> {
    const operationId = await insertRows(tx, userId, rows, fromImport(id));
    await this.activity.log(tx, {
      projectId: null,
      userId,
      entityType: 'catalog_import',
      entityId: id,
      action: 'imported',
      summary: `Imported AC models from ${fileName}`,
      data: { operationId },
    });
  }

  async list(me: AuthUser, q: CatalogHistoryQuery): Promise<CatalogHistoryEntryDTO[]> {
    const rows = await loadHistory(this.prisma.db, q);
    const sizeOf = await loadHistorySizes(this.prisma.db, rows);
    const reader = await this.readers.of(this.prisma.db, me);
    return rows.map((r) => toCatalogHistoryEntryDTO(r, sizeOf(r), reader));
  }
}

/** Saves the rows as one operation and returns its id. */
async function insertRows(
  tx: Tx,
  userId: number,
  rows: readonly CatalogChangeRow[],
  origin: CatalogOrigin,
): Promise<string> {
  const operationId = randomUUID();
  // Not the default of the column: that is the start of the transaction, before it waited.
  const at = new Date();
  for (const part of chunked(rows)) {
    await tx.catalogChange.createMany({
      data: part.map((r) => ({
        ...r,
        ...origin,
        operationId,
        before: json(r.before),
        after: json(r.after),
        userId,
        at,
      })),
    });
  }
  return operationId;
}
