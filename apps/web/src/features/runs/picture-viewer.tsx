'use client';

import type { AttachmentDTO } from '@tmt/shared';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useState } from 'react';
import { IconButton } from '@/components/common/icon-button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useT } from '@/lib/i18n';
import { useProject } from '@/providers/project-provider';
import { attachmentUrl } from '@/services/collab';

/** The index `step` places away, kept inside the list. */
const stepped = (index: number, step: number, last: number) =>
  Math.min(Math.max(index + step, 0), last);

/**
 * A simple large view of pictures: one at a time, previous / next when there are several (buttons
 * or the left and right arrow keys), Esc or the close button to leave. Mount it only while it is
 * open (it starts at `startIndex`); the Test run compare dialog can reuse it later.
 */
export function PictureViewer({
  pictures,
  startIndex = 0,
  onClose,
}: {
  pictures: readonly AttachmentDTO[];
  startIndex?: number;
  onClose: () => void;
}) {
  const t = useT();
  const { projectId } = useProject();
  const [index, setIndex] = useState(() =>
    Math.min(Math.max(startIndex, 0), Math.max(pictures.length - 1, 0)),
  );
  const last = pictures.length - 1;
  // A picture removed while the viewer is open must not leave the index past the end.
  const shown = Math.min(index, last);
  const current = pictures[shown];

  // On the window, not on the dialog: a button that turns disabled at either end loses the focus.
  useEffect(() => {
    if (last < 1) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      const step = e.key === 'ArrowLeft' ? -1 : 1;
      setIndex((i) => stepped(i, step, last));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [last]);

  if (!current) return null;
  const many = last > 0;
  const go = (step: number) => setIndex((i) => stepped(i, step, last));

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-4xl">
        <DialogHeader className="pr-6">
          <DialogTitle className="truncate text-base" title={current.fileName}>
            {current.fileName}
          </DialogTitle>
          <DialogDescription>
            {t('Picture {n} of {total}', { n: shown + 1, total: pictures.length })}
          </DialogDescription>
        </DialogHeader>
        <div className="flex items-center justify-center gap-2">
          {many && (
            <IconButton
              label={t('Previous picture')}
              size="icon"
              disabled={shown === 0}
              onClick={() => go(-1)}
            >
              <ChevronLeft />
            </IconButton>
          )}
          <img
            // Keyed so the old picture is gone while the next one loads.
            key={current.id}
            src={attachmentUrl(projectId, current.id)}
            alt={current.fileName}
            className="max-h-[70vh] min-w-0 flex-1 object-contain"
          />
          {many && (
            <IconButton
              label={t('Next picture')}
              size="icon"
              disabled={shown === last}
              onClick={() => go(1)}
            >
              <ChevronRight />
            </IconButton>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
