import type { Prisma } from '@tmt/database';
import type { CatalogHistoryQuery } from '@tmt/shared';
import type { Db } from '../../prisma/prisma.service.js';
import { EVIDENCE_INCLUDE } from './catalog-evidence.queries.js';

const HISTORY_INCLUDE = {
  user: { select: { id: true, username: true, displayName: true } },
  import: { select: { id: true, fileName: true } },
  proposal: { include: EVIDENCE_INCLUDE },
  class: { select: { size: { select: { size: true } } } },
} satisfies Prisma.CatalogChangeInclude;

export type HistoryRow = Prisma.CatalogChangeGetPayload<{ include: typeof HISTORY_INCLUDE }>;

/** Rows of the history, newest first; each filter also works alone. */
export function loadHistory(db: Db, q: CatalogHistoryQuery): Promise<HistoryRow[]> {
  return db.catalogChange.findMany({
    where: {
      ...(q.modelId !== undefined && { modelId: q.modelId }),
      ...(q.entityType && { entityType: q.entityType }),
      ...(q.entityId !== undefined && { entityId: q.entityId }),
    },
    include: HISTORY_INCLUDE,
    orderBy: [{ at: 'desc' }, { id: 'desc' }],
  });
}

type Entity = Pick<HistoryRow, 'entityType' | 'entityId'>;

const entityKey = (e: Entity) => `${e.entityType}:${e.entityId}`;

const sizeOf = (values: Prisma.JsonValue): number | undefined =>
  (values as { size?: number } | null)?.size;

/**
 * Finds the size a row is about, also after the class or size was deleted: then it comes from the
 * row that created or deleted it.
 */
export async function loadHistorySizes(
  db: Db,
  rows: readonly HistoryRow[],
): Promise<(row: HistoryRow) => number | null> {
  const unknown = new Map<string, Entity>(
    rows
      .filter((r) => (r.entityType === 'class' || r.entityType === 'size') && !r.class)
      .map((r) => [entityKey(r), { entityType: r.entityType, entityId: r.entityId }]),
  );
  const found = new Map<string, number>();
  if (unknown.size > 0) {
    const snapshots = await db.catalogChange.findMany({
      where: { action: { in: ['created', 'deleted'] }, OR: [...unknown.values()] },
      select: { entityType: true, entityId: true, before: true, after: true },
    });
    for (const s of snapshots) {
      const size = sizeOf(s.after) ?? sizeOf(s.before);
      if (size !== undefined) found.set(entityKey(s), size);
    }
  }
  return (row) => {
    // A server value has a copy of its own, so its text stays as it was.
    const copied =
      row.entityType === 'server_value' ? (sizeOf(row.after) ?? sizeOf(row.before)) : undefined;
    return copied ?? row.class?.size.size ?? found.get(entityKey(row)) ?? null;
  };
}
