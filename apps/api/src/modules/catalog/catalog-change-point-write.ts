import type { CatalogChangePoint } from '@tmt/database';
import type { CatalogTouchedFunction, UpdateCatalogChangePointsInput } from '@tmt/shared';
import { chunked } from '../../common/lists/chunked.js';
import type { Tx } from '../../prisma/prisma.service.js';
import { touchedFunctions } from './catalog-change-point.mapper.js';
import { loadChangePoints, type ChangePointRow } from './catalog-change-points.queries.js';

/*
 * Writes of change points. The caller holds `lockSets` and `lockFunctions`, has checked the
 * functions, and marks the set itself.
 */

type Decided = Pick<
  CatalogChangePoint,
  'text' | 'decision' | 'reason' | 'decidedById' | 'decidedAt'
>;
type NewPoint = Decided & { functions: readonly CatalogTouchedFunction[] };
type PlacedPoint = NewPoint & { sortOrder: number };
export type WantedPoint = UpdateCatalogChangePointsInput['points'][number];

interface Author {
  userId: number;
  at: Date;
}

const rowKey = (functionId: number, controlPath: string) => `${functionId}:${controlPath}`;

const functionRows = (changePointId: number, functions: readonly CatalogTouchedFunction[]) =>
  functions.flatMap(({ functionId, controlPaths }) =>
    controlPaths.map((controlPath) => ({ changePointId, functionId, controlPath })),
  );

async function insertFunctions(tx: Tx, rows: ReturnType<typeof functionRows>): Promise<void> {
  for (const data of chunked(rows)) {
    await tx.catalogChangePointFunction.createMany({ data, skipDuplicates: true });
  }
}

async function insertPoints(
  tx: Tx,
  userId: number,
  configurationId: number,
  points: readonly PlacedPoint[],
): Promise<void> {
  if (points.length === 0) return;
  const created = await tx.catalogChangePoint.createManyAndReturn({
    data: points.map(({ text, decision, reason, sortOrder, decidedById, decidedAt }) => ({
      text,
      decision,
      reason,
      sortOrder,
      decidedById,
      decidedAt,
      configurationId,
      createdById: userId,
      updatedById: userId,
    })),
    select: { id: true, sortOrder: true },
  });
  const ids = new Map(created.map((p) => [p.sortOrder, p.id]));
  await insertFunctions(
    tx,
    points.flatMap((p) => functionRows(ids.get(p.sortOrder)!, p.functions)),
  );
}

/** Takes all points of a set back; they stay in the database. */
export async function withdrawPoints(
  tx: Tx,
  { userId, at }: Author,
  configurationId: number,
): Promise<void> {
  await tx.catalogChangePoint.updateMany({
    where: { configurationId, withdrawnAt: null },
    data: { withdrawnAt: at, updatedById: userId },
  });
}

/** Gives `toId` copies of the points of `fromId`, with who decided each and when. */
export async function copyPoints(
  tx: Tx,
  userId: number,
  fromId: number,
  toId: number,
): Promise<void> {
  const points = await loadChangePoints(tx, fromId);
  const copies = points.map((p, i): PlacedPoint => ({
    text: p.text,
    decision: p.decision,
    reason: p.reason,
    decidedById: p.decidedById,
    decidedAt: p.decidedAt,
    sortOrder: i + 1,
    functions: touchedFunctions(p).map(({ fn, controlPaths }) => ({
      functionId: fn.id,
      controlPaths,
    })),
  }));
  await insertPoints(tx, userId, toId, copies);
}

/** What an edit does to one stored point. */
interface PointEdit {
  text: boolean;
  /** The decision, its reason or what it is about: whoever changes it is who decided. */
  decided: boolean;
  added: ReturnType<typeof functionRows>;
  removed: ChangePointRow['functions'];
}

