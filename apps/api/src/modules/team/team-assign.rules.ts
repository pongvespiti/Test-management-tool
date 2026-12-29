/** The pure rules of handing runs out: what happens to one item, and who is told. */
import {
  textMessage,
  type Message,
  type MessageKey,
  type TeamAssignOutcome,
  type TeamAssignResultDTO,
} from '@tmt/shared';
import type { NotificationInput } from '../notifications/notify.js';

/** What a run is under the locks. */
export interface LockedRun {
  testerId: number | null;
  dueDate: string | null;
  planCompleted: boolean;
  done: boolean;
}

export interface WantedChange {
  testerId: number | null;
  /** undefined = keep. */
  dueDate: string | null | undefined;
  /** Undo to somebody who may no longer be given runs: `testerId` is then nobody. */
  testerGone: boolean;
  /** What the sender saw; absent on the single-run route, which does not compare. */
  expected?: { testerId: number | null; dueDate: string | null };
}

export interface Decision {
  outcome: TeamAssignOutcome;
  write: boolean;
  unchanged: boolean;
}

/** The first rule that applies decides; `checkDone` is off on the single-run route. */
export function decide(
  run: LockedRun | undefined,
  wanted: WantedChange,
  checkDone: boolean,
): Decision {
  const kept = (outcome: TeamAssignOutcome, unchanged = false) => ({
    outcome,
    write: false,
    unchanged,
  });
  const success = wanted.testerGone ? 'tester_gone' : 'given';
  if (!run) return kept('not_found');
  const sameDate = wanted.dueDate === undefined || wanted.dueDate === run.dueDate;
  if (run.testerId === wanted.testerId && sameDate) return kept(success, true);
  if (run.planCompleted) return kept('plan_locked');
  if (checkDone && run.done) return kept('done');
  const seen = wanted.expected;
  if (seen && (seen.testerId !== run.testerId || seen.dueDate !== run.dueDate)) {
    return kept('changed_by_other');
  }
  return { outcome: success, write: true, unchanged: false };
}

export function resultOf(
  runId: number,
  decision: Decision,
  stored: { testerId: number | null; dueDate: string | null } | undefined,
): TeamAssignResultDTO {
  return {
    runId,
    outcome: decision.outcome,
    testerId: stored?.testerId ?? null,
    dueDate: stored?.dueDate ?? null,
    ...(decision.unchanged && { unchanged: true }),
  };
}

/** A run that changed hands. */
export interface Handover {
  runId: number;
  code: string;
  docNo: string;
  releaseId: number | null;
  from: number | null;
  to: number | null;
}

const CODES_MAX = 200;

/**
 * One message per person and request: the receiver hears how many runs they were given, whoever
 * lost runs how many were taken back or given to somebody else. One run links to the run, several
 * to My work (with the release when they all share one).
 */
export function handoverMessages(
  projectId: number,
  handovers: readonly Handover[],
): NotificationInput[] {
  const changed = handovers.filter((h) => h.from !== h.to);
  const received = groupBy(changed, (h) => h.to);
  const lost = groupBy(changed, (h) => h.from);
  return [
    ...[...received].map(([userId, runs]) =>
      message(projectId, userId, runs, 'run_assigned_plain', 'runs_given_many'),
    ),
    ...[...lost].map(([userId, runs]) => {
      if (runs.every((r) => r.to === null)) {
        return message(projectId, userId, runs, 'run_taken_back_plain', 'runs_taken_back_many');
      }
      const moved = runs.every((r) => r.to !== null);
      const many = moved ? 'runs_moved_many' : 'runs_removed_many';
      return message(projectId, userId, runs, 'run_moved_plain', many);
    }),
  ];
}

function groupBy(
  handovers: readonly Handover[],
  person: (h: Handover) => number | null,
): Map<number, Handover[]> {
  const groups = new Map<number, Handover[]>();
  for (const h of handovers) {
    const userId = person(h);
    if (userId !== null) groups.set(userId, [...(groups.get(userId) ?? []), h]);
  }
  return groups;
}

function message(
  projectId: number,
  userId: number,
  runs: readonly Handover[],
  one: MessageKey,
  many: MessageKey,
): NotificationInput {
  const [first] = runs as [Handover, ...Handover[]];
  const single = runs.length === 1;
  const title: Message = single
    ? { key: one, vars: { code: first.code } }
    : { key: many, vars: { n: runs.length } };
  const release = runs.every((r) => r.releaseId === first.releaseId) ? first.releaseId : null;
  const codes = runs.map((r) => r.code).join(', ');
  return {
    userId,
    projectId,
    kind: 'assigned',
    message: {
      title,
      body: textMessage(
        single ? first.docNo : codes.length > CODES_MAX ? `${codes.slice(0, CODES_MAX)}…` : codes,
      ),
    },
    link: single
      ? `/projects/${projectId}/runs/${first.runId}`
      : `/projects/${projectId}/my-work${release === null ? '' : `?release=${release}`}`,
  };
}
