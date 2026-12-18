import type { StepResultDTO } from '@tmt/shared';

/** The three results a single step can take. */
export const STEP_STATUSES = ['ok', 'ng', 'blocked'] as const;
export type StepStatus = (typeof STEP_STATUSES)[number];

/** The step results keys 1 / 2 / 3 set, read from the physical key so a Thai layout works too. */
const DIGIT_STATUS: Record<string, StepStatus> = {
  Digit1: 'ok',
  Numpad1: 'ok',
  Digit2: 'ng',
  Numpad2: 'ng',
  Digit3: 'blocked',
  Numpad3: 'blocked',
};

export const stepStatusFromCode = (code: string): StepStatus | null => DIGIT_STATUS[code] ?? null;

/** Shift+1 on the physical key (a Thai layout types another character for the same key). */
export const isMarkAllKey = (e: Pick<KeyboardEvent, 'code' | 'shiftKey'>): boolean =>
  e.shiftKey && (e.code === 'Digit1' || e.code === 'Numpad1');

export const isJudged = (r: StepResultDTO | undefined): boolean =>
  r !== undefined && r.status !== 'untested';

/** First step after `from` without a result, else the first one before it; null when all are judged. */
export function nextUntested(results: readonly StepResultDTO[], from: number): number | null {
  for (let i = from + 1; i < results.length; i++) if (!isJudged(results[i])) return i;
  for (let i = 0; i <= from && i < results.length; i++) if (!isJudged(results[i])) return i;
  return null;
}

/** Steps without a result become OK; judged steps (NG, Blocked …) are kept as they are. */
export const markUntestedOk = (results: readonly StepResultDTO[]): StepResultDTO[] =>
  results.map((r) => (isJudged(r) ? r : { ...r, status: 'ok' }));

/** True for an NG step whose note is still empty. */
export const missingNote = (r: StepResultDTO | undefined): boolean =>
  r?.status === 'ng' && r.actual.trim() === '';
