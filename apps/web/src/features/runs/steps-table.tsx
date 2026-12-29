'use client';

import type { ResultStatus, RunStepDTO, StepResultDTO } from '@tmt/shared';
import { ArrowDown, ArrowUp, CheckCheck, Info, Sparkles, Undo2 } from 'lucide-react';
import type { RefObject } from 'react';
import { ResultBadge } from '@/components/common/badges';
import { Button } from '@/components/ui/button';
import { Kbd } from '@/components/ui/kbd';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { isJudged } from './step-flow';
import { StepRow } from './step-row';
import { STEP_TONES } from './step-tones';
import type { useStepFlow } from './use-step-flow';
import type { StepEvidence } from './use-step-evidence';

type Flow = ReturnType<typeof useStepFlow>;

function Progress({ results, current }: { results: StepResultDTO[]; current: number | null }) {
  return (
    <span aria-hidden className="inline-flex items-center gap-1">
      {results.map((r, i) => {
        const tone = STEP_TONES[r.status];
        const fill = isJudged(r)
          ? (tone?.solid ?? 'bg-muted-foreground')
          : current === i
            ? 'bg-primary'
            : 'bg-border';
        return <span key={i} className={cn('h-1.5 w-4 shrink rounded-full @[40rem]:w-5', fill)} />;
      })}
    </span>
  );
}

function Legend() {
  const t = useT();
  return (
    <span className="hidden items-center gap-3 text-sm text-muted-foreground @[56rem]:flex">
      {t('Step result:')}
      {(['ok', 'ng', 'blocked'] as const).map((s) => {
        const tone = STEP_TONES[s]!;
        return (
          <span key={s} className="inline-flex items-center gap-1">
            <tone.icon aria-hidden className={cn('size-3.5', tone.text)} />
            {s === 'ok' ? 'OK' : s === 'ng' ? 'NG' : t('Blocked')}
          </span>
        );
      })}
    </span>
  );
}

/** The line under the table: the hint before any step is judged, the suggestion, Undo. */
function StatusLine({
  results,
  flow,
  suggestion,
  onGoToResult,
}: {
  results: StepResultDTO[];
  flow: Flow;
  suggestion: ResultStatus | null;
  onGoToResult: () => void;
}) {
  const t = useT();
  const none = !results.some(isJudged);
  const hint = none && !flow.canUndo;
  if (!hint && !suggestion && !flow.canUndo) return null;
  return (
    <div
      className={cn(
        'flex flex-wrap items-center justify-between gap-2 border-t px-4 py-2 text-sm',
        suggestion ? 'bg-accent/60 text-accent-foreground' : 'text-primary',
      )}
    >
      {hint ? (
        <>
          <span className="inline-flex items-center gap-2">
            <Info aria-hidden className="size-4" />
            {t('Hint: step results are optional — you can also set the case result directly below')}
          </span>
          <button
            type="button"
            onClick={onGoToResult}
            className="inline-flex items-center gap-1 font-medium hover:underline"
          >
            {t('Case result')}
            <ArrowDown aria-hidden className="size-3.5" />
          </button>
        </>
      ) : (
        <>
          <span className="inline-flex flex-wrap items-center gap-2">
            {suggestion && (
              <>
                <Sparkles aria-hidden className="size-4" />
                {t('Suggested result')}
                <ResultBadge status={suggestion} />
                <span className="inline-flex items-center gap-1">
                  <ArrowDown aria-hidden className="size-3.5" />
                  {t('highlighted below')}
                </span>
              </>
            )}
          </span>
          {flow.canUndo && (
            <button
              type="button"
              onClick={flow.undo}
              className="inline-flex items-center gap-1.5 font-medium hover:underline"
            >
              <Undo2 aria-hidden className="size-4" />
              {t('Undo')}
              <span aria-hidden className="inline-flex gap-1 max-md:hidden">
                <Kbd>Ctrl</Kbd>
                <Kbd>Z</Kbd>
              </span>
            </button>
          )}
        </>
      )}
    </div>
  );
}

