/** Pure rules of sending a hand-out: the items, the parts, and the way back. */
import type { TeamAssignItem, TeamAssignResultDTO } from '@tmt/shared';
import type { TeamPick } from './picks';
import { newDueDate, type DueChoice } from './preview';

/** `keep`: only the due date changes; null takes the runs back. */
export type Target = number | null | 'keep';

/** One item per run that would change. The date is left out when it is to be kept. */
export function buildItems(
  picks: readonly TeamPick[],
  target: Target,
  due: DueChoice,
): TeamAssignItem[] {
  return picks.flatMap((pick) => {
    const expectedTesterId = pick.tester?.id ?? null;
    const testerId = target === 'keep' ? expectedTesterId : target;
    const dueDate = newDueDate(pick, due);
    if (testerId === expectedTesterId && dueDate === pick.dueDate) return [];
    return [
      {
        runId: pick.id,
        expectedTesterId,
        expectedDueDate: pick.dueDate,
        testerId,
        ...(due.mode !== 'keep' && { dueDate }),
      },
    ];
  });
}

/** Puts back what was there, and only if the run is still as this hand-out left it. */
export function undoItem(sent: TeamAssignItem, result: TeamAssignResultDTO): TeamAssignItem {
  return {
    runId: sent.runId,
    expectedTesterId: result.testerId,
    expectedDueDate: result.dueDate,
    testerId: sent.expectedTesterId,
    dueDate: sent.expectedDueDate,
  };
}

export const succeeded = ({ outcome }: TeamAssignResultDTO): boolean =>
  outcome === 'given' || outcome === 'tester_gone';

export interface Sent {
  results: TeamAssignResultDTO[];
  /** The items of the part that failed and of those not sent. */
  rest: TeamAssignItem[];
  error?: unknown;
}

/** Sends the items `max` at a time and stops at the first part that fails. */
export async function sendInParts(
  items: readonly TeamAssignItem[],
  max: number,
  send: (part: TeamAssignItem[]) => Promise<TeamAssignResultDTO[]>,
  onProgress?: (sent: number) => void,
): Promise<Sent> {
  const results: TeamAssignResultDTO[] = [];
  for (let at = 0; at < items.length; at += max) {
    try {
      results.push(...(await send(items.slice(at, at + max))));
    } catch (error) {
      return { results, rest: items.slice(at), error };
    }
    onProgress?.(Math.min(at + max, items.length));
  }
  return { results, rest: [] };
}
