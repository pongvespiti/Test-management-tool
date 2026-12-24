import type { CatalogConfiguration } from '@tmt/database';
import {
  CATALOG_CONTROL_PATHS,
  changePointEffect,
  compareCatalogFunctions,
  type CatalogChangePointCounts,
  type CatalogChangePointDTO,
  type CatalogControlPath,
  type CatalogHistoryPoint,
} from '@tmt/shared';
import type { ChangePointRow } from './catalog-change-points.queries.js';

type StoredFunction = ChangePointRow['functions'][number]['function'];

interface Touched {
  fn: StoredFunction;
  controlPaths: CatalogControlPath[];
}

/** One entry per function with its paths; the database has a row for each path. */
export function touchedFunctions({ functions }: Pick<ChangePointRow, 'functions'>): Touched[] {
  const byId = new Map<number, { fn: StoredFunction; paths: Set<CatalogControlPath> }>();
  for (const { function: fn, controlPath } of functions) {
    const found = byId.get(fn.id);
    if (found) found.paths.add(controlPath);
    else byId.set(fn.id, { fn, paths: new Set([controlPath]) });
  }
  return [...byId.values()]
    .toSorted((a, b) => compareCatalogFunctions(a.fn, b.fn))
    .map(({ fn, paths }) => ({
      fn,
      controlPaths: CATALOG_CONTROL_PATHS.filter((path) => paths.has(path)),
    }));
}

export function toCatalogChangePointDTO(p: ChangePointRow): CatalogChangePointDTO {
  return {
    id: p.id,
    text: p.text,
    decision: p.decision,
    reason: p.reason,
    functions: touchedFunctions(p).map(({ fn, controlPaths }) => ({
      functionId: fn.id,
      controlPaths,
      name: fn.name,
      nameTh: fn.nameTh,
      groupName: fn.groupName,
      retired: fn.retiredAt !== null,
    })),
    decidedBy: p.decidedBy,
    decidedAt: p.decidedAt.toISOString(),
  };
}

/** A point as the history keeps it, with the function names of now. */
function toCatalogHistoryPoint(p: ChangePointRow): CatalogHistoryPoint {
  return {
    text: p.text,
    decision: p.decision,
    reason: p.reason,
    functions: touchedFunctions(p).map(({ fn, controlPaths }) => ({
      functionId: fn.id,
      name: fn.name,
      controlPaths,
    })),
  };
}

/** The points of one side of a history row; null = the set had no review, or has none now. */
export const toCatalogHistoryPoints = (
  set: Pick<CatalogConfiguration, 'finalisedAt'>,
  points: readonly ChangePointRow[],
): CatalogHistoryPoint[] | null =>
  set.finalisedAt === null ? null : points.map(toCatalogHistoryPoint);

export function changePointCounts(
  points: readonly Pick<ChangePointRow, 'decision'>[],
): CatalogChangePointCounts {
  return changePointEffect(points.map(({ decision }) => ({ decision, functions: [] }))).counts;
}
