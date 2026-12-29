'use client';

import type { ResultStatus, RunStepDTO, StepResultDTO } from '@tmt/shared';
import { Bug, Camera, Pencil } from 'lucide-react';
import { useState } from 'react';
import { ResultBadge } from '@/components/common/badges';
import { MultilineText } from '@/components/common/multiline-text';
import { Kbd } from '@/components/ui/kbd';
import { Textarea } from '@/components/ui/textarea';
import { RESULT_LABELS } from '@/lib/labels';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { missingNote, type StepStatus } from './step-flow';
import { StepResultButtons } from './step-result-buttons';
import { PHONE_QUERY } from './frame/screens';
import { StepAttachButton, StepEvidenceBadge, StepTiles } from './step-evidence';
import { STEP_TONES } from './step-tones';
import type { StepEvidence } from './use-step-evidence';

interface Props {
  index: number;
  /** Background and left edge shared by the step row and its note row. */
  look?: string;
  step: RunStepDTO;
  result: StepResultDTO;
  editable: boolean;
  current: boolean;
  /** A save was refused for a missing NG note: show the message under an empty NG note. */
  attempted: boolean;
  /** Pictures and videos of the steps of this case. */
  evidence: StepEvidence;
  onPick: (status: StepStatus) => void;
  onSelect: () => void;
  onNote: (text: string) => void;
  onNoteEnter: () => void;
  /** Set when the user may log a defect: NG steps get a "Log defect" button. */
  onLogDefect?: () => void;
}

/** Round number cell: a status disc once judged, a ring for the current step, else a plain ring. */
function NumberCell({ n, status, current }: { n: number; status: ResultStatus; current: boolean }) {
  const tone = STEP_TONES[status];
  if (tone && !current) {
    const Icon = tone.icon;
    return (
      <span
        className={cn(
          'mx-auto inline-flex size-7 items-center justify-center rounded-full text-white',
          tone.solid,
        )}
      >
        <Icon aria-hidden className="size-4" strokeWidth={3} />
        <span className="sr-only">{n}</span>
      </span>
    );
  }
  return (
    <span
      className={cn(
        'mx-auto inline-flex size-7 items-center justify-center rounded-full border text-sm font-semibold',
        current
          ? 'border-primary bg-accent text-primary ring-4 ring-primary/15'
          : 'bg-card text-muted-foreground',
      )}
    >
      {n}
    </span>
  );
}

function ResultCell({
  result,
  editable,
  current,
  index,
  onPick,
  onSelect,
}: Pick<Props, 'result' | 'editable' | 'current' | 'index' | 'onPick' | 'onSelect'>) {
  const t = useT();
  const judged = result.status !== 'untested';
  const tone = STEP_TONES[result.status];
  if (!editable) {
    return judged ? (
      <ResultBadge status={result.status} />
    ) : (
      <span className="text-sm text-muted-foreground">{t('Untested')}</span>
    );
  }
  if (judged && !current) {
    return (
      <div className="flex items-center justify-end gap-2">
        {tone ? (
          <span
            className={cn(
              'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-sm font-semibold',
              tone.tint,
              tone.text,
            )}
          >
            <tone.icon aria-hidden className="size-4" />
            {RESULT_LABELS[result.status]}
          </span>
        ) : (
          <ResultBadge status={result.status} />
        )}
        <button
          type="button"
          onClick={onSelect}
          aria-label={`${t('Change')} ${index + 1}`}
          className="inline-flex items-center gap-1 whitespace-nowrap rounded-md px-1.5 py-1 text-sm text-muted-foreground hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
        >
          <Pencil aria-hidden className="size-3.5" />
          {t('Change step')}
        </button>
      </div>
    );
  }
  return (
    <div className="flex justify-end">
      <StepResultButtons
        stepNumber={index + 1}
        value={result.status}
        muted={!current}
        onPick={onPick}
      />
    </div>
  );
}

