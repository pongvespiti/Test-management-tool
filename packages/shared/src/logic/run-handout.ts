import type { TopicRunDTO, TopicState } from '../dto';

/** What decides whether a run can be given to somebody; `state` is that of the whole run. */
type HandoutRun = Pick<TopicRunDTO, 'planStatus' | 'state'>;

/**
 * A run can go to another person until it is done. A run of a completed plan stays as it is: the
 * API refuses the change (409 PLAN_LOCKED).
 */
export function runCanChangeHands(run: HandoutRun): boolean {
  return run.planStatus !== 'completed' && run.state !== 'done';
}

/** Nobody tests the run and it can still be handed out: the rule behind every "no tester" number. */
export function runNeedsTester(run: HandoutRun & Pick<TopicRunDTO, 'tester'>): boolean {
  return run.tester === null && runCanChangeHands(run);
}

/**
 * State of a suite or a topic from its runs: done only when every run is. A run without cases is not
 * done, which a sum of the results would hide.
 */
export function combinedTopicState(states: readonly TopicState[]): TopicState {
  if (states.every((s) => s === 'not_started')) return 'not_started';
  return states.every((s) => s === 'done') ? 'done' : 'in_progress';
}
