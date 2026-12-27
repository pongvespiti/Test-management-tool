'use client';

import type { AttachmentDTO } from '@tmt/shared';
import { Download, File as FileGeneric, Play, Trash2, Upload } from 'lucide-react';
import { useState } from 'react';
import { IconButton } from '@/components/common/icon-button';
import { Progress } from '@/components/ui/progress';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useT } from '@/lib/i18n';
import { formatBytes, formatUploadStamp } from '@/lib/format';
import { cn } from '@/lib/utils';
import { formatClock } from './time';

/** One compact tile: 64 px square, so a row of them does not make a step row much taller. */
export const TILE = 'relative size-16 shrink-0';
const ACTION =
  'size-6 rounded-full bg-black/60 text-white hover:bg-black/80 hover:text-white focus-visible:bg-black/80';

/** What the tile tells (name, size, uploader, upload time), as one line for the screen reader. */
function describe(a: AttachmentDTO): string {
  return [
    a.fileName,
    formatBytes(a.sizeBytes),
    a.createdBy?.displayName,
    formatUploadStamp(a.createdAt),
  ]
    .filter(Boolean)
    .join(' · ');
}

/**
 * The picture of a step file tile: the image or first video frame (cover) with a play badge and the
 * length once known, a file icon for anything else. The parent decides what the tile does on click
 * (it must be a `group/thumb` for the badge to hide on hover).
 */
export function ThumbFace({
  attachment: a,
  src,
  whole = false,
}: {
  attachment: AttachmentDTO;
  src: string;
  /** Show all of the picture, with room around it, instead of filling the tile. */
  whole?: boolean;
}) {
  const fit = whole ? 'object-contain' : 'object-cover';
  const isImage = a.mimeType.startsWith('image/');
  const isVideo = a.mimeType.startsWith('video/');
  const [seconds, setSeconds] = useState<number | null>(null);
  return (
    <span
      className={cn(
        'relative flex size-full items-center justify-center overflow-hidden rounded-lg border',
        isImage ? 'bg-muted' : 'bg-foreground text-white/80',
      )}
    >
      {isImage ? (
        <img src={src} alt="" loading="lazy" className={cn('size-full', fit)} />
      ) : isVideo ? (
        <>
          <video
            src={`${src}#t=0.1`}
            preload="metadata"
            muted
            playsInline
            aria-hidden
            tabIndex={-1}
            className={cn('size-full', fit)}
            onLoadedMetadata={(e) => {
              const d = e.currentTarget.duration;
              if (Number.isFinite(d) && d > 0) setSeconds(d);
            }}
          />
          <span
            data-testid="play-badge"
            className="absolute flex size-6 items-center justify-center rounded-full bg-white text-foreground transition-opacity group-hover/thumb:opacity-0 group-focus-within/thumb:opacity-0"
          >
            <Play className="size-3 fill-current" aria-hidden />
          </span>
          {seconds !== null && (
            <span
              data-testid="video-duration"
              className="absolute right-0.5 bottom-0.5 rounded bg-black/60 px-1 font-mono text-[10px] leading-4 text-white"
            >
              {formatClock(seconds)}
            </span>
          )}
        </>
      ) : (
        <FileGeneric className="size-6" strokeWidth={1.6} aria-hidden />
      )}
    </span>
  );
}

/**
 * One step file as a small thumbnail: picture or first video frame (cover) with a play badge and
 * the length once known, a file icon for anything else. Open, download and delete appear on hover
 * and on keyboard focus; name, size, uploader and time are in the tooltip and the accessible name.
 */
export function StepThumb({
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
  return (
    <li className={cn(TILE, 'group/thumb')}>
      <Tooltip>
        <TooltipTrigger asChild>
          <a
            href={openUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={t('Open {name}', { name: describe(a) })}
            className="block size-full rounded-lg focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:outline-none"
          >
            <ThumbFace attachment={a} src={openUrl} />
          </a>
        </TooltipTrigger>
        <TooltipContent side="bottom" collisionPadding={8} className="max-w-64 break-words">
          {describe(a)}
        </TooltipContent>
      </Tooltip>
      <div
        className={cn(
          'absolute top-0.5 right-0.5 flex gap-0.5 opacity-0 transition-opacity',
          'group-hover/thumb:opacity-100 group-focus-within/thumb:opacity-100 pointer-coarse:opacity-100',
        )}
      >
        <IconButton label={t('Download {name}', { name: a.fileName })} className={ACTION} asChild>
          <a href={downloadUrl}>
            <Download className="size-3.5" />
          </a>
        </IconButton>
        {onDelete && (
          <IconButton
            label={t('Delete {name}', { name: a.fileName })}
            className={ACTION}
            onClick={onDelete}
          >
            <Trash2 className="size-3.5" />
          </IconButton>
        )}
      </div>
    </li>
  );
}

/** A step file still uploading: the same small square with a progress bar. */
export function PendingStepThumb({ name, progress }: { name: string; progress: number }) {
  const t = useT();
  return (
    <li className={TILE} title={name}>
      <div className="flex size-full flex-col items-center justify-center gap-1.5 rounded-lg border bg-muted px-1.5 text-muted-foreground">
        <Upload className="size-4" strokeWidth={1.6} aria-hidden />
        <Progress
          value={progress * 100}
          aria-label={`${t('Uploading')} ${name}`}
          className="h-1 w-full"
        />
      </div>
    </li>
  );
}