function KeyHints({ editable }: { editable: boolean }) {
  const t = useT();
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 border-t px-4 py-2 text-xs text-muted-foreground max-md:hidden">
      {editable ? (
        <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span className="inline-flex items-center gap-1">
            <Kbd>1</Kbd>
            <Kbd>2</Kbd>
            <Kbd>3</Kbd> {t('OK / NG / Blocked')}
          </span>
          <span className="inline-flex items-center gap-1">
            <Kbd>
              <ArrowUp aria-hidden />
            </Kbd>
            <Kbd>
              <ArrowDown aria-hidden />
            </Kbd>{' '}
            {t('move between steps')}
          </span>
          <span className="inline-flex items-center gap-1">
            <Kbd>Shift</Kbd>
            <Kbd>1</Kbd> {t('mark all OK')}
          </span>
        </span>
      ) : (
        <span />
      )}
      <span>{t('NG needs a note · Blocked note is optional')}</span>
    </div>
  );
}

/**
 * The steps of a case in the normal Run page panel: a progress bar, Mark all OK, and a table
 * # / Action / Expected / Result with the current step highlighted. Judged steps collapse to a
 * badge and a Change link; NG asks for a note. Without `editable` it only shows the results.
 */
export function StepsTable({
  steps,
  results,
  editable,
  flow,
  suggestion,
  containerRef,
  evidence,
  onNote,
  onLogDefect,
  onGoToResult,
}: {
  steps: RunStepDTO[];
  results: StepResultDTO[];
  editable: boolean;
  flow: Flow;
  /** Result suggested by the step results (null when there is none). */
  suggestion: ResultStatus | null;
  /** Same ref the flow hook was given (to find note boxes and rows). */
  containerRef: RefObject<HTMLElement | null>;
  /** Pictures and videos of the steps (upload, tiles, delete). */
  evidence: StepEvidence;
  onNote: (index: number, text: string) => void;
  /** Set when the user may log a defect: NG steps get a "Log defect" button. */
  onLogDefect?: (index: number) => void;
  onGoToResult: () => void;
}) {
  const t = useT();
  const judgedCount = results.filter(isJudged).length;
  const allJudged = judgedCount === steps.length;
  return (
    <section
      ref={containerRef}
      className="@container overflow-hidden rounded-xl border bg-card shadow-card"
    >
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3">
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
          <h3 className="shrink-0 text-base font-bold whitespace-nowrap">
            {t('Steps')} ({steps.length})
          </h3>
          <Progress results={results} current={editable ? flow.current : null} />
          <span className="text-sm whitespace-nowrap text-muted-foreground">
            {t('{judged} of {total} steps judged', { judged: judgedCount, total: steps.length })}
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-x-4">
          {editable &&
            (allJudged ? (
              <Button type="button" variant="outline" size="sm" disabled>
                <CheckCheck aria-hidden />
                {t('All steps judged')}
              </Button>
            ) : (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="border-success/40 bg-success/10 text-success hover:bg-success/15 hover:text-success"
                onClick={flow.markAllOk}
              >
                <CheckCheck aria-hidden />
                {t('Mark all OK')}
                <span aria-hidden className="hidden gap-1 @[40rem]:inline-flex max-md:hidden">
                  <Kbd>Shift</Kbd>
                  <Kbd>1</Kbd>
                </span>
              </Button>
            ))}
          <Legend />
        </div>
      </div>
      <table
        aria-label={t('Steps')}
        className="w-full table-auto border-collapse text-left max-md:block"
      >
        <thead className="max-md:sr-only">
          <tr className="bg-muted text-xs font-semibold tracking-wide text-muted-foreground uppercase">
            <th scope="col" className="w-10 px-1.5 py-2 text-center">
              #
            </th>
            <th scope="col" className="px-2 py-2">
              {t('Action')}
            </th>
            <th scope="col" className="px-2 py-2">
              {t('Expected')}
            </th>
            <th scope="col" className="w-px px-2 py-2 text-right whitespace-nowrap">
              {t('Result')}
            </th>
          </tr>
        </thead>
        <tbody className="max-md:block">
          {steps.map((s, i) => (
            <StepRow
              key={i}
              index={i}
              step={s}
              result={results[i] ?? { status: 'untested', actual: '' }}
              editable={editable}
              current={flow.current === i}
              attempted={flow.attempted}
              evidence={evidence}
              onPick={(status) => flow.judge(i, status, true)}
              onSelect={() => flow.setCurrent(i)}
              onNote={(text) => onNote(i, text)}
              onNoteEnter={() => flow.finishNote(i)}
              onLogDefect={onLogDefect && (() => onLogDefect(i))}
            />
          ))}
        </tbody>
      </table>
      {editable && (
        <StatusLine
          results={results}
          flow={flow}
          suggestion={suggestion}
          onGoToResult={onGoToResult}
        />
      )}
      <KeyHints editable={editable} />
    </section>
  );
}
