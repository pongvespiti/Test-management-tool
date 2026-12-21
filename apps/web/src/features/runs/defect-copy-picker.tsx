'use client';

import type { AttachmentDTO, RunCaseDTO } from '@tmt/shared';
import { File as FileIcon, Paperclip, Play, Plus, Video } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Checkbox } from '@/components/ui/checkbox';
import { Button } from '@/components/ui/button';
import { formatUploadStamp } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { notifyError } from '@/lib/notify';
import { cn } from '@/lib/utils';
import { useProject } from '@/providers/project-provider';
import { attachmentUrl, useAttachments, useUploadAttachment } from '@/services/collab';
import { useOptions } from '@/services/options';
import { pastedImageName } from '../collab/dom';
import {
  actualScreenId,
  copyFileOptions,
  selectedCopyIds,
  type CopyFileOption,
} from './defect-copy-files';

/** What the picker tells the form: the ticked ids, and whether the file lists have loaded. */
export interface CopySelection {
  ids: string[];
  ready: boolean;
}

/** Files the picker accepts: pictures and videos, like the step evidence. */
const ACCEPT = 'image/*,video/*';

function Thumb({ a, projectId }: { a: AttachmentDTO; projectId: number }) {
  const box =
    'flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-md border bg-muted';
  if (a.mimeType.startsWith('image/'))
    return (
      <span className={box}>
        <img
          src={attachmentUrl(projectId, a.id)}
          alt=""
          className="size-full object-cover"
          loading="lazy"
        />
      </span>
    );
  const Icon = a.mimeType.startsWith('video/') ? Play : FileIcon;
  return (
    <span className={box}>
      <Icon aria-hidden className="size-5 text-muted-foreground" />
    </span>
  );
}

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
}: {
  option: CopyFileOption;
  screen: CopyFileOption['screen'];
  checked: boolean;
  disabled: boolean;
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
  return (
    <li>
      <label
        className={cn(
          'flex cursor-pointer items-center gap-3 rounded-lg border bg-card p-2.5',
          checked && 'border-primary/40 bg-accent/30',
          disabled && !checked && 'cursor-not-allowed opacity-60',
        )}
      >
        <Checkbox
          checked={checked}
          disabled={disabled && !checked}
          onCheckedChange={(v) => onToggle(v === true)}
          aria-label={`${title} · ${a.fileName}`}
        />
        <Thumb a={a} projectId={projectId} />
        <span className="flex min-w-0 flex-col gap-0.5">
          <span className="truncate text-sm font-semibold" title={a.fileName}>
            {title}
          </span>
          <span className="truncate text-xs text-muted-foreground">
            {[where, ...stamp].join(' · ')}
          </span>
          <span className="flex flex-wrap gap-1.5">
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
 * ticked), Add file and pasted pictures (saved as evidence of the failing step). Reports the ticked
 * ids to the form through `onChange`.
 */
export function DefectCopyPicker({
  rc,
  runCode,
  stepIndex,
  onChange,
}: {
  rc: Pick<RunCaseDTO, 'id' | 'displayId' | 'testCaseId'>;
  runCode: string;
  stepIndex: number;
  onChange: (selection: CopySelection) => void;
}) {
  const t = useT();
  const { projectId } = useProject();
  const options = useOptions();
  const max = options.data?.limits.maxDefectCopyAttachments ?? 0;
  const runFiles = useAttachments(projectId, 'run_case', rc.id);
  const references = useAttachments(projectId, 'test_case', rc.testCaseId);
  const { mutateAsync: uploadFile, isPending: uploading } = useUploadAttachment(projectId);
  const input = useRef<HTMLInputElement>(null);
  const [unticked, setUnticked] = useState<ReadonlySet<string>>(new Set());
  const [ticked, setTicked] = useState<ReadonlySet<string>>(new Set());

  const list = useMemo(
    () => copyFileOptions(references.data ?? [], runFiles.data ?? [], stepIndex),
    [references.data, runFiles.data, stepIndex],
  );
  const ids = useMemo(
    () => selectedCopyIds(list, unticked, ticked, max),
    [list, unticked, ticked, max],
  );
  const actualId = actualScreenId(list, ids);
  // The form must not submit before the lists are in, or nothing would be copied.
  const ready = !runFiles.isPending && !references.isPending && options.data !== undefined;
  const key = ids.join(',');
  useEffect(() => {
    onChange({ ids: key === '' ? [] : key.split(','), ready });
  }, [key, ready, onChange]);

  const add = useCallback(
    (files: File[], pasted = false) =>
      files.forEach((f) =>
        uploadFile({
          entityType: 'run_case',
          entityId: rc.id,
          stepIndex,
          file: f,
          fileName: pasted && (!f.name || f.name === 'image.png') ? pastedImageName(f) : f.name,
        }).catch((err) => notifyError(err, 'Could not upload the file')),
      ),
    [uploadFile, rc.id, stepIndex],
  );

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

  const toggle = (o: CopyFileOption, on: boolean) => {
    const id = o.attachment.id;
    const flip = (s: ReadonlySet<string>, on: boolean) => {
      const next = new Set(s);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    };
    if (o.defaultOn) setUnticked((s) => flip(s, !on));
    else setTicked((s) => flip(s, on));
  };
  const full = ids.length >= max;
  return (
    <section aria-label={t('Attachments')} className="flex flex-col gap-2">
      <h3 className="flex items-center gap-2 text-sm font-semibold">
        <Paperclip aria-hidden className="size-4" />
        {t('Attachments ({n} selected)', { n: ids.length })}
      </h3>
      <div className="flex flex-col gap-3 rounded-lg border bg-muted/40 p-3">
        {list.length > 0 && (
          <ul className="m-0 grid list-none gap-2 p-0 sm:grid-cols-2">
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
                onToggle={(on) => toggle(o, on)}
                rc={rc}
                runCode={runCode}
                stepIndex={stepIndex}
                projectId={projectId}
              />
            ))}
          </ul>
        )}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted-foreground">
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
            loading={uploading}
            onClick={() => input.current?.click()}
          >
            <Plus aria-hidden />
            {t('Add file')}
          </Button>
          <span>{t('or paste a picture (Ctrl+V)')}</span>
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
