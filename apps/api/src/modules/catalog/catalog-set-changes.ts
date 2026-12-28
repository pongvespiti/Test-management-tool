import type { CatalogConfiguration } from '@tmt/database';
import {
  approveCatalogPeriod,
  catalogIdsOf,
  catalogPeriodWrites,
  catalogReviewValues,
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
import { toCatalogHistoryPoints } from './catalog-change-point.mapper.js';
import { loadChangePoints } from './catalog-change-points.queries.js';
import {
  type CatalogChangeRow,
  type CatalogOrigin,
  classSubject,
  reviewRows,
  TYPED,
} from './catalog-change-rows.js';
import { savePeriods, storedPeriods } from './catalog-periods.js';
import { hasRunsOf, moveRuns } from './catalog-run-links.js';
import { labelRefused, planRefused, setsChanged } from './catalog-set-conflicts.js';
import { findSetByIds } from './catalog-sets.queries.js';
import { nothingToCorrect } from './catalog.errors.js';
import type { ClassOfModelRow } from './catalog.queries.js';

/*
 * Every change of which set a class uses goes through here. The caller holds `lockSets` and
 * `lockFunctions` (change points name functions), then the lock of the classes, and writes the
 * history rows that are returned.
 */

export interface NewClassSet extends CatalogIds {
  label: CatalogSetLabel;
  validFrom: string | null;
}

/** An approved request: a set read before the current one started is added as an earlier one. */
export interface Reading {
  /** The day the unit was read. */
  readOn: string | null;
}

/**
 * The class uses the set with these IDs from `validFrom` on; the set is made when it is new. The
 * first history row is that of the class; a second one tells what a corrected-away record lost.
 */
export async function setClassConfiguration(
  tx: Tx,
  userId: number,
  cls: ClassOfModelRow,
  { validFrom, label, ...ids }: NewClassSet,
  origin: CatalogOrigin = TYPED,
  reading?: Reading,
): Promise<[CatalogChangeRow, ...CatalogChangeRow[]]> {
  const existing = await findSetByIds(tx, ids);
  const stored = storedPeriods(cls);
  const next = { configurationId: existing?.id ?? null, validFrom };
  const latest = latestCalendarDate(new Date());
  const plan = reading
    ? approveCatalogPeriod(stored, next, latest, reading.readOn)
    : recordCatalogPeriod(stored, next, latest);
  // Before the label: the current IDs with another label are the same set.
  if (!plan.ok) throw await planRefused(tx, cls, plan);
  if (isInOwnState(existing) && existing.label !== label)
    throw await labelRefused(tx, existing.label, existing);
  const { set, dropped } = await prepareSet(tx, userId, existing, ids, label);
  await savePeriods(tx, userId, cls, plan.periods, set.id, origin);
  // Null = the set is the current one now; else it was added before that one.
  const until = plan.periods.find(
    (p) => p.validFrom === validFrom && p.configurationId === next.configurationId,
  )?.validTo;
  const old = until ? undefined : cls.periods.find((p) => p.validTo === null);
  const recorded: CatalogChangeRow = {
    ...classSubject(cls, cls.model.code),
    action: 'recorded',
    before: old ? catalogSetValues(old.configuration, dateOnly(old.validFrom)) : null,
    after: { ...catalogSetValues(set, validFrom), ...(until && { validTo: until }) },
  };
  return dropped ? [recorded, ...reviewRows(set.id, [cls], dropped)] : [recorded];
}

/** Without a reason the correction comes from a request, which has its own. */
type Correction = Omit<CorrectCatalogSetInput, 'classIds' | 'reason'> &
  Partial<Pick<CorrectCatalogSetInput, 'reason'>>;

/**
 * Every period of `classes` with the `wrong` set gets the right one, and one period perhaps
 * another start. The runs of the classes move with it, also when no period has the wrong set. Returns
 * the right set and a history row for each class that changed, then those of what a corrected-away
 * record lost. After the last correction of the operation, call `linkWhenUnused`.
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
  const isOther = existing?.id !== wrong.id;
  for (const cls of classes) {
    if (isOther && !hasSet(cls, wrong.id) && hasRunsOf(cls, wrong.id)) {
      changes.push({ cls, periods: storedPeriods(cls) });
      continue;
    }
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
  const { set: right, dropped } = isInOwnState(existing)
    ? { set: existing, dropped: null }
    : await inheritReview(tx, userId, existing, ids, wrong);
  for (const { cls, periods } of changes) {
    await savePeriods(tx, userId, cls, periods, right.id, origin);
  }
  const changedIds = changes.map(({ cls }) => cls.id);
  await moveRuns(tx, userId, changedIds, wrong.id, right);
  const rows = changes.map(({ cls }) => correctedRow(cls, wrong, right, reason, period));
  const given = changes.map(({ cls }) => cls);
  return {
    right,
    rows: dropped ? [...rows, ...reviewRows(right.id, given, { ...dropped, reason })] : rows,
  };
}

type Reviewed = Pick<CatalogConfiguration, 'label' | 'finalisedAt' | 'finalisedById'>;

/** False for a record that was itself corrected away: used again, it counts as a new one. */
export const isInOwnState = (set: CatalogConfiguration | null): set is CatalogConfiguration =>
  set !== null && set.correctedToId === null;

/** The label a right set has or gets: its own, or that of the wrong one when it is new. */
export const correctedLabel = (
  existing: CatalogConfiguration | null,
  wrong: Pick<Reviewed, 'label'>,
) => (isInOwnState(existing) ? existing.label : wrong.label);

/**
 * The right set of a correction when it is new: a wrong ID says nothing about what changed in the
 * unit, so the label, the review and copies of the change points go with it. A record that was
 * corrected away (`existing`) loses what it had, and `dropped` tells it.
 */
async function inheritReview(
  tx: Tx,
  userId: number,
  existing: CatalogConfiguration | null,
  ids: CatalogIds,
  wrong: CatalogConfiguration,
): Promise<PreparedSet> {
  const { label, finalisedAt, finalisedById } = wrong;
  const review = { label, finalisedAt, finalisedById, updatedById: userId };
  if (!existing) {
    const data = { ...ids, ...review, createdById: userId };
    const set = await tx.catalogConfiguration.create({ data });
    await copyPoints(tx, userId, wrong.id, set.id);
    return { set, dropped: null };
  }
  // Read before they are withdrawn: the history keeps what goes.
  const before = await reviewValues(tx, existing);
  await withdrawPoints(tx, { userId, at: new Date() }, existing.id);
  const set = await tx.catalogConfiguration.update({
    where: { id: existing.id },
    data: { ...review, correctedToId: null },
  });
  await copyPoints(tx, userId, wrong.id, set.id);
  const after = await reviewValues(tx, set);
  // Undoing a mistake at once gives the set back what it had: nothing is lost then.
  const lost = losesState(existing, label) && JSON.stringify(before) !== JSON.stringify(after);
  return { set, dropped: lost ? { action: 'corrected', before, after } : null };
}

const reviewValues = async (tx: Tx, set: CatalogConfiguration) =>
  catalogReviewValues(set, toCatalogHistoryPoints(set, await loadChangePoints(tx, set.id)));

/** Whether a corrected-away record has something that its next use with `label` takes away. */
const losesState = (old: Reviewed, label: CatalogSetLabel): boolean =>
  old.label !== label || old.finalisedAt !== null;

const hasPeriod = (cls: ClassOfModelRow, id: number) => cls.periods.some((p) => p.id === id);

const hasSet = (cls: ClassOfModelRow, configurationId: number) =>
  cls.periods.some((p) => p.configurationId === configurationId);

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

/** What a corrected-away record had and loses when it is used again. */
type Dropped = Pick<CatalogChangeRow, 'before' | 'after'> & { action: 'recorded' | 'corrected' };

interface PreparedSet {
  set: CatalogConfiguration;
  dropped: Dropped | null;
}

/** The set to record, made when it is new. */
async function prepareSet(
  tx: Tx,
  userId: number,
  existing: CatalogConfiguration | null,
  ids: CatalogIds,
  label: CatalogSetLabel,
): Promise<PreparedSet> {
  if (isInOwnState(existing)) return { set: existing, dropped: null };
  if (existing) return startAnew(tx, userId, existing, label);
  const set = await tx.catalogConfiguration.create({
    data: { ...ids, label, createdById: userId, updatedById: userId },
  });
  return { set, dropped: null };
}

/**
 * A record that was corrected away was a typing mistake, so recorded again it counts as new: the
 * label of this recording, no review and none of the old change points.
 */
async function startAnew(
  tx: Tx,
  userId: number,
  old: CatalogConfiguration,
  label: CatalogSetLabel,
): Promise<PreparedSet> {
  // Read before they are withdrawn: the history keeps what goes.
  const before = await reviewValues(tx, old);
  await withdrawPoints(tx, { userId, at: new Date() }, old.id);
  const set = await tx.catalogConfiguration.update({
    where: { id: old.id },
    data: {
      label,
      finalisedAt: null,
      finalisedById: null,
      correctedToId: null,
      updatedById: userId,
    },
  });
  const dropped: Dropped = { action: 'recorded', before, after: catalogReviewValues(set, null) };
  return { set, dropped: losesState(old, label) ? dropped : null };
}

/**
 * Marks the wrong set as corrected away, pointing at the right one, when no period of any class and
 * no run has it. Not between the corrections of one operation: a set can get a class back from the
 * next one.
 */
export async function linkWhenUnused(
  tx: Tx,
  userId: number,
  wrongId: number,
  rightId: number,
): Promise<void> {
  if (rightId === wrongId) return;
  const where = { configurationId: wrongId };
  if ((await tx.catalogClassConfiguration.count({ where })) > 0) return;
  if ((await tx.runConfiguration.count({ where })) > 0) return;
  await tx.catalogConfiguration.update({
    where: { id: wrongId },
    data: { correctedToId: rightId, updatedById: userId },
  });
}

function correctedValues(
  wrong: CatalogConfiguration,
  right: CatalogConfiguration,
  start: { before: string | null; after: string | null } | undefined,
): Pick<CatalogChangeRow, 'before' | 'after'> {
  if (start) {
    return {
      before: catalogSetValues(wrong, start.before),
      after: catalogSetValues(right, start.after),
    };
  }
  return {
    before: { ...catalogIdsOf(wrong), label: wrong.label },
    after: { ...catalogIdsOf(right), label: right.label },
  };
}

/**
 * One row per class, also when several of its periods had the wrong set. The start is that of the
 * period in the request, else of the newest one, as the person sees it: before neighbours join.
 * There is none when only runs of the class had the wrong set.
 */
function correctedRow(
  cls: ClassOfModelRow,
  wrong: CatalogConfiguration,
  right: CatalogConfiguration,
  reason: string | undefined,
  period: Correction['period'],
): CatalogChangeRow {
  const named = cls.periods.find((p) => p.id === period?.id);
  const shown = named ?? cls.periods.find((p) => p.configurationId === wrong.id);
  return {
    ...classSubject(cls, cls.model.code),
    action: 'corrected',
    ...correctedValues(
      wrong,
      right,
      shown && {
        before: dateOnly(shown.validFrom),
        after: period && named ? period.validFrom : dateOnly(shown.validFrom),
      },
    ),
    reason,
  };
}
