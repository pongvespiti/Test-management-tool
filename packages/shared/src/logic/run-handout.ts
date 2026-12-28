import type { TopicRunDTO } from '../dto';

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
