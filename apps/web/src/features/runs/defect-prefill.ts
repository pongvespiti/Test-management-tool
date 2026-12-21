import { stepsToText, type RunCaseDTO, type RunDTO, type StepResultDTO } from '@tmt/shared';
import { RESULT_LABELS } from '@/lib/labels';
import type { DefectPrefill } from '../defects/defect-model';
import { markFailedLine } from '../defects/failing-step';
import type { ResultDraft } from './drafts';
import { missingNote } from './step-flow';

/** Environment labels whose values name the build a defect was found in. */
const FOUND_IN_LABEL = /(\bfw\b|firmware|version|build)/i;

/**
 * "Step 2 (NG): note" for every NG / Blocked step, the `first` step on top when given. A step
 * without a note adds no placeholder text: a Blocked step is a bare "Step 3 (Blocked)", an NG step
 * is left out (the Log defect buttons ask for its note first).
 */
function failedStepLines(results: readonly StepResultDTO[], first?: number): string[] {
  const order = results.map((_, i) => i).sort((a, b) => Number(b === first) - Number(a === first));
  return order.flatMap((i) => {
    const s = results[i]!;
    if (s.status !== 'ng' && s.status !== 'blocked') return [];
    const note = s.actual.trim();
    const head = `Step ${i + 1} (${RESULT_LABELS[s.status]})`;
    if (note) return [`${head}: ${note}`];
    return s.status === 'blocked' ? [head] : [];
  });
}

/** Indexes of the NG steps whose "What was different?" note is still empty (0-based). */
export function ngStepsWithoutNote(
  rc: Pick<RunCaseDTO, 'stepResults'>,
  draft: Pick<ResultDraft, 'stepResults'> | null,
): number[] {
  const results = draft ? draft.stepResults : (rc.stepResults ?? []);
  return results.flatMap((r, i) => (missingNote(r) ? [i] : []));
}

/** Defect fields from a run case result (steps, expectation, actual incl. failed steps, env). */
export function defectPrefill(
  rc: RunCaseDTO,
  run: Pick<RunDTO, 'environment'> & Partial<Pick<RunDTO, 'build'>>,
  draft: ResultDraft | null,
): DefectPrefill {
  const text =
    rc.steps.length > 0
      ? stepsToText(rc.steps)
      : { procedure: rc.procedure ?? '', expected: rc.expected ?? '' };
  const steps = [rc.precondition ? `Precondition:\n${rc.precondition.trim()}` : '', text.procedure]
    .filter((s) => s.trim() !== '')
    .join('\n\n');
  const actual: string[] = [];
  const caseActual = (draft ? draft.actualResult : rc.actualResult) ?? '';
  if (caseActual.trim()) actual.push(caseActual.trim());
  actual.push(...failedStepLines(draft ? draft.stepResults : (rc.stepResults ?? [])));
  const filled = run.environment.filter((e) => e.value.trim() !== '');
  return {
    title: `[${rc.displayId}] ${rc.title}`.slice(0, 300),
    steps: steps.slice(0, 20000),
    expected: text.expected.slice(0, 20000),
    actual: actual.join('\n').slice(0, 20000),
    foundInBuildId: run.build?.id ?? null,
    environment: filled
      .map((e) => `${e.label}: ${e.value}`)
      .join('\n')
      .slice(0, 2000),
    foundIn: filled
      .filter((e) => FOUND_IN_LABEL.test(e.label))
      .map((e) => `${e.label} ${e.value}`)
      .join(' · ')
      .slice(0, 300),
  };
}

/**
 * Defect fields for the NG step `stepIndex` (0-based): the failing step is marked in the steps,
 * and the actual result is the NG step notes with this step's note first (the case actual result,
 * if any, comes last). Everything else is as for the whole case.
 */
export function stepDefectPrefill(
  rc: RunCaseDTO,
  run: Parameters<typeof defectPrefill>[1],
  draft: ResultDraft | null,
  stepIndex: number,
): DefectPrefill {
  const base = defectPrefill(rc, run, draft);
  const numbered = rc.steps.map((s, i) => {
    const line = `${i + 1}. ${s.action.trim()}`;
    return i === stepIndex ? markFailedLine(line) : line;
  });
  const steps = [
    rc.precondition ? `Precondition:\n${rc.precondition.trim()}` : '',
    numbered.join('\n'),
  ]
    .filter((x) => x.trim() !== '')
    .join('\n\n');
  const caseActual = ((draft ? draft.actualResult : rc.actualResult) ?? '').trim();
  const actual = [
    ...failedStepLines(draft ? draft.stepResults : (rc.stepResults ?? []), stepIndex),
    ...(caseActual ? [caseActual] : []),
  ].join('\n');
  return { ...base, steps: steps.slice(0, 20000), actual: actual.slice(0, 20000) };
}
