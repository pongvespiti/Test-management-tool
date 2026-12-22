/**
 * Which set a class uses from when to when. The rules work on the list of periods of one class and
 * return the list as it should become; `catalogPeriodWrites` says how the database gets there.
 *
 * Dates are `YYYY-MM-DD`. `validFrom` null = always before; `validTo` = the first day that no
 * longer counts, null = in use now.
 */
import type { CatalogPeriodOverlapDetails } from '../../dto';
import { shiftCalendarDate } from './dates';

export interface CatalogPeriodSpan {
  /** Null = a set that does not exist yet (at most one per change). */
  configurationId: number | null;
  validFrom: string | null;
  validTo: string | null;
}

export interface CatalogStoredPeriod extends CatalogPeriodSpan {
  id: number;
  configurationId: number;
}

export type CatalogPeriodPlan =
  | { ok: true; periods: CatalogPeriodSpan[] }
  | { ok: false; problem: 'same_set' | 'start_required' | 'not_used' }
  | ({ ok: false; problem: 'overlap' } & CatalogPeriodOverlapDetails);

const span = ({ configurationId, validFrom, validTo }: CatalogPeriodSpan): CatalogPeriodSpan => ({
  configurationId,
  validFrom,
  validTo,
});

/** Oldest first; an unknown start stands before every date. */
const byStart = (a: CatalogPeriodSpan, b: CatalogPeriodSpan) =>
  (a.validFrom ?? '').localeCompare(b.validFrom ?? '');

const isOutside = (start: string, earliest: string | null, latest: string) =>
  (earliest !== null && start < earliest) || start > latest;

const overlap = (earliestStart: string | null, latestStart: string): CatalogPeriodPlan => ({
  ok: false,
  problem: 'overlap',
  earliestStart,
  latestStart,
});

/** Periods that touch and have the same set become one. */
function joinNeighbours(periods: readonly CatalogPeriodSpan[]): CatalogPeriodSpan[] {
  const joined: CatalogPeriodSpan[] = [];
  for (const period of periods) {
    const last = joined.at(-1);
    if (
      last &&
      last.configurationId === period.configurationId &&
      last.validTo !== null &&
      last.validTo === period.validFrom
    ) {
      last.validTo = period.validTo;
    } else {
      joined.push(span(period));
    }
  }
  return joined;
}

/** The starts a new set can have: from the start of the last period to `latestDate`. */
export function catalogStartRange(
  stored: readonly CatalogPeriodSpan[],
  latestDate: string,
): CatalogPeriodOverlapDetails {
  const last = stored.toSorted(byStart).at(-1);
  return {
    earliestStart: last ? (last.validTo ?? last.validFrom) : null,
    latestStart: latestDate,
  };
}

/**
 * The class gets a set from `validFrom` on. A later start closes the current period; the same start
 * replaces its set. `latestDate` = `latestCalendarDate(now)`.
 */
export function recordCatalogPeriod(
  stored: readonly CatalogStoredPeriod[],
  next: Pick<CatalogPeriodSpan, 'configurationId' | 'validFrom'>,
  latestDate: string,
): CatalogPeriodPlan {
  const periods = stored.toSorted(byStart).map(span);
  const last = periods.at(-1);
  const current = last?.validTo === null ? last : undefined;
  if (current && current.configurationId === next.configurationId) {
    return { ok: false, problem: 'same_set' };
  }
  if (last && next.validFrom === null) return { ok: false, problem: 'start_required' };

  const { earliestStart: earliest } = catalogStartRange(stored, latestDate);
  if (next.validFrom !== null && isOutside(next.validFrom, earliest, latestDate)) {
    return overlap(earliest, latestDate);
  }
  if (current) {
    if (current.validFrom === next.validFrom) periods.pop();
    else current.validTo = next.validFrom;
  }
  return { ok: true, periods: joinNeighbours([...periods, { ...next, validTo: null }]) };
}

export interface CatalogPeriodCorrection {
  wrongId: number;
  /** The same as `wrongId` when only the start is wrong. */
  rightId: number | null;
  /** The new start of one period that has the wrong set. */
  start?: { periodId: number; validFrom: string | null };
}

/**
 * Every period with the wrong set gets the right one; a new start also moves the end of the period
 * before it. `not_used`: the class, or the period of `start`, does not have the wrong set (any more).
 */
export function correctCatalogPeriods(
  stored: readonly CatalogStoredPeriod[],
  { wrongId, rightId, start }: CatalogPeriodCorrection,
  latestDate: string,
): CatalogPeriodPlan {
  const sorted = stored.toSorted(byStart);
  const periods = sorted.map(span);
  if (!periods.some((p) => p.configurationId === wrongId))
    return { ok: false, problem: 'not_used' };

  if (start) {
    const index = sorted.findIndex((p) => p.id === start.periodId && p.configurationId === wrongId);
    const period = periods[index];
    if (!period) return { ok: false, problem: 'not_used' };
    const previous = periods[index - 1];
    if (period.validFrom !== start.validFrom) {
      const earliest = previous?.validFrom ? shiftCalendarDate(previous.validFrom, 1) : null;
      const lastDay = period.validTo && shiftCalendarDate(period.validTo, -1);
      const latest = lastDay !== null && lastDay < latestDate ? lastDay : latestDate;
      const fits =
        start.validFrom === null ? !previous : !isOutside(start.validFrom, earliest, latest);
      if (!fits) return overlap(earliest, latest);
      period.validFrom = start.validFrom;
      if (previous) previous.validTo = start.validFrom;
    }
  }
  for (const p of periods) if (p.configurationId === wrongId) p.configurationId = rightId;
  return { ok: true, periods: joinNeighbours(periods) };
}

export type CatalogPeriodWrite =
  | { kind: 'remove'; id: number }
  | { kind: 'end'; id: number; validTo: string | null }
  | ({ kind: 'create' } & CatalogPeriodSpan);

const endsLater = (a: string | null, b: string | null) => b !== null && (a === null || a > b);

/**
 * The writes that turn the stored periods into the wanted ones. Done one by one in this order
 * (remove, shorten, lengthen, create) no two periods ever overlap. Empty = nothing changes.
 *
 * A period stays the same row only while its set and its start stay; otherwise it is written anew.
 * So a period id someone saw is no longer there once another set or start was saved.
 */
export function catalogPeriodWrites(
  stored: readonly CatalogStoredPeriod[],
  wanted: readonly CatalogPeriodSpan[],
): CatalogPeriodWrite[] {
  const same = (a: CatalogPeriodSpan, b: CatalogPeriodSpan) =>
    a.configurationId === b.configurationId && a.validFrom === b.validFrom;
  const removed: CatalogPeriodWrite[] = [];
  const shortened: CatalogPeriodWrite[] = [];
  const lengthened: CatalogPeriodWrite[] = [];
  for (const old of stored) {
    const kept = wanted.find((w) => same(old, w));
    if (!kept) removed.push({ kind: 'remove', id: old.id });
    else if (kept.validTo !== old.validTo) {
      const list = endsLater(kept.validTo, old.validTo) ? lengthened : shortened;
      list.push({ kind: 'end', id: old.id, validTo: kept.validTo });
    }
  }
  const created = wanted
    .filter((w) => !stored.some((old) => same(old, w)))
    .map((w): CatalogPeriodWrite => ({ kind: 'create', ...span(w) }));
  return [...removed, ...shortened, ...lengthened, ...created];
}
