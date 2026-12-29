'use client';

import {
  EXECUTED_STATUSES,
  type ExecutedStatus,
  type ResultStatus,
  type RunCaseDTO,
  type RunDTO,
} from '@tmt/shared';
import { pluralize } from '@/lib/format';
import { RESULT_BAR_ORDER } from '@/lib/status';
import { RESULT_LABELS } from '@/lib/labels';
import { ArrowRight, Check, Ellipsis, Pause, Play, RotateCcw } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { ResultButtons } from '@/components/common/result-buttons';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useMediaQuery } from '@/hooks/use-media-query';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { elapsedNow, type ResultDraft } from './drafts';
import { useRunBar } from './frame/bar-context';
import { JudgeBar } from './frame/judge-bar';
import { MessageLine, type BarMessage } from './frame/message-line';
import { PhoneResults } from './frame/phone-results';
import { PHONE_QUERY } from './frame/screens';
import { formatClock } from './time';
import { useOutboxSnapshot } from './unsent/outbox-provider';
import { KeptDraft } from './unsent/kept-draft';
import { useUnsentMessages } from './unsent/unsent-line';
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

const isExecuted = (s: ResultStatus): s is ExecutedStatus =>
  (EXECUTED_STATUSES as readonly string[]).includes(s);

type BarForm = Pick<
  ResultFormState,
  'draft' | 'suggested' | 'effective' | 'needsResult' | 'unsent' | 'applyKept' | 'dropKept'
>;

/**
 * What the form has to say, after what waits to be saved: no result chosen, what the steps say
 * about the case result (the suggestion Enter would save, or a choice that differs, and steps not
 * judged yet) and a kept draft.
 */
function useFormMessages(form: BarForm): BarMessage[] {
  const t = useT();
  const { draft, suggested, effective, needsResult } = form;
  const messages: BarMessage[] = [];
  if (needsResult) {
    messages.push({
      key: 'no-result',
      node: (
        <p role="alert" className="text-sm font-semibold text-warning">
          {t('Choose a result first, or press J to skip')}
        </p>
      ),
    });
  } else if (suggested) {
    const steps = draft.stepResults;
    const unjudged = steps.filter((s) => s.status === 'untested').length;
    messages.push({
      key: 'suggestion',
      node: (
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
          {effective !== suggested ? (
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
      ),
    });
  }
  if (form.unsent?.kept) messages.push({ key: 'kept', node: <KeptDraft form={form} /> });
  return messages;
}

/**
 * The bar of the open case, drawn in the foot of the page frame: the message line, then timer,
 * save state, "…" menu, the six results, Save and Save and next. A run that waits to be judged
 * shows the judgement instead, until this case is changed.
 */
export function ResultSaveBar({
  form,
  rc,
  run,
}: {
  form: ResultFormState;
  rc: Pick<RunCaseDTO, 'runId' | 'displayId' | 'status' | 'actualResult' | 'resultRemark'>;
  run?: RunDTO;
}) {
  const t = useT();
  const bar = useRunBar();
  const { draft, running, dirty, saving, effective, suggested } = form;
  const unsentMessages = useUnsentMessages(rc.runId);
  const formMessages = useFormMessages(form);
  const phone = useMediaQuery(PHONE_QUERY);
  // The button names the result when it is the suggested one that would be saved.
  const offered = draft.status === 'untested' && effective !== 'untested' ? effective : null;
  // Typing in a field of the case is changing it: the result buttons and keys come back.
  const typing = !!bar?.judging && dirty;
  const onEditCase = bar?.onEditCase;
  useEffect(() => {
    if (typing) onEditCase?.();
  }, [typing, onEditCase]);
  if (run && bar?.judging && !dirty) {
    return (
      <div className="flex flex-col gap-2">
        <MessageLine messages={[...unsentMessages, ...bar.messages]} />
        {/* The last result was just saved: that is still said beside the judgement. */}
        <SaveState form={form} rc={rc} />
        <JudgeBar run={run} onEditCase={bar.onEditCase} />
      </div>
    );
  }
  const timed = draft.elapsedSec > 0 || draft.waitingSec > 0 || running;
  const value = draft.status === 'untested' ? null : draft.status;
  const offeredButton = suggested && suggested !== draft.status ? suggested : null;
  const statuses = RESULT_BAR_ORDER.filter(isExecuted);
  const timer = (
    <>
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
    </>
  );
  const moreMenu = (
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
        {phone && (
          <DropdownMenuItem disabled={!timed} onSelect={form.resetTimer}>
            <RotateCcw />
            {t('Reset timer')}
          </DropdownMenuItem>
        )}
        <DropdownMenuItem
          variant="destructive"
          disabled={rc.status === 'untested' && !rc.actualResult && !rc.resultRemark}
          onSelect={form.resetResult}
        >
          {t('Reset to untested…')}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
  const saveButtons = (
    <>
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
        <kbd
          aria-hidden={!offered}
          className="rounded border border-primary-foreground/50 px-1 font-mono text-[11px]"
        >
          Enter
        </kbd>
        <ArrowRight />
      </Button>
    </>
  );
  return (
    <div className="flex flex-col gap-2">
      <MessageLine messages={[...unsentMessages, ...formMessages, ...(bar?.messages ?? [])]} />
      {phone ? (
        <>
          <SaveState form={form} rc={rc} />
          <PhoneResults
            statuses={statuses}
            value={value}
            suggested={offeredButton}
            required={form.needsResult}
            onChange={form.setStatus}
          />
          <div className="flex min-w-0 items-center gap-1.5 [&>button:last-child]:min-w-0 [&>button:last-child]:flex-1 [&>button:last-child]:whitespace-normal [&>button:last-child_kbd]:hidden">
            {timer}
            {moreMenu}
            {saveButtons}
          </div>
        </>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-2">
          <div className="flex items-center gap-1.5">
            {timer}
            {timed && (
              <TipButton
                label={t('Reset timer')}
                variant="ghost"
                className="size-7"
                onClick={form.resetTimer}
              >
                <RotateCcw className="size-3.5" />
              </TipButton>
            )}
            {/* Two short lines, as in the drafts: one long line would push Save to a second row. */}
            <div data-save-state className="max-w-22 leading-tight text-balance">
              <SaveState form={form} rc={rc} />
            </div>
          </div>
          <ResultButtons
            variant="bar"
            value={value}
            onChange={form.setStatus}
            suggested={offeredButton}
            required={form.needsResult}
            statuses={statuses}
          />
          <div className="ml-auto flex items-center gap-2">
            {moreMenu}
            {saveButtons}
          </div>
        </div>
      )}
    </div>
  );
}
