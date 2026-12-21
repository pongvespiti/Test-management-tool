'use client';

import type { RunCaseDTO } from '@tmt/shared';
import { Paperclip, Plus, Video } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { Checkbox } from '@/components/ui/checkbox';
import { Button } from '@/components/ui/button';
import { formatUploadStamp } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { useProject } from '@/providers/project-provider';
import { attachmentUrl } from '@/services/collab';
import type { CopyFileOption } from './defect-copy-files';
import { ThumbFace, TILE } from './step-thumb';
import type { DefectEvidence } from './use-defect-evidence';

/** Files the picker accepts: pictures and videos, like the step evidence. */
const ACCEPT = 'image/*,video/*';

function Tag({
  tone,
  children,
}: {
  tone: 'success' | 'destructive' | 'info';
  children: React.ReactNode;
}) {
  const look = {
    success: 'bg-success/10 text-success',
    destructive: 'bg-destructive/10 text-destructive',
    info: 'bg-accent text-accent-foreground',
  }[tone];
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold',
        look,
      )}
    >
      {children}
    </span>
  );
}

function OptionCard({
  option,
  screen,
  checked,
  disabled,
  onToggle,
  rc,
  runCode,
  stepIndex,
  projectId,
  unavailable,
}: {
  option: CopyFileOption;
  screen: CopyFileOption['screen'];
  checked: boolean;
  disabled: boolean;
  /** The API said the stored file is gone. */
  unavailable: boolean;
  onToggle: (on: boolean) => void;
  rc: Pick<RunCaseDTO, 'displayId'>;
  runCode: string;
  stepIndex: number;
  projectId: number;
}) {
  const t = useT();
  const a = option.attachment;
  const video = a.mimeType.startsWith('video/');
  const title =
    option.kind === 'reference'
      ? t('Reference picture')
      : option.kind === 'step' && !video && a.mimeType.startsWith('image/')
        ? t('Evidence screenshot')
        : a.fileName;
  // Reference pictures belong to the test case, not to a step.
  const where =
    option.kind === 'reference'
      ? t('From {displayId}', { displayId: rc.displayId })
      : a.stepIndex === null
        ? t('From {run} › {displayId}', { run: runCode, displayId: rc.displayId })
        : t('From {run} › {displayId} › Step {n}', {
            run: runCode,
            displayId: rc.displayId,
            n: a.stepIndex + 1,
          });
  const stamp = [a.createdBy?.displayName, formatUploadStamp(a.createdAt)].filter(Boolean);
  const off = disabled && !checked;
  return (
    <li>
      <label
        className={cn(
          'flex cursor-pointer items-center gap-3 rounded-lg border bg-card p-2.5',
          checked && 'border-primary/40 bg-accent/30',
          (off || unavailable) && 'cursor-not-allowed opacity-60',
        )}
      >
        <Checkbox
          checked={checked}
          disabled={off || unavailable}
          onCheckedChange={(v) => onToggle(v === true)}
          aria-label={`${title} · ${a.fileName}`}
        />
        <span className={cn(TILE, 'group/thumb')}>
          <ThumbFace attachment={a} src={attachmentUrl(projectId, a.id)} />
        </span>
        <span className="flex min-w-0 flex-col gap-0.5">
          <span className="truncate text-sm font-semibold" title={a.fileName}>
            {title}
          </span>
          <span className="text-xs break-words text-muted-foreground">{where}</span>
          <span className="text-xs break-words text-muted-foreground">{stamp.join(' · ')}</span>
          <span className="flex flex-wrap gap-1.5">
            {unavailable && <Tag tone="destructive">{t('File is missing')}</Tag>}
            {screen === 'expected' && <Tag tone="success">{t('Expected screen')}</Tag>}
            {screen === 'actual' && <Tag tone="destructive">{t('Actual screen')}</Tag>}
            {video && (
              <Tag tone="info">
                <Video aria-hidden className="size-3" />
                {t('Video · Step {n}', { n: stepIndex + 1 })}
              </Tag>
            )}
          </span>
        </span>
      </label>
    </li>
  );
}

/**
 * "Attachments (n selected)" of a defect logged from an NG step: the reference pictures of the case
 * and the files of the run case as checkboxes (the case pictures and the failing step's files are
 * ticked), Add file and pasted pictures (saved as evidence of the failing step at once). The state
 * lives in `useDefectEvidence`, owned by the dialog.
 */
export function DefectCopyPicker({
  rc,
  runCode,
  stepIndex,
  evidence,
  columns = false,
}: {
  rc: Pick<RunCaseDTO, 'displayId'>;
  runCode: string;
  stepIndex: number;
  evidence: DefectEvidence;
  /** Cards two per row by the width of the form (the two-column dialog) instead of the screen. */
  columns?: boolean;
}) {
  const t = useT();
  const { projectId } = useProject();
  const input = useRef<HTMLInputElement>(null);
  const { list, ids, actualId, full, max, missing, add } = evidence;

  // Pasting a picture anywhere in the dialog adds it as evidence of the failing step.
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const images = Array.from(e.clipboardData?.files ?? []).filter((f) =>
        f.type.startsWith('image/'),
      );
      if (images.length === 0 || Array.from(e.clipboardData?.types ?? []).includes('text/plain'))
        return;
      e.preventDefault();
      add(images, true);
    };
    document.addEventListener('paste', onPaste);
    return () => document.removeEventListener('paste', onPaste);
  }, [add]);

  return (
    <section aria-label={t('Attachments')} className="flex flex-col gap-2">
      <h3 className="flex items-center gap-2 text-sm font-semibold">
        <Paperclip aria-hidden className="size-4" />
        {t('Attachments ({n} selected)', { n: ids.length })}
      </h3>
      <div className="flex flex-col gap-3 rounded-lg border bg-muted/40 p-3">
        {list.length > 0 && (
          <ul
            className={cn(
              'm-0 grid list-none gap-2 p-0',
              columns ? '@xl:grid-cols-2' : 'sm:grid-cols-2',
            )}
          >
            {list.map((o) => (
              <OptionCard
                key={o.attachment.id}
                option={o}
                screen={
                  o.screen === 'expected'
                    ? 'expected'
                    : o.attachment.id === actualId
                      ? 'actual'
                      : null
                }
                checked={ids.includes(o.attachment.id)}
                disabled={full}
                unavailable={missing.has(o.attachment.id)}
                onToggle={(on) => evidence.toggle(o, on)}
                rc={rc}
                runCode={runCode}
                stepIndex={stepIndex}
                projectId={projectId}
              />
            ))}
          </ul>
        )}
        <div className="flex flex-wrap items-start gap-x-4 gap-y-2 text-sm text-muted-foreground">
          <input
            ref={input}
            type="file"
            multiple
            hidden
            accept={ACCEPT}
            aria-label={t('Add file')}
            onChange={(e) => {
              add(Array.from(e.currentTarget.files ?? []));
              e.currentTarget.value = '';
            }}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            loading={evidence.uploading}
            onClick={() => input.current?.click()}
          >
            <Plus aria-hidden />
            {t('Add file')}
          </Button>
          <span className="flex flex-col gap-0.5 self-center">
            <span>{t('or paste a picture (Ctrl+V)')}</span>
            <span className="text-xs">
              {t('Also saved as evidence of Step {n}', { n: stepIndex + 1 })}
            </span>
          </span>
          <span className="min-w-0 flex-1">
            {full
              ? t('Up to {max} files are copied.', { max })
              : t(
                  'Copied to the defect so the developer sees the expected screen, the actual screen and the recording.',
                )}
          </span>
        </div>
      </div>
    </section>
  );
}
