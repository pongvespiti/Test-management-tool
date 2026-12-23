import type { CatalogConfiguration } from '@tmt/database';
import {
  catalogIdsOf,
  catalogPeriodWrites,
  catalogSetValues,
  correctCatalogPeriods,
  latestCalendarDate,
  recordCatalogPeriod,
  type CatalogIds,
  type CatalogPeriodSpan,
  type CatalogSetLabel,
  type CorrectCatalogSetInput,
} from '@tmt/shared';
import { dateOnly } from '../../common/users/user-refs.js';
import type { Tx } from '../../prisma/prisma.service.js';
import { copyPoints, withdrawPoints } from './catalog-change-point-write.js';
import {
  type CatalogChangeRow,
  type CatalogOrigin,
  classSubject,
  TYPED,
} from './catalog-change-rows.js';
import { savePeriods, storedPeriods } from './catalog-periods.js';
import { labelRefused, planRefused, setsChanged } from './catalog-set-conflicts.js';
import { findSetByIds } from './catalog-sets.queries.js';
import { nothingToCorrect } from './catalog.errors.js';
import type { ClassOfModelRow } from './catalog.queries.js';

/*
 * Every change of which set a class uses goes through here. The caller holds `lockSets`, for a
 * correction also `lockFunctions`, and then the lock of the classes, and writes the history rows
 * that are returned.
 */

export interface NewClassSet extends CatalogIds {
  label: CatalogSetLabel;
  validFrom: string | null;
}

/** The class uses the set with these IDs from `validFrom` on; the set is made when it is new. */
export async function setClassConfiguration(
  tx: Tx,
  userId: number,
  cls: ClassOfModelRow,
  { validFrom, label, ...ids }: NewClassSet,
  origin: CatalogOrigin = TYPED,
): Promise<CatalogChangeRow> {
  const existing = await findSetByIds(tx, ids);
  const plan = recordCatalogPeriod(
    storedPeriods(cls),
    { configurationId: existing?.id ?? null, validFrom },
    latestCalendarDate(new Date()),
  );
  // Before the label: the current IDs with another label are the same set.
  if (!plan.ok) throw await planRefused(tx, cls, plan);
  if (existing && existing.label !== label) throw await labelRefused(tx, existing.label, existing);
  const set = await prepareSet(tx, userId, existing, ids, label);
  await savePeriods(tx, userId, cls, plan.periods, set.id, origin);
  const old = cls.periods.find((p) => p.validTo === null);
  return {
    ...classSubject(cls, cls.model.code),
    action: 'recorded',
    before: old ? catalogSetValues(old.configuration, dateOnly(old.validFrom)) : null,
    after: catalogSetValues(set, validFrom),
  };
}

type Correction = Omit<CorrectCatalogSetInput, 'classIds'>;

/**
 * Every period of `classes` with the `wrong` set gets the right one, and one period perhaps
 * another start. Returns the right set and a history row for each class that changed.
 */
export async function correctClassConfigurations(
  tx: Tx,
  userId: number,
  classes: readonly ClassOfModelRow[],
  wrong: CatalogConfiguration,
  { reason, label, period, ...typed }: Correction,
  origin: CatalogOrigin = TYPED,
): Promise<{ right: CatalogConfiguration; rows: CatalogChangeRow[] }> {
  const ids = catalogIdsOf(typed);
  const existing = await findSetByIds(tx, ids);
  const changes: { cls: ClassOfModelRow; periods: CatalogPeriodSpan[] }[] = [];
  for (const cls of classes) {
    const periods = await correctedPeriods(tx, cls, wrong.id, existing?.id ?? null, period);
    if (catalogPeriodWrites(storedPeriods(cls), periods).length > 0) changes.push({ cls, periods });
  }
  if (period && !classes.some((cls) => hasPeriod(cls, period.id))) {
    // The period is gone, and with it which class had it.
    const classIds = classes.map((cls) => cls.id);
    throw await setsChanged(tx, classes[0]!, classIds);
  }
  if (changes.length === 0) throw nothingToCorrect();

  const possible = correctedLabel(existing, wrong);
  if (possible !== (label ?? wrong.label)) throw await labelRefused(tx, possible, existing);
  const right = isInOwnState(existing)
    ? existing
    : await inheritReview(tx, userId, existing, ids, wrong);
  for (const { cls, periods } of changes) {
    await savePeriods(tx, userId, cls, periods, right.id, origin);
  }
  if (right.id !== wrong.id) await linkWhenUnused(tx, userId, wrong.id, right.id);
  return {
    right,
    rows: changes.map(({ cls }) => correctedRow(cls, wrong, right, reason, period)),
  };
}

