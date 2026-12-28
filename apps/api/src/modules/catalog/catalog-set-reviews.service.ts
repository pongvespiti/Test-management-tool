import { Injectable } from '@nestjs/common';
import type { CatalogConfiguration } from '@tmt/database';
import {
  catalogReviewValues,
  type CatalogSetDetailDTO,
  type CatalogTouchedFunction,
  type FinaliseCatalogSetInput,
  type ReopenCatalogSetInput,
  type UpdateCatalogChangePointsInput,
} from '@tmt/shared';
import type { AuthUser } from '../../common/types/auth.js';
import { PrismaService, type Tx } from '../../prisma/prisma.service.js';
import { LONG_TX } from '../library/library.errors.js';
import { toCatalogHistoryPoints } from './catalog-change-point.mapper.js';
import {
  changesPoints,
  editOf,
  savePoints,
  type WantedPoint,
  withdrawPoints,
} from './catalog-change-point-write.js';
import {
  loadChangePoints,
  loadFunctionRemoval,
  type ChangePointRow,
} from './catalog-change-points.queries.js';
import { namedClasses, reviewRows, type ReviewAction } from './catalog-change-rows.js';
import { CatalogHistoryService } from './catalog-history.service.js';
import { CatalogReaderService } from './catalog-reader.service.js';
import { lowerRunLabels } from './catalog-run-links.js';
import { setsChanged } from './catalog-set-conflicts.js';
import { loadSetDetail } from './catalog-set-detail.js';
import {
  loadClassesOfSet,
  loadReviewedSet,
  lockClassesOfSet,
  type ClassOfSetRow,
  type ReviewedSetRow,
} from './catalog-sets.queries.js';
import {
  functionRetired,
  recordChanged,
  setNotDevelop,
  setNotFinal,
  setNotReviewed,
} from './catalog.errors.js';
import { lockFunctions, lockSets } from './catalog.queries.js';

/** A set under the locks of a change, as the person saw it. */
interface OpenSet {
  set: ReviewedSetRow;
  /** Every class that uses or used it. */
  classes: ClassOfSetRow[];
  points: ChangePointRow[];
  userId: number;
  at: Date;
}

type FunctionRefs = readonly Pick<CatalogTouchedFunction, 'functionId'>[];

interface Change {
  action: ReviewAction;
  summary: (classes: string) => string;
  reason?: string;
  set: Pick<CatalogConfiguration, 'label' | 'finalisedAt' | 'finalisedById'>;
}

/**
 * The label of a set and its change points: Change to Final, Edit change points, Back to Develop.
 * The IDs, the periods and the spec stay as they are.
 */