/** The note under a step: required for NG, optional for Blocked; plain text when read-only. */
function NoteRow({
  index,
  look,
  result,
  editable,
  attempted,
  evidence,
  onNote,
  onNoteEnter,
  onLogDefect,
}: Pick<
  Props,
  | 'index'
  | 'look'
  | 'result'
  | 'editable'
  | 'attempted'
  | 'evidence'
  | 'onNote'
  | 'onNoteEnter'
  | 'onLogDefect'
>) {
  const t = useT();
  // "Log defect" with an empty NG note: say what to do first and move to the note.
  const [asked, setAsked] = useState(false);
  const ng = result.status === 'ng';
  if (!editable) {
    return (
      <tr className={cn(look, 'max-md:block')}>
        <td className="max-md:hidden" />
        <td colSpan={3} className="pb-3 text-sm max-md:block max-md:px-3">
          <span className="font-semibold">{ng ? t('What was different?') : t('Note')}: </span>
          <span className="whitespace-multiline">{result.actual}</span>
        </td>
      </tr>
    );
  }
  const empty = missingNote(result);
  const id = `step-note-${index}`;
  const askForNote = empty && asked;
  return (
    <tr className={cn(look, 'max-md:block')}>
      <td className="max-md:hidden" />
      <td colSpan={3} className="pb-3 pr-3 max-md:block max-md:pl-3">
        <label htmlFor={id} className="mb-1 flex items-center gap-2 text-sm font-semibold">
          {ng ? t('What was different?') : t('Note')}
          {ng ? (
            <>
              <span aria-hidden className="text-destructive">
                *
              </span>
              <span className="text-xs font-normal text-muted-foreground">
                {t('Required for NG')}
              </span>
            </>
          ) : (
            <span className="text-xs font-normal text-muted-foreground">{t('Optional')}</span>
          )}
        </label>
        <div className="flex items-start gap-2 max-md:flex-wrap">
          <Textarea
            id={id}
            data-step-note={index}
            rows={1}
            maxLength={10000}
            aria-invalid={empty}
            aria-required={ng}
            className={cn(
              'max-h-48 min-h-9 bg-card max-md:basis-full',
              empty && 'border-destructive',
            )}
            value={result.actual}
            onChange={(e) => {
              setAsked(false);
              onNote(e.currentTarget.value);
            }}
            onPaste={(e) => {
              const images = Array.from(e.clipboardData.files).filter((f) =>
                f.type.startsWith('image/'),
              );
              // Text copied from Excel also carries an image: then paste the text.
              if (!evidence.canUpload || images.length === 0) return;
              if (Array.from(e.clipboardData.types).includes('text/plain')) return;
              e.preventDefault();
              e.stopPropagation();
              evidence.paste(index, images);
            }}
            onKeyDown={(e) => {
              if (
                e.key !== 'Enter' ||
                e.shiftKey ||
                e.ctrlKey ||
                e.metaKey ||
                e.nativeEvent.isComposing
              )
                return;
              e.preventDefault();
              onNoteEnter();
            }}
          />
          {ng && evidence.canUpload && (
            <StepAttachButton index={index} evidence={evidence} variant="button" />
          )}
          {ng && onLogDefect && (
            <button
              type="button"
              onClick={() => {
                if (!empty) return onLogDefect();
                setAsked(true);
                document.getElementById(id)?.focus();
              }}
              aria-disabled={empty}
              aria-describedby={askForNote ? `${id}-hint` : undefined}
              aria-label={`${t('Log defect')} ${index + 1}`}
              className={cn(
                'inline-flex h-9 shrink-0 items-center gap-1.5 rounded-md border border-destructive/40 bg-destructive/10 px-3 text-sm font-semibold text-destructive hover:bg-destructive/15 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none',
                empty && 'opacity-50',
              )}
            >
              <Bug aria-hidden className="size-4" />
              {t('Log defect')}
            </button>
          )}
        </div>
        {empty && attempted && (
          <p role="alert" className="mt-1 text-xs text-destructive">
            {t('Write what was different before saving.')}
          </p>
        )}
        {askForNote && (
          <p id={`${id}-hint`} role="alert" className="mt-1 text-xs text-destructive">
            {t('Write what was different first, then log the defect.')}
          </p>
        )}
        <p className="mt-1 flex flex-wrap items-center gap-x-3 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1 max-md:hidden">
            <Kbd>Enter</Kbd> {t('save and go to next step')} · <Kbd>Shift+Enter</Kbd>{' '}
            {t('new line')}
          </span>
          {evidence.canUpload && (
            <span className="inline-flex items-center gap-1 whitespace-nowrap">
              <Camera aria-hidden className="size-3.5" />
              {t('Pictures and videos are saved with')}
              <span className="rounded-full bg-destructive/10 px-2 py-0.5 font-semibold text-destructive">
                {t('Step {n}', { n: index + 1 })}
              </span>
            </span>
          )}
        </p>
      </td>
    </tr>
  );
}