type Reviewed = Pick<CatalogConfiguration, 'label' | 'finalisedAt' | 'finalisedById'>;

/** False for a record that was itself corrected away: used again, it counts as a new one. */
const isInOwnState = (set: CatalogConfiguration | null): set is CatalogConfiguration =>
  set !== null && set.correctedToId === null;

/** The label a right set has or gets: its own, or that of the wrong one when it is new. */
export const correctedLabel = (
  existing: CatalogConfiguration | null,
  wrong: Pick<Reviewed, 'label'>,
) => (isInOwnState(existing) ? existing.label : wrong.label);

/**
 * The right set of a correction when it is new: a wrong ID says nothing about what changed in the
 * unit, so the label, the review and copies of the change points go with it. A record that was
 * corrected away (`existing`) loses what it had.
 */
async function inheritReview(
  tx: Tx,
  userId: number,
  existing: CatalogConfiguration | null,
  ids: CatalogIds,
  wrong: CatalogConfiguration,
): Promise<CatalogConfiguration> {
  const { label, finalisedAt, finalisedById } = wrong;
  const review = { label, finalisedAt, finalisedById, updatedById: userId };
  if (existing) await withdrawPoints(tx, { userId, at: new Date() }, existing.id);
  const right = existing
    ? await tx.catalogConfiguration.update({
        where: { id: existing.id },
        data: { ...review, correctedToId: null },
      })
    : await tx.catalogConfiguration.create({ data: { ...ids, ...review, createdById: userId } });
  await copyPoints(tx, userId, wrong.id, right.id);
  return right;
}

const hasPeriod = (cls: ClassOfModelRow, id: number) => cls.periods.some((p) => p.id === id);

async function correctedPeriods(
  tx: Tx,
  cls: ClassOfModelRow,
  wrongId: number,
  rightId: number | null,
  period: Correction['period'],
): Promise<CatalogPeriodSpan[]> {
  // The new start concerns only the class that has the period.
  const start = period &&
    hasPeriod(cls, period.id) && { periodId: period.id, validFrom: period.validFrom };
  const plan = correctCatalogPeriods(
    storedPeriods(cls),
    { wrongId, rightId, ...(start && { start }) },
    latestCalendarDate(new Date()),
  );
  if (!plan.ok) throw await planRefused(tx, cls, plan);
  return plan.periods;
}

/** The set to use, made when it is new. In use again, it is no longer a corrected record. */
async function prepareSet(
  tx: Tx,
  userId: number,
  existing: CatalogConfiguration | null,
  ids: CatalogIds,
  label: CatalogSetLabel,
): Promise<CatalogConfiguration> {
  if (!existing) {
    return tx.catalogConfiguration.create({
      data: { ...ids, label, createdById: userId, updatedById: userId },
    });
  }
  if (existing.correctedToId === null) return existing;
  return tx.catalogConfiguration.update({
    where: { id: existing.id },
    data: { correctedToId: null, updatedById: userId },
  });
}

/** Points the wrong set at the right one once no period of any class has it. */
async function linkWhenUnused(
  tx: Tx,
  userId: number,
  wrongId: number,
  rightId: number,
): Promise<void> {
  const used = await tx.catalogClassConfiguration.count({ where: { configurationId: wrongId } });
  if (used > 0) return;
  await tx.catalogConfiguration.update({
    where: { id: wrongId },
    data: { correctedToId: rightId, updatedById: userId },
  });
}

/**
 * One row per class, also when several of its periods had the wrong set. The start is that of the
 * period in the request, else of the newest one, as the person sees it: before neighbours join.
 */
function correctedRow(
  cls: ClassOfModelRow,
  wrong: CatalogConfiguration,
  right: CatalogConfiguration,
  reason: string,
  period: Correction['period'],
): CatalogChangeRow {
  const named = cls.periods.find((p) => p.id === period?.id);
  const shown = named ?? cls.periods.find((p) => p.configurationId === wrong.id)!;
  const start = dateOnly(shown.validFrom);
  return {
    ...classSubject(cls, cls.model.code),
    action: 'corrected',
    before: catalogSetValues(wrong, start),
    after: catalogSetValues(right, period && named ? period.validFrom : start),
    reason,
  };
}
