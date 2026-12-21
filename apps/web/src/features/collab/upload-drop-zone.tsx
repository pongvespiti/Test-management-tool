'use client';

import { Upload } from 'lucide-react';
import { useDropzone, type FileRejection } from 'react-dropzone';
import { translateNow, useT } from '@/lib/i18n';
import { notifyError } from '@/lib/notify';
import { cn } from '@/lib/utils';

const IMAGES_ONLY = { 'image/*': [] as string[] };

function onReject(rejections: FileRejection[]) {
  for (const r of rejections) {
    notifyError(
      new Error(r.errors.map((e) => e.message).join('; ')),
      translateNow('{name} rejected', { name: r.file.name }),
    );
  }
}

/**
 * Drag & drop / click area of the attachments panel. `compact` is the one-line bar of the Result
 * tab evidence: "Paste or drop files and screenshots (Ctrl+V)  Browse".
 */
export function UploadDropZone({
  onFiles,
  imagesOnly,
  pasteToUpload,
  compact = false,
}: {
  onFiles: (files: File[]) => void;
  imagesOnly: boolean;
  pasteToUpload: boolean;
  compact?: boolean;
}) {
  const t = useT();
  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop: onFiles,
    onDropRejected: onReject,
    multiple: true,
    accept: imagesOnly ? IMAGES_ONLY : undefined,
  });

  return (
    <div
      {...getRootProps({
        role: 'button',
        'aria-label': t(imagesOnly ? 'Upload pictures' : 'Upload files'),
      })}
      className={cn(
        'flex cursor-pointer items-center justify-center gap-2.5 rounded-lg border border-dashed border-input bg-card text-center transition-colors outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50',
        compact ? 'px-3 py-2.5' : 'p-3',
        isDragActive && 'border-primary bg-accent',
      )}
    >
      <input {...getInputProps()} />
      <Upload
        className={cn('size-5 shrink-0', compact ? 'text-muted-foreground' : 'text-[#495057]')}
        strokeWidth={1.6}
        aria-hidden
      />
      {compact ? (
        <p className="text-sm text-muted-foreground">
          {pasteToUpload
            ? t('Paste or drop files and screenshots (Ctrl+V)')
            : t('Drop files here or click to choose')}{' '}
          <span className="font-semibold text-primary">{t('Browse')}</span>
        </p>
      ) : (
        <p className="text-sm text-muted-foreground">
          {imagesOnly
            ? t('Drop pictures here or click to choose')
            : t('Drop files here or click to choose')}
          {pasteToUpload ? ` — ${t('or paste a screenshot (Ctrl+V)')}` : ''}
        </p>
      )}
    </div>
  );
}
