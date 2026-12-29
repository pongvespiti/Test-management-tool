/**
 * Rows that were just handed out stay where they were until the view changes, even when they no
 * longer pass it. Pure rules that put them back into what is read afterwards.
 */
import { isRunOverdue, type TeamRunDTO, type TeamTopicDTO, type UserRef } from '@tmt/shared';

export interface HeldRun {
  run: TeamRunDTO;
  /** The runs that stood before it in its list, nearest first. */
  before: number[];
}

export function holdRuns(list: readonly TeamRunDTO[], ids: ReadonlySet<number>): HeldRun[] {
  return list.flatMap((run, i) =>
    ids.has(run.id)
      ? [
          {
            run,
            before: list
              .slice(0, i)
              .map((r) => r.id)
              .toReversed(),
          },
        ]
      : [],
  );
}

/** The runs read now, with the held ones that are gone back after their old neighbour. */
export function mergeHeld(runs: readonly TeamRunDTO[], held: readonly HeldRun[]): TeamRunDTO[] {
  const out = [...runs];
  for (const { run, before } of held) {
    if (out.some((r) => r.id === run.id)) continue;
    const previous = before.find((id) => out.some((r) => r.id === id));
    out.splice(previous === undefined ? 0 : out.findIndex((r) => r.id === previous) + 1, 0, run);
  }
  return out;
}

/** Topics that dropped out of the view but hold a row stay, with their numbers of now. */
export function withHeldTopics(
  all: readonly TeamTopicDTO[],
  shown: readonly TeamTopicDTO[],
  held: readonly HeldRun[],
): TeamTopicDTO[] {
  const now = new Map(shown.map((t) => [t.topic, t]));
  const kept = new Set(held.map((h) => h.run.topic));
  if ([...kept].every((topic) => now.has(topic))) return [...shown];
  return all.flatMap((t) => {
    const found = now.get(t.topic);
    return found ? [found] : kept.has(t.topic) ? [{ ...t, matching: 0 }] : [];
  });
}

/** A held row shows the tester and date the server answered. */
export function asStored(
  run: TeamRunDTO,
  now: { tester: UserRef | null; dueDate: string | null },
  today: string,
): TeamRunDTO {
  const overdue = isRunOverdue(
    { dueDate: now.dueDate, planStatus: run.planStatus, counts: run.counts },
    today,
  );
  const overdueDays = overdue
    ? Math.round((Date.parse(today) - Date.parse(now.dueDate!)) / 86_400_000)
    : 0;
  return { ...run, ...now, overdue, overdueDays };
}