export function editOf(stored: ChangePointRow, wanted: WantedPoint): PointEdit {
  const wantedRows = functionRows(stored.id, wanted.functions);
  const before = new Set(stored.functions.map((f) => rowKey(f.functionId, f.controlPath)));
  const after = new Set(wantedRows.map((f) => rowKey(f.functionId, f.controlPath)));
  const added = wantedRows.filter((f) => !before.has(rowKey(f.functionId, f.controlPath)));
  const removed = stored.functions.filter((f) => !after.has(rowKey(f.functionId, f.controlPath)));
  return {
    text: stored.text !== wanted.text,
    decided:
      stored.decision !== wanted.decision ||
      stored.reason !== wanted.reason ||
      added.length > 0 ||
      removed.length > 0,
    added,
    removed,
  };
}

/** False when the list is the stored one, in the same order. */
export function changesPoints(
  stored: readonly ChangePointRow[],
  wanted: readonly WantedPoint[],
): boolean {
  if (stored.length !== wanted.length) return true;
  return wanted.some((w, i) => {
    const point = stored[i]!;
    if (point.id !== w.id) return true;
    const edit = editOf(point, w);
    return edit.text || edit.decided;
  });
}

/**
 * Makes `wanted` the points of a set, in its order: those with the id of a stored one are changed,
 * the others are new, and stored ones that are not named are withdrawn.
 */
export async function savePoints(
  tx: Tx,
  { userId, at }: Author,
  configurationId: number,
  stored: readonly ChangePointRow[],
  wanted: readonly WantedPoint[],
): Promise<void> {
  const named = new Set(wanted.map((w) => w.id));
  const gone = stored.filter((p) => !named.has(p.id)).map((p) => p.id);
  if (gone.length > 0) {
    await tx.catalogChangePoint.updateMany({
      where: { id: { in: gone } },
      data: { withdrawnAt: at, updatedById: userId },
    });
  }
  const byId = new Map(stored.map((p) => [p.id, p]));
  const decidedNow = { decidedById: userId, decidedAt: at };
  const fresh: PlacedPoint[] = [];
  for (const [i, { id, ...fields }] of wanted.entries()) {
    const sortOrder = i + 1;
    const point = id === null ? undefined : byId.get(id);
    if (!point) fresh.push({ ...fields, ...decidedNow, sortOrder });
    else await updatePoint(tx, userId, point, { id, ...fields }, sortOrder, decidedNow);
  }
  await insertPoints(tx, userId, configurationId, fresh);
}

async function updatePoint(
  tx: Tx,
  userId: number,
  stored: ChangePointRow,
  wanted: WantedPoint,
  sortOrder: number,
  decidedNow: Pick<Decided, 'decidedById' | 'decidedAt'>,
): Promise<void> {
  const edit = editOf(stored, wanted);
  if (!edit.text && !edit.decided && stored.sortOrder === sortOrder) return;
  const { text, decision, reason } = wanted;
  await tx.catalogChangePoint.update({
    where: { id: stored.id },
    data: {
      text,
      decision,
      reason,
      sortOrder,
      ...(edit.decided && decidedNow),
      updatedById: userId,
    },
  });
  for (const part of chunked(edit.removed)) {
    await tx.catalogChangePointFunction.deleteMany({
      where: {
        changePointId: stored.id,
        OR: part.map(({ functionId, controlPath }) => ({ functionId, controlPath })),
      },
    });
  }
  await insertFunctions(tx, edit.added);
}

/**
 * A merge: points that name the duplicate name the target instead, withdrawn ones too, because
 * their rows also keep the duplicate from being removed. A row the target has already stays one.
 */
export async function moveFunctionInPoints(
  tx: Tx,
  userId: number,
  fromId: number,
  targetId: number,
): Promise<void> {
  const rows = await tx.catalogChangePointFunction.findMany({ where: { functionId: fromId } });
  if (rows.length === 0) return;
  // The points people see change with it.
  await tx.catalogConfiguration.updateMany({
    where: {
      changePoints: { some: { withdrawnAt: null, functions: { some: { functionId: fromId } } } },
    },
    data: { updatedById: userId },
  });
  await insertFunctions(
    tx,
    rows.map((r) => ({ ...r, functionId: targetId })),
  );
  await tx.catalogChangePointFunction.deleteMany({ where: { functionId: fromId } });
}
