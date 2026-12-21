'use client';

import type { AttachmentDTO } from '@tmt/shared';
import {
  Download,
  File as FileGeneric,
  FileArchive,
  FileSpreadsheet,
  FileText,
  Film,
  Trash2,
  Upload,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { confirmDelete } from '@/components/common/confirm-host';
import { IconButton } from '@/components/common/icon-button';
import { Progress } from '@/components/ui/progress';
import { translateNow, useT } from '@/lib/i18n';
import { attachmentRoleLabel } from '@/lib/labels';
import { cn } from '@/lib/utils';
import {
  attachmentUrl,
  useDeleteAttachment,
  useUploadAttachment,
  type AttachableType,
} from '@/services/collab';
import { formatBytes, formatDateTime } from '@/lib/format';
import { notifyError } from '@/lib/notify';
import { useAuth } from '@/providers/auth-provider';
import { useProject } from '@/providers/project-provider';
import { isModalOpen, isTextEntry, pastedImageName } from './dom';
import { EvidenceTile, PendingEvidenceTile } from './evidence-tile';
import { UploadDropZone } from './upload-drop-zone';

interface Pending {
  id: number;
  name: string;
  progress: number;
}

const THUMB =
  'flex h-[76px] items-center justify-center overflow-hidden rounded-lg border bg-[#e9ecef] text-muted-foreground';

function FileIcon({ mime }: { mime: string }) {
  const props = { className: 'size-[26px]', strokeWidth: 1.6, 'aria-hidden': true } as const;
  if (mime.startsWith('video/')) return <Film {...props} />;
  if (mime === 'application/pdf') return <FileText {...props} />;
  if (mime.includes('spreadsheet') || mime.includes('excel') || mime === 'text/csv')
    return <FileSpreadsheet {...props} />;
  if (mime.includes('zip') || mime.includes('compressed') || mime.includes('gzip'))
    return <FileArchive {...props} />;
  return <FileGeneric {...props} />;
}

/**
 * Evidence files of a run case or defect: thumbnails, drag & drop / click upload with progress and,
 * when `pasteToUpload` is on, screenshots pasted with Ctrl+V anywhere on the page (outside text
 * fields that receive text).
 */
export function AttachmentsPanel({
  entityType,
  entityId,
  attachments,
  canUpload,
  pasteToUpload = false,
  imagesOnly = false,
  showUploadTime = false,
  tiles = false,
}: {
  entityType: AttachableType;
  entityId: number;
  attachments: AttachmentDTO[];
  canUpload: boolean;
  pasteToUpload?: boolean;
  /** Only pictures are taken: the drop zone rejects other files and the picker lists images only. */
  imagesOnly?: boolean;
  /** Date and time of the upload under each file (the run case Result tab). */
  showUploadTime?: boolean;
  /**
   * Evidence layout of the approved Result tab: the drop zone first (one line), then larger tiles
   * with a type icon, a play badge for video, and the upload date and time on its own line.
   */
  tiles?: boolean;
}) {
  const t = useT();
  const { projectId, role } = useProject();
  const { user } = useAuth();
  const { mutateAsync: uploadFile } = useUploadAttachment(projectId);
  const remove = useDeleteAttachment(projectId);
  const [pending, setPending] = useState<Pending[]>([]);
  const nextId = useRef(1);

  const start = useCallback(
    (file: Blob, name: string) => {
      const id = nextId.current++;
      setPending((p) => [...p, { id, name, progress: 0 }]);
      uploadFile({
        entityType,
        entityId,
        file,
        fileName: name,
        onProgress: (f) =>
          setPending((p) => p.map((x) => (x.id === id ? { ...x, progress: f } : x))),
      })
        .catch((err) => notifyError(err, translateNow('Could not upload {name}', { name })))
        .finally(() => setPending((p) => p.filter((x) => x.id !== id)));
    },
    [uploadFile, entityType, entityId],
  );

  const askDelete = (a: AttachmentDTO) =>
    confirmDelete(`file “${a.fileName}”`, () =>
      remove
        .mutateAsync({ attachmentId: a.id, entityType, entityId })
        .catch((e) => notifyError(e, 'Could not delete the file')),
    );
  const mayDeleteFile = (a: AttachmentDTO) =>
    canUpload && (a.createdBy?.id === user?.id || role === 'lead');

  useEffect(() => {
    if (!pasteToUpload || !canUpload) return;
    const onPaste = (e: ClipboardEvent) => {
      const data = e.clipboardData;
      if (!data) return;
      const images = Array.from(data.files).filter((f) => f.type.startsWith('image/'));
      if (images.length === 0) return;
      // Text copied from Excel also carries an image: inside a text field paste the text.
      if (isTextEntry(e.target) && Array.from(data.types).includes('text/plain')) return;
      if (isModalOpen()) return;
      e.preventDefault();
      images.forEach((f) =>
        start(f, f.name && f.name !== 'image.png' ? f.name : pastedImageName(f)),
      );
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [pasteToUpload, canUpload, start]);

  const dropZone = canUpload && (
    <UploadDropZone
      onFiles={(files) => files.forEach((f) => start(f, f.name))}
      imagesOnly={imagesOnly}
      pasteToUpload={pasteToUpload}
      compact={tiles}
    />
  );

  return (
    <div className="flex flex-col gap-2">
      {attachments.length === 0 && pending.length === 0 && !canUpload && (
        <p className="text-sm text-muted-foreground">
          {imagesOnly ? t('No pictures yet.') : t('No files attached.')}
        </p>
      )}
      {tiles && dropZone}
      {tiles && (attachments.length > 0 || pending.length > 0) && (
        <ul className="m-0 flex list-none flex-wrap items-start gap-3 p-0">
          {attachments.map((a) => (
            <EvidenceTile
              key={a.id}
              attachment={a}
              openUrl={attachmentUrl(projectId, a.id)}
              downloadUrl={attachmentUrl(projectId, a.id, true)}
              onDelete={mayDeleteFile(a) ? () => askDelete(a) : undefined}
            />
          ))}
          {pending.map((p) => (
            <PendingEvidenceTile key={`pending-${p.id}`} name={p.name} progress={p.progress} />
          ))}
        </ul>
      )}
      {!tiles && (attachments.length > 0 || pending.length > 0) && (
        <ul className="m-0 flex list-none flex-wrap items-start gap-2.5 p-0">
          {attachments.map((a) => {
            const isImage = a.mimeType.startsWith('image/');
            const mayDelete = mayDeleteFile(a);
            const openUrl = attachmentUrl(projectId, a.id);
            return (
              <li key={a.id} className="flex w-[132px] min-w-0 flex-col gap-1">
                <a
                  href={openUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={t('Open {fileName}', { fileName: a.fileName })}
                  className={THUMB}
                >
                  {isImage ? (
                    <img src={openUrl} alt="" loading="lazy" className="size-full object-cover" />
                  ) : (
                    <FileIcon mime={a.mimeType} />
                  )}
                </a>
                <div className="flex items-center justify-between gap-0.5">
                  <span className="min-w-0 truncate text-xs font-medium" title={a.fileName}>
                    {a.fileName}
                  </span>
                  <div className="flex shrink-0">
                    <IconButton
                      label={t('Download {fileName}', { fileName: a.fileName })}
                      className="size-6"
                      asChild
                    >
                      <a href={attachmentUrl(projectId, a.id, true)}>
                        <Download className="size-3.5" />
                      </a>
                    </IconButton>
                    {mayDelete && (
                      <IconButton
                        label={t('Delete {fileName}', { fileName: a.fileName })}
                        tone="danger"
                        className="size-6"
                        onClick={() => askDelete(a)}
                      >
                        <Trash2 className="size-3.5" />
                      </IconButton>
                    )}
                  </div>
                </div>
                <span
                  className="truncate text-xs text-muted-foreground"
                  title={`${a.createdBy?.displayName ?? t('Unknown')} · ${formatDateTime(a.createdAt)}`}
                >
                  {formatBytes(a.sizeBytes)}
                  {a.createdBy ? ` · ${a.createdBy.displayName}` : ''}
                </span>
                {a.role && (
                  <span
                    className={cn(
                      'w-fit rounded-full px-2 py-0.5 text-xs font-semibold',
                      a.role === 'expected_screen'
                        ? 'bg-success/10 text-success'
                        : 'bg-destructive/10 text-destructive',
                    )}
                  >
                    {attachmentRoleLabel(a.role)}
                  </span>
                )}
                {showUploadTime && (
                  <time
                    dateTime={a.createdAt}
                    className="truncate text-xs text-muted-foreground"
                    title={formatDateTime(a.createdAt)}
                  >
                    {formatDateTime(a.createdAt)}
                  </time>
                )}
              </li>
            );
          })}
          {pending.map((p) => (
            <li key={`pending-${p.id}`} className="flex w-[132px] min-w-0 flex-col gap-1">
              <div className={THUMB}>
                <Upload className="size-[22px]" strokeWidth={1.6} aria-hidden />
              </div>
              <span className="truncate text-xs" title={p.name}>
                {p.name}
              </span>
              <Progress
                value={p.progress * 100}
                aria-label={t('Uploading {name}', { name: p.name })}
                className="h-1.5"
              />
            </li>
          ))}
        </ul>
      )}
      {!tiles && dropZone}
    </div>
  );
}
