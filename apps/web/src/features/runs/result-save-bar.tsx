'use client';

import type { RunCaseDTO } from '@tmt/shared';
import { pluralize } from '@/lib/format';
import { RESULT_LABELS } from '@/lib/labels';
import { ArrowRight, Check, Ellipsis, Pause, Play, RotateCcw } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { elapsedNow, type ResultDraft } from './drafts';
import { formatClock } from './time';
import { useOutboxSnapshot } from './unsent/outbox-provider';
import { UnsentLine } from './unsent/unsent-line';
import type { ResultFormState } from './use-result-form';

function TimerDisplay({ draft }: { draft: ResultDraft }) {
  const t = useT();
  const running = draft.timerStartedAt !== null;
  const [, setTick] = useState(0);
  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => setTick((n) => n + 1), 1000);
    return () => window.clearInterval(timer);
  }, [running]);
  const clock = formatClock(elapsedNow(draft));
  return (
    <span
      aria-label={`${t('Elapsed')} ${clock}`}
      className={cn(
        'inline-block min-w-[52px] font-mono text-sm font-semibold',
        running && 'text-primary',
      )}
    >
      {clock}
    </span>
  );
}

function TipButton({
  label,
  children,
  className,
  variant = 'outline',
  onClick,
}: {
  label: string;
  children: ReactNode;
  className?: string;
  variant?: 'default' | 'outline' | 'ghost';
  onClick: () => void;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          size="icon"
          variant={variant}
          aria-label={label}
          className={className}
          onClick={onClick}
        >
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

function Note({ text, className = 'text-muted-foreground' }: { text: string; className?: string }) {
  return (
    <span role="status" aria-live="polite" className={cn('text-xs', className)}>
      {text}
    </span>
  );
}

/** Where the last result is: on its way, waiting, saved (with its time) or not yet pressed. */
function SaveState({
  form,
  rc,
}: {
  form: Pick<ResultFormState, 'dirty' | 'saving' | 'unsent'>;
  rc: Pick<RunCaseDTO, 'runId' | 'displayId'>;
}) {
  const t = useT();
  const { entries, sending, lastSaved } = useOutboxSnapshot();
  const onTheWay = entries.find((e) => e.runId === rc.runId && sending.has(e.runCaseId));
  if (form.dirty) return <Note text={t('Unsaved changes')} />;
  if (onTheWay) return <Note text={t('Saving {displayId}…', { displayId: onTheWay.displayId })} />;
  if (form.unsent?.state === 'waiting' || form.unsent?.state === 'auth')
    return <Note text={t('Waiting to save')} className="font-semibold text-warning" />;
  if (lastSaved?.runId !== rc.runId) return null;
  return (
    <span role="status" className="text-xs font-semibold text-success">
      <Check className="mr-0.5 inline size-3.5 align-[-2px]" aria-hidden />
      {t('Saved {displayId} at {time}', {
        displayId: lastSaved.displayId,
        time: new Date(lastSaved.at).toLocaleTimeString('en-GB', {
          hour: '2-digit',
          minute: '2-digit',
        }),
      })}
    </span>
  );
}

/** Enter is pressed from anywhere on the page: the answer must be seen, also below the window. */
const bringIntoView = (el: HTMLElement | null) =>
  (el?.closest('[data-run-panel]') ?? el)?.scrollIntoView?.({ block: 'nearest' });

/**
 * What the steps say about the case result, always in view: the suggestion that Enter would save,
 * a choice that differs from the steps, and steps not judged yet.
 */
function SuggestionLine({
  form,
}: {
  form: Pick<ResultFormState, 'draft' | 'suggested' | 'effective' | 'needsResult'>;
}) {
  const t = useT();
  const { draft, suggested, effective, needsResult } = form;
  if (needsResult) {
    return (
      <p ref={bringIntoView} role="alert" className="mb-2 text-sm font-semibold text-warning">
        {t('Choose a result first, or press J to skip')}
      </p>
    );
  }
  if (!suggested) return null;
  const steps = draft.stepResults;
  const unjudged = steps.filter((s) => s.status === 'untested').length;
  const differs = effective !== suggested;
  return (
    <p className="mb-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
      {differs ? (
        <span>
          {t('Step {n} is {step} but the case result is {result}', {
            n: steps.findIndex((s) => s.status === suggested) + 1,
            step: RESULT_LABELS[suggested],
            result: effective === 'untested' ? '' : RESULT_LABELS[effective],
          })}
        </span>
      ) : (
        <span>{t('Suggested result: {status}', { status: RESULT_LABELS[suggested] })}</span>
      )}
      {unjudged > 0 && (
        <span className="text-muted-foreground">
          {t('{steps} not judged yet', { steps: pluralize(unjudged, 'step') })}
        </span>
      )}
    </p>
  );
}

/** Sticky bar under the result fields: timer, unsaved/saved note, "…" menu, Save, Save & next. */
export function ResultSaveBar({
  form,
  rc,
}: {
  form: ResultFormState;
  rc: Pick<RunCaseDTO, 'runId' | 'displayId' | 'status' | 'actualResult' | 'resultRemark'>;
}) {
  const t = useT();
  const { draft, running, dirty, saving, effective } = form;
  // The button names the result when it is the suggested one that would be saved.
  const offered = draft.status === 'untested' && effective !== 'untested' ? effective : null;
  // The save bar stays visible while the result form is on screen.
  return (
    <div className="sticky bottom-0 z-[3] -mx-5 border-t border-border bg-card px-5 py-2.5">
      <div className="flex flex-col gap-2 empty:hidden [&:not(:empty)]:mb-2">
        <UnsentLine runId={rc.runId} />
      </div>
      <SuggestionLine form={form} />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <TipButton
            label={running ? t('Pause timer') : t('Start timer')}
            variant={running ? 'default' : 'outline'}
            onClick={form.toggleTimer}
          >
            {running ? <Pause /> : <Play />}
          </TipButton>
          <TimerDisplay draft={draft} />
          {draft.waitingSec > 0 && (
            <span
              title={t('Waiting time you chose to count')}
              className="text-xs text-muted-foreground"
            >
              {t('Waiting')} {formatClock(draft.waitingSec)}
            </span>
          )}
          {(draft.elapsedSec > 0 || draft.waitingSec > 0 || running) && (
            <TipButton
              label={t('Reset timer')}
              variant="ghost"
              className="size-7"
              onClick={form.resetTimer}
            >
              <RotateCcw className="size-3.5" />
            </TipButton>
          )}
        </div>
        <div className="flex items-center gap-2">
          <SaveState form={form} rc={rc} />
          <DropdownMenu modal={false}>
            <DropdownMenuTrigger asChild>
              <Button size="icon" variant="outline" aria-label={t('More result actions')}>
                <Ellipsis />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" side="top">
              <DropdownMenuItem disabled={!dirty} onSelect={form.discard}>
                <RotateCcw />

                {t('Discard changes')}
              </DropdownMenuItem>
              <DropdownMenuItem
                variant="destructive"
                disabled={rc.status === 'untested' && !rc.actualResult && !rc.resultRemark}
                onSelect={form.resetResult}
              >
                {t('Reset to untested…')}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <Button
            variant="outline"
            onClick={() => form.save(false)}
            loading={saving}
            disabled={!dirty && effective === 'untested'}
          >
            {t('Save')}
          </Button>
          <Button
            onClick={() => form.save(true)}
            disabled={saving && !dirty}
            title={`${t('Save and go to the next case (Enter)')}${effective === 'untested' ? '' : ` — ${RESULT_LABELS[effective]}`}`}
          >
            {offered
              ? t('Save as {status} and next', { status: RESULT_LABELS[offered] })
              : t('Save & next')}
            {offered && (
              <kbd className="rounded border border-primary-foreground/50 px-1 font-mono text-[11px]">
                Enter
              </kbd>
            )}
            <ArrowRight />
          </Button>
        </div>
      </div>
    </div>
  );
}
