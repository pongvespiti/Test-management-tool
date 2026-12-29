/** Pure rules of the assign panel: what the ticked runs are, and each load before and after. */
import {
  isRunOverdue,
  type TeamLoadRowDTO,
  type TeamReleaseChoice,
  type UserRef,
} from '@tmt/shared';
import type { TeamPick } from './picks';
import { otherActiveLeft } from './team-model';

/** What happens to the due date with a hand-out. */
export type DueChoice = { mode: 'keep' } | { mode: 'date'; date: string } | { mode: 'clear' };

export const newDueDate = (pick: TeamPick, due: DueChoice): string | null =>
  due.mode === 'keep' ? pick.dueDate : due.mode === 'date' ? due.date : null;

export interface PersonCount {
  user: UserRef;
  count: number;
}

function countBy(entries: readonly { user: UserRef; count: number }[]): PersonCount[] {
  const found = new Map<number, PersonCount>();
  for (const { user, count } of entries) {
    const seen = found.get(user.id);
    found.set(user.id, { user, count: count + (seen?.count ?? 0) });
  }
  return [...found.values()].toSorted((a, b) =>
    a.user.displayName.localeCompare(b.user.displayName),
  );
}

/** Count of runs, cases and time (moving cases only), where they come from, and what stays. */
export function summarize(picks: readonly TeamPick[]) {
  return {
    runs: picks.length,
    cases: picks.reduce((sum, p) => sum + p.movingCases, 0),
    minutes: picks.reduce((sum, p) => sum + p.movingMinutes, 0),
    about: picks.some((p) => p.movingWithoutEstimate > 0),
    overdue: picks.filter((p) => p.overdue).length,
    noTester: picks.filter((p) => !p.tester).length,
    givers: countBy(picks.flatMap((p) => (p.tester ? [{ user: p.tester, count: 1 }] : []))),
    staying: countBy(
      picks.flatMap((p) => p.staying.map((s) => ({ user: s.user, count: s.cases }))),
    ),
  };
}

export interface Load {
  left: number;
  overdue: number;
}

export interface PreviewRow {
  user: UserRef;
  canReceive: boolean;
  /** Ticked runs the person already tests. */
  held: number;
  /** All ticked runs are theirs: there is nothing to give them. */
  hasAll: boolean;
  before: Load;
  /** Their load if the ticked runs are given to them. */
  gets: Load;
  /** Their load if somebody else gets the ticked runs. */
  loses: Load;
  /** Cases left in the other releases being tested ("+N"). */
  extra: number;
}

export interface PreviewContext {
  choice: TeamReleaseChoice;
  activeIds: ReadonlySet<number>;
  today: string;
  due: DueChoice;
}

/** The load numbers count only the runs of the releases shown. */
export function inChoice(
  pick: Pick<TeamPick, 'releaseId'>,
  { choice, activeIds }: Pick<PreviewContext, 'choice' | 'activeIds'>,
): boolean {
  if (choice === 'all') return true;
  const releaseless = pick.releaseId === null;
  if (choice === 'active') return releaseless || activeIds.has(pick.releaseId!);
  return choice === 'none' ? releaseless : pick.releaseId === choice;
}

function previewOf(row: TeamLoadRowDTO, user: UserRef, picks: TeamPick[], ctx: PreviewContext) {
  const before: Load = { left: row.left.cases, overdue: row.runs.overdue };
  const gets = { ...before };
  const loses = { ...before };
  let held = 0;
  for (const pick of picks) {
    const mine = pick.tester?.id === user.id;
    if (mine) held += 1;
    if (!inChoice(pick, ctx)) continue;
    const lateNow = pick.overdue ? 1 : 0;
    const lateThen = isRunOverdue(
      { dueDate: newDueDate(pick, ctx.due), planStatus: pick.planStatus, counts: pick.counts },
      ctx.today,
    )
      ? 1
      : 0;
    if (mine) {
      gets.overdue += lateThen - lateNow;
      loses.left -= pick.movingCases;
      loses.overdue -= lateNow;
    } else {
      gets.left += pick.movingCases;
      gets.overdue += lateThen;
    }
  }
  return {
    user,
    canReceive: row.canReceive,
    held,
    hasAll: picks.length > 0 && held === picks.length,
    before,
    gets,
    loses,
  };
}

/** Givers first, then the least work left; people who cannot receive show only as givers. */
export function previewRows(
  rows: readonly TeamLoadRowDTO[],
  picks: TeamPick[],
  ctx: PreviewContext,
): PreviewRow[] {
  return rows
    .flatMap((row) => {
      if (!row.user) return [];
      const preview = previewOf(row, row.user, picks, ctx);
      if (!row.canReceive && preview.held === 0) return [];
      return [{ ...preview, extra: otherActiveLeft(row, ctx.choice, ctx.activeIds) }];
    })
    .toSorted(
      (a, b) =>
        Number(b.held > 0) - Number(a.held > 0) ||
        a.before.left + a.extra - (b.before.left + b.extra) ||
        a.user.displayName.localeCompare(b.user.displayName),
    );
}

export const canPick = (row: PreviewRow): boolean => row.canReceive && !row.hasAll;

/**
 * The order stays while the choice is made: `order` is the order at the last tick, givers are
 * always first. People not in it (a list read again) go last.
 */
export function inOrder(rows: PreviewRow[], order: readonly number[]): PreviewRow[] {
  const at = (row: PreviewRow) => {
    const i = order.indexOf(row.user.id);
    return i < 0 ? order.length : i;
  };
  return rows.toSorted((a, b) => Number(b.held > 0) - Number(a.held > 0) || at(a) - at(b));
}
