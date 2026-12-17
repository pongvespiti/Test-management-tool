'use client';

import type { AttachmentDTO } from '@tmt/shared';
import { ImageOff } from 'lucide-react';
import { useState } from 'react';
import { useT } from '@/lib/i18n';
import { useProject } from '@/providers/project-provider';
import { attachmentUrl } from '@/services/collab';
import { PictureViewer } from './picture-viewer';

const THUMB = 'size-7 shrink-0 rounded-md border bg-muted';

function Thumbnail({ picture }: { picture: AttachmentDTO }) {
  const { projectId } = useProject();
  const [broken, setBroken] = useState(false);
  if (broken)
    return (
      <span className={`${THUMB} flex items-center justify-center text-muted-foreground`}>
        <ImageOff className="size-5" aria-hidden />
      </span>
    );
  return (
    <img
      src={attachmentUrl(projectId, picture.id)}
      alt=""
      loading="lazy"
      className={`${THUMB} object-cover`}
      onError={() => setBroken(true)}
    />
  );
}

/**
 * "Reference pictures (n) [thumbnail] Click to enlarge" for the aside of the precondition strip.
 * The thumbnail is the first picture; the whole block opens the large view. While the pictures
 * load a block of the same size holds the place, so the strip does not jump. Read only: viewing
 * needs no permission beyond the project, and nothing here changes a picture.
 */
export function ReferencePictures({
  pictures,
  loading = false,
}: {
  pictures: readonly AttachmentDTO[];
  loading?: boolean;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const first = pictures[0];

  if (!first) {
    return loading ? (
      <div aria-busy="true" className="flex items-center gap-3" data-testid="reference-loading">
        <span className="h-4 w-36 animate-pulse rounded bg-muted" />
        <span className={`${THUMB} animate-pulse`} />
        <span className="h-4 w-24 animate-pulse rounded bg-muted" />
      </div>
    ) : null;
  }
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex items-center gap-3 rounded-md text-left whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span className="text-sm font-medium">
          {t('Reference pictures ({count})', { count: pictures.length })}
        </span>
        <Thumbnail picture={first} />
        <span className="text-sm text-muted-foreground">{t('Click to enlarge')}</span>
      </button>
      {open && <PictureViewer pictures={pictures} onClose={() => setOpen(false)} />}
    </>
  );
}
