/** Pure rules of ticking runs: what a tick keeps, and what a tick of a group takes. */
import { runCanChangeHands, type TeamRunDTO, type TeamSelectionRunDTO } from '@tmt/shared';

/** A ticked run as it was seen: the sender's "expected" tester and due date come from here. */
export type TeamPick = TeamSelectionRunDTO;

export const canTick = (run: TeamRunDTO): boolean => runCanChangeHands(run);

export function pickOf(run: TeamRunDTO): TeamPick {
  return {
    id: run.id,
    code: run.code,
    planId: run.planId,
    planDocNo: run.planDocNo,
    planStatus: run.planStatus,
    releaseId: run.release?.id ?? null,
    topic: run.topic,
    suite: { id: run.suite.id, name: run.suite.name },
    tester: run.tester,
    dueDate: run.dueDate,
    state: run.state,
    counts: run.counts,
    overdue: run.overdue,
    movingCases: run.movingCases,
    movingMinutes: run.movingMinutes,
    movingWithoutEstimate: run.movingWithoutEstimate,
    staying: run.staying,
  };
}

/** The part of the list a box stands for; empty = the whole view. */
export interface TickScope {
  topic?: string;
  suiteId?: number;
}

export const scopeKey = ({ topic, suiteId }: TickScope): string =>
  suiteId !== undefined ? `suite:${suiteId}` : topic !== undefined ? `topic:${topic}` : 'view';

export const inScope = (run: TeamPick, { topic, suiteId }: TickScope): boolean =>
  (topic === undefined || run.topic === topic) &&
  (suiteId === undefined || run.suite.id === suiteId);

/**
 * What a box of a group ticks (`first`) and what it offers as a second choice (`more`): runs
 * without a tester, then those somebody has. In one person's view only the runs that person tests,
 * with no second choice: never a run where they only hold cases.
 */
export function splitGroup(
  runs: readonly TeamPick[],
  person: number | undefined,
): { first: TeamPick[]; more: TeamPick[] } {
  if (person !== undefined) {
    return { first: runs.filter((r) => r.tester?.id === person), more: [] };
  }
  return { first: runs.filter((r) => !r.tester), more: runs.filter((r) => r.tester) };
}

export type BoxState = boolean | 'indeterminate';

/** Full only when every run of the group that can be handed out is ticked. */
export function boxState(
  runs: readonly TeamPick[],
  ticked: ReadonlyMap<number, unknown>,
): BoxState {
  const n = runs.filter((r) => ticked.has(r.id)).length;
  if (n === 0) return false;
  return n === runs.length ? true : 'indeterminate';
}

/** A press on a box that has everything it takes already unticks the group. */
export function pressUnticks(
  runs: readonly TeamPick[],
  ticked: ReadonlyMap<number, unknown>,
  person: number | undefined,
): boolean {
  const { first } = splitGroup(runs, person);
  if (first.length === 0) return runs.some((r) => ticked.has(r.id));
  return first.every((r) => ticked.has(r.id));
}

/** The ids from one tick to another, in the order they are on screen. */
export function rangeBetween(order: readonly number[], from: number, to: number): number[] {
  const a = order.indexOf(from);
  const b = order.indexOf(to);
  if (a < 0 || b < 0) return [to];
  return order.slice(Math.min(a, b), Math.max(a, b) + 1);
}