@Injectable()
export class CatalogSetReviewsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly history: CatalogHistoryService,
    private readonly readers: CatalogReaderService,
  ) {}

  finalise(
    me: AuthUser,
    id: number,
    { points, classIds, updatedAt }: FinaliseCatalogSetInput,
  ): Promise<CatalogSetDetailDTO> {
    return this.inChange(me, id, updatedAt, async (tx, open) => {
      if (open.set.label === 'final') throw setNotDevelop();
      await assertNoOtherClass(tx, open, classIds);
      await assertFunctions(
        tx,
        points.flatMap((p) => p.functions),
      );
      const wanted = points.map((p) => ({ ...p, id: null }));
      await savePoints(tx, open, id, [], wanted);
      await this.save(tx, open, {
        action: 'finalised',
        summary: (classes) => `Changed the SW/EEPROM IDs of ${classes} to Final`,
        set: { label: 'final', finalisedAt: open.at, finalisedById: me.id },
      });
    });
  }

  /** The whole list, in its order. Who changed the set to Final, and when, stays. */
  updatePoints(
    me: AuthUser,
    id: number,
    { points: wanted, reason, updatedAt }: UpdateCatalogChangePointsInput,
  ): Promise<CatalogSetDetailDTO> {
    return this.inChange(me, id, updatedAt, async (tx, open) => {
      const { set, points: stored } = open;
      if (set.finalisedAt === null) throw setNotReviewed();
      const added = addedFunctions(set, stored, wanted);
      await assertFunctions(tx, added);
      if (!changesPoints(stored, wanted)) return;
      await savePoints(tx, open, id, stored, wanted);
      const { label, finalisedAt, finalisedById } = set;
      await this.save(tx, open, {
        action: 'points_changed',
        summary: (classes) => `Edited the change points of ${classes}`,
        reason,
        set: { label, finalisedAt, finalisedById },
      });
    });
  }

  /** Also for a set that was recorded as Final and never reviewed. Its Final runs become Develop. */
  reopen(
    me: AuthUser,
    id: number,
    { reason, updatedAt }: ReopenCatalogSetInput,
  ): Promise<CatalogSetDetailDTO> {
    return this.inChange(me, id, updatedAt, async (tx, open) => {
      if (open.set.label === 'develop') throw setNotFinal();
      await withdrawPoints(tx, open, id);
      await lowerRunLabels(tx, id);
      await this.save(tx, open, {
        action: 'reopened',
        summary: (classes) => `Changed the SW/EEPROM IDs of ${classes} back to Develop`,
        reason,
        set: { label: 'develop', finalisedAt: null, finalisedById: null },
      });
    });
  }

  /** Runs `change` under the locks, when the set is still the one the person saw. */
  private inChange(
    me: AuthUser,
    id: number,
    updatedAt: string,
    change: (tx: Tx, open: OpenSet) => Promise<void>,
  ): Promise<CatalogSetDetailDTO> {
    return this.prisma.db.$transaction(async (tx) => {
      await lockSets(tx);
      await lockFunctions(tx);
      await lockClassesOfSet(tx, id);
      const set = await loadReviewedSet(tx, id);
      // Before the label: the second of two people who finalise at once learns who was first.
      if (set.updatedAt.getTime() !== Date.parse(updatedAt)) throw changedSet(set);
      // Corrected away: no class has it any more, so the change would reach none.
      if (set.correctedToId !== null) throw changedSet(set);
      const classes = await loadClassesOfSet(tx, id);
      const points = await loadChangePoints(tx, id);
      await change(tx, { set, classes, points, userId: me.id, at: new Date() });
      return loadSetDetail(tx, id, await this.readers.of(tx, me));
    }, LONG_TX);
  }

  /** Saves the set itself, which marks it also when only points changed, and the history. */
  private async save(
    tx: Tx,
    { set, classes, points, userId }: OpenSet,
    { action, summary, reason, set: next }: Change,
  ): Promise<void> {
    await tx.catalogConfiguration.update({
      where: { id: set.id },
      data: { ...next, updatedById: userId },
    });
    const after = { ...set, ...next };
    const stored = await loadChangePoints(tx, set.id);
    const rows = reviewRows(set.id, classes, {
      action,
      before: catalogReviewValues(set, toCatalogHistoryPoints(set, points)),
      after: catalogReviewValues(after, toCatalogHistoryPoints(after, stored)),
      reason,
    });
    const named = namedClasses(classes.map((c) => c.code));
    await this.history.recordChange(tx, userId, summary(named), rows);
  }
}

/** 409; every write of a set says who and when in the set itself. */
const changedSet = ({ updatedBy, updatedAt }: ReviewedSetRow) =>
  recordChanged(updatedBy, updatedAt);

/** 409 when a class uses the set now that the person was not shown. */
async function assertNoOtherClass(
  tx: Tx,
  { set, classes }: OpenSet,
  classIds: readonly number[],
): Promise<void> {
  const others = classes
    .filter((c) => c.periods.some((p) => p.validTo === null) && !classIds.includes(c.id))
    .map((c) => c.id);
  if (others.length > 0) throw await setsChanged(tx, set, others);
}

/** What the edit adds to the points; 409 for a point the set does not have. */
function addedFunctions(
  set: ReviewedSetRow,
  stored: readonly ChangePointRow[],
  wanted: readonly WantedPoint[],
): FunctionRefs {
  const byId = new Map(stored.map((p) => [p.id, p]));
  return wanted.flatMap((w): FunctionRefs => {
    if (w.id === null) return w.functions;
    const point = byId.get(w.id);
    if (!point) throw changedSet(set);
    return editOf(point, w).added;
  });
}

/**
 * For functions that points name anew: 409 when one was deleted or merged since the person chose
 * it, 422 when it is retired.
 */
async function assertFunctions(tx: Tx, added: FunctionRefs): Promise<void> {
  if (added.length === 0) return;
  const all = await tx.catalogFunction.findMany({
    select: { id: true, name: true, retiredAt: true },
  });
  const byId = new Map(all.map((f) => [f.id, f]));
  const ids = [...new Set(added.map((f) => f.functionId))];
  const missing = ids.filter((id) => !byId.has(id));
  if (missing.length > 0) {
    const last = await loadFunctionRemoval(tx, missing);
    throw recordChanged(last?.user ?? null, last?.at ?? new Date());
  }
  const retired = ids.map((id) => byId.get(id)!).find((f) => f.retiredAt !== null);
  if (retired) throw functionRetired(retired.name);
}
