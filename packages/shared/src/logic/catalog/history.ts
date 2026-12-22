import type { CatalogHistoryEntryDTO, CatalogHistoryValues, CatalogSetDTO } from '../../dto';
import { catalogIdsOf } from './ids';

/** One change of the history screen: everything saved together. */
export interface CatalogHistoryGroup {
  operationId: string;
  at: string;
  user: CatalogHistoryEntryDTO['user'];
  source: CatalogHistoryEntryDTO['source'];
  /** The reason when all rows have the same one, otherwise null (read it on the rows). */
  reason: string | null;
  /** In the order they were written: the model before its classes. */
  entries: CatalogHistoryEntryDTO[];
}

/** Joins the rows of one operation; the groups keep the order of the entries (newest first). */
export function groupCatalogHistory(
  entries: readonly CatalogHistoryEntryDTO[],
): CatalogHistoryGroup[] {
  const byOperation = new Map<string, CatalogHistoryEntryDTO[]>();
  for (const entry of entries) {
    const rows = byOperation.get(entry.operationId);
    if (rows) rows.push(entry);
    else byOperation.set(entry.operationId, [entry]);
  }
  return [...byOperation].map(([operationId, rows]) => {
    const { at, user, source, reason } = rows[0]!;
    return {
      operationId,
      at,
      user,
      source,
      reason: rows.every((r) => r.reason === reason) ? reason : null,
      entries: rows.toSorted((a, b) => a.id - b.id),
    };
  });
}

/** Before and after of one changed value: both hold the same single key. */
export interface CatalogValueChange {
  before: CatalogHistoryValues;
  after: CatalogHistoryValues;
}

function sameValue(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

/**
 * The values that `next` changes in `current`, one entry per value, as the history stores them.
 * A key that is missing or undefined in `next` does not change.
 */
export function catalogValueChanges(
  current: CatalogHistoryValues,
  next: CatalogHistoryValues,
): CatalogValueChange[] {
  return (Object.keys(next) as (keyof CatalogHistoryValues)[])
    .filter((key) => next[key] !== undefined && !sameValue(current[key], next[key]))
    .map((key) => ({ before: { [key]: current[key] }, after: { [key]: next[key] } }));
}

/** Values of a `recorded` or `corrected` row: the four IDs, the label and the start. */
export function catalogSetValues(
  set: Omit<CatalogSetDTO, 'id'>,
  validFrom: string | null,
): CatalogHistoryValues {
  return { ...catalogIdsOf(set), label: set.label, validFrom };
}

/** True for a row that gives a market status; a class made "as the model" gives none. */
function setsMarketStatus({ action, after }: CatalogHistoryEntryDTO): boolean {
  if (after?.marketStatus === undefined) return false;
  return action !== 'created' || after.marketStatus !== null;
}

/**
 * The newest row that set the market status of the model or of one of its classes, for "Last
 * changed". `entries` = the history of one model, newest first.
 */
export function lastMarketStatusChange(
  entries: readonly CatalogHistoryEntryDTO[],
): CatalogHistoryEntryDTO | null {
  return entries.find(setsMarketStatus) ?? null;
}
