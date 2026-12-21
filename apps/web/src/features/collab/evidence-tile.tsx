'use client';

import type { AttachmentDTO } from '@tmt/shared';
import { Download, File as FileGeneric, Film, ImageIcon, Play, Trash2, Upload } from 'lucide-react';
import { useState } from 'react';
import { IconButton } from '@/components/common/icon-button';
import { Progress } from '@/components/ui/progress';
import { useT } from '@/lib/i18n';
import { formatBytes, formatUploadStamp } from '@/lib/format';
import { cn } from '@/lib/utils';
import { formatClock } from '../runs/time';

const TILE = 'flex w-[176px] min-w-0 flex-col gap-0.5';
const THUMB = 'relative flex h-[104px] items-center justify-center overflow-hidden rounded-lg';
const BADGE =
  'absolute flex size-[22px] items-center justify-center rounded-md bg-black/55 text-white';
const OVERLAY_BUTTON =
  'size-[22px] rounded-full bg-black/55 text-white hover:bg-black/75 hover:text-white';

/** The small type icon in the corner of a tile. */
function TypeBadge({ mime }: { mime: string }) {
  const props = { className: 'size-3.5', strokeWidth: 1.8, 'aria-hidden': true } as const;
  return (
    <span data-testid="type-badge" className={cn(BADGE, 'top-1.5 left-1.5')}>
      {mime.startsWith('image/') ? (
        <ImageIcon {...props} />
      ) : mime.startsWith('video/') ? (
        <Film {...props} />
      ) : (
        <FileGeneric {...props} />
      )}
    </span>
  );
}

/**
 * One evidence file as a larger tile (approved mockup of the Result tab): picture or dark video
 * frame with a type icon, a play badge for video, download / delete in the corner, then the file
 * name, size and uploader, and the upload date and time on a line of its own. The server gives no
 * video length, so a hidden `<video preload="metadata">` reads it and the badge shows it once known.
 */
export function EvidenceTile({
  attachment: a,
  openUrl,
  downloadUrl,
  onDelete,
}: {
  attachment: AttachmentDTO;
  openUrl: string;
  downloadUrl: string;
  /** Set when the signed-in user may delete the file. */
  onDelete?: () => void;
}) {
  const t = useT();
  const isImage = a.mimeType.startsWith('image/');
  const isVideo = a.mimeType.startsWith('video/');
  const [seconds, setSeconds] = useState<number | null>(null);
  return (
    <li className={TILE}>
      <div className={cn(THUMB, 'bg-foreground')}>
        <a
          href={openUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={t('Open {fileName}', { fileName: a.fileName })}
          className="flex size-full items-center justify-center text-white/80"
        >
          {isImage ? (
            <img src={openUrl} alt="" loading="lazy" className="size-full object-cover" />
          ) : isVideo ? (
            <>
              <span
                data-testid="play-badge"
                className="flex size-10 items-center justify-center rounded-full bg-white text-foreground"
              >
                <Play className="size-5 fill-current" aria-hidden />
              </span>
              <video
                src={openUrl}
                preload="metadata"
                muted
                aria-hidden
                className="hidden"
                onLoadedMetadata={(e) => {
                  const d = e.currentTarget.duration;
                  if (Number.isFinite(d) && d > 0) setSeconds(d);
                }}
              />
            </>
          ) : (
            <FileGeneric className="size-7" strokeWidth={1.6} aria-hidden />
          )}
        </a>
        <TypeBadge mime={a.mimeType} />
        {seconds !== null && (
          <span
            data-testid="video-duration"
            className="absolute right-1.5 bottom-1.5 rounded-md bg-black/55 px-1.5 py-0.5 font-mono text-[11px] leading-none text-white"
          >
            {formatClock(seconds)}
          </span>
        )}
        <div className="absolute top-1.5 right-1.5 flex gap-1">
          <IconButton
            label={t('Download {fileName}', { fileName: a.fileName })}
            className={OVERLAY_BUTTON}
            asChild
          >
            <a href={downloadUrl}>
              <Download className="size-3" />
            </a>
          </IconButton>
          {onDelete && (
            <IconButton
              label={t('Delete {fileName}', { fileName: a.fileName })}
              className={OVERLAY_BUTTON}
              onClick={onDelete}
            >
              <Trash2 className="size-3" />
            </IconButton>
          )}
        </div>
      </div>
      <span className="mt-1 truncate font-mono text-xs font-semibold" title={a.fileName}>
        {a.fileName}
      </span>
      <span className="truncate text-xs text-muted-foreground">
        <span className="font-semibold text-foreground">{formatBytes(a.sizeBytes)}</span>
        {a.createdBy ? ` · ${a.createdBy.displayName}` : ''}
      </span>
      <time dateTime={a.createdAt} className="truncate text-xs text-muted-foreground">
        {formatUploadStamp(a.createdAt)}
      </time>
    </li>
  );
}

/** A file still uploading, drawn like a tile. */
export function PendingEvidenceTile({ name, progress }: { name: string; progress: number }) {
  const t = useT();
  return (
    <li className={TILE}>
      <div className={cn(THUMB, 'border bg-muted text-muted-foreground')}>
        <Upload className="size-[22px]" strokeWidth={1.6} aria-hidden />
      </div>
      <span className="mt-1 truncate text-xs" title={name}>
        {name}
      </span>
      <Progress value={progress * 100} aria-label={`${t('Uploading')} ${name}`} className="h-1.5" />
    </li>
  );
}