/** One step of the steps table (the row, and the note row under it for NG / Blocked). */
export function StepRow(all: Props) {
  const { index, step, result, editable, evidence } = all;
  const current = editable && all.current;
  const props = { ...all, current };
  const t = useT();
  const tone = STEP_TONES[result.status];
  const judged = result.status !== 'untested';
  const showNote = result.status === 'ng' || result.status === 'blocked' || result.actual !== '';
  const files = evidence.forStep(index).length;
  const showAttachLink =
    editable &&
    evidence.canUpload &&
    result.status !== 'ng' &&
    (current || result.status === 'blocked');
  const showEvidenceRow = files > 0 || evidence.pendingFor(index).length > 0;
  const look = cn(
    'border-l-4 border-l-transparent',
    tone && judged && !current && `${tone.tint} ${tone.edge}`,
    current && 'border-l-primary bg-accent/60',
  );
  return (
    <>
      <tr
        aria-label={t('Step {number}', { number: index + 1 })}
        aria-current={current ? 'step' : undefined}
        data-step-row={index}
        className={cn(
          'border-t align-top max-md:grid max-md:grid-cols-[2.75rem_minmax(0,1fr)]',
          look,
        )}
        // On a phone a tap anywhere on a step makes it the current one.
        onClick={(e) => {
          if (!editable || current || !window.matchMedia(PHONE_QUERY).matches) return;
          if ((e.target as Element).closest('button, a, input, textarea, label')) return;
          all.onSelect();
        }}
      >
        <td className="w-10 px-1.5 py-3 text-center max-md:row-span-3 max-md:w-auto">
          <NumberCell n={index + 1} status={result.status} current={current} />
        </td>
        <td className="px-2 py-3 text-sm max-md:pb-1">
          <div className="flex flex-wrap items-center gap-2">
            <MultilineText value={step.action} rich />
            {current && (
              <span className="rounded-full bg-accent px-2 py-0.5 text-xs font-semibold text-accent-foreground">
                {t('Current')}
              </span>
            )}
            <StepEvidenceBadge count={files} />
          </div>
          {step.sharedStepName && (
            <span
              title={t('From a shared step')}
              className="mt-1 inline-block max-w-full truncate rounded-sm bg-secondary px-1.5 py-0.5 text-xs font-medium text-muted-foreground"
            >
              {step.sharedStepName}
            </span>
          )}
        </td>
        <td className="px-2 py-3 text-sm max-md:col-start-2 max-md:py-0 max-md:text-muted-foreground">
          <span className="md:hidden">{t('Expected')}: </span>
          <MultilineText value={step.expected} rich />
          {showAttachLink && (
            <div className="mt-2">
              <StepAttachButton index={index} evidence={evidence} variant="link" />
            </div>
          )}
        </td>
        <td
          className={cn(
            'px-2 py-3 text-right',
            current
              ? 'max-md:col-span-2 max-md:col-start-1'
              : 'max-md:col-start-2 max-md:py-1 max-md:text-left',
            // Only the current step has buttons on a phone.
            editable && !current && !judged && 'max-md:hidden',
          )}
        >
          <ResultCell {...props} />
        </td>
      </tr>
      {showNote && <NoteRow {...props} look={look} />}
      {showEvidenceRow && (
        <tr className={cn(look, 'max-md:block')}>
          <td className="max-md:hidden" />
          <td colSpan={3} className="pb-3 pr-3 max-md:block max-md:pl-3">
            <StepTiles index={index} evidence={evidence} />
          </td>
        </tr>
      )}
    </>
  );
}
