import type { StepResultDTO } from '@tmt/shared';
import type { SetResultBody } from '@/services/runs';
import type { ResultDraft } from './drafts';

const touchedStep = (s: StepResultDTO) => s.status !== 'untested' || s.actual.trim() !== '';

/** Request body of a draft compared with the saved values. */
export function buildResultBody(
  d: ResultDraft,
  base: ResultDraft,
  stepCount: number,
): SetResultBody {
  const body: SetResultBody = {
    status: d.status,
    actualResult: d.actualResult,
    remark: d.remark,
  };
  if (d.elapsedSec !== base.elapsedSec) body.elapsedSec = d.elapsedSec > 0 ? d.elapsedSec : null;
  if (d.waitingSec !== base.waitingSec) body.waitingSec = d.waitingSec > 0 ? d.waitingSec : null;
  if (stepCount > 0) {
    if (d.stepResults.some(touchedStep))
      body.stepResults = d.stepResults.map((s) => ({ status: s.status, actual: s.actual }));
    else if (base.stepResults.some(touchedStep)) body.stepResults = null;
  }
  return body;
}

/**
 * A body that writes everything the draft shows. Used to replace somebody else's result: fields left
 * out of a body keep the stored values, which would be theirs.
 */
export function wholeResultBody(d: ResultDraft, body: SetResultBody): SetResultBody {
  return {
    ...body,
    status: d.status,
    actualResult: d.actualResult,
    remark: d.remark,
    elapsedSec: d.elapsedSec > 0 ? d.elapsedSec : null,
    waitingSec: d.waitingSec > 0 ? d.waitingSec : null,
    ...(d.stepResults.length > 0 && {
      stepResults: d.stepResults.some(touchedStep)
        ? d.stepResults.map((s) => ({ status: s.status, actual: s.actual }))
        : null,
    }),
  };
}
