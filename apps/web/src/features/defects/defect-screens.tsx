'use client';

import type { AttachmentDTO, AttachmentRole, DefectDTO, DefectLinkDTO } from '@tmt/shared';
import {
  Camera,
  Check,
  Columns2,
  Image as ImageIcon,
  ImageOff,
  Maximize2,
  Paperclip,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { useProject } from '@/providers/project-provider';
import { attachmentUrl } from '@/services/collab';
import { attachedBy } from '../collab/attached-by';
import { PictureViewer } from '../runs/picture-viewer';
import { attachmentRoleLabel } from '@/lib/labels';
import { hasScreens, screenOf, sourceLink } from './defect-screens-model';

const TONES: Record<AttachmentRole, { head: string; disc: string; Icon: typeof Check }> = {
  expected_screen: { head: 'bg-success/10', disc: 'bg-success/15 text-success', Icon: Check },
  actual_screen: { head: 'bg-destructive/10', disc: 'bg-destructive/15 text-destructive', Icon: X },
};

/** A picture of a defect; a placeholder icon takes its place if the file cannot be loaded. */
function Picture({ picture, className }: { picture: AttachmentDTO; className?: string }) {
  const { projectId } = useProject();
  const [broken, setBroken] = useState(false);
  if (broken)
    return (
      <span className={cn('flex items-center justify-center text-muted-foreground', className)}>
        <ImageOff aria-hidden className="size-8" />
      </span>
    );
  return (
    <img
      src={attachmentUrl(projectId, picture.id)}
      alt={picture.fileName}
      loading="lazy"
      className={className}
      onError={() => setBroken(true)}
    />
  );
}

/** One screen: coloured header with its name and Enlarge, the picture, a caption of where it is from. */
function ScreenPanel({
  role,
  picture,
  caption,
  onEnlarge,
}: {
  role: AttachmentRole;
  picture: AttachmentDTO | null;
  caption: React.ReactNode;
  onEnlarge: (picture: AttachmentDTO) => void;
}) {
  const t = useT();
  const tone = TONES[role];
  const label = attachmentRoleLabel(role);
  return (
    <div className="flex min-w-0 flex-col overflow-hidden rounded-lg border">
      <div className={cn('flex items-center justify-between gap-2 px-3 py-2', tone.head)}>
        <span className="flex items-center gap-2 text-sm font-semibold">
          <span
            className={cn('inline-flex size-6 items-center justify-center rounded-full', tone.disc)}
          >
            <tone.Icon aria-hidden className="size-3.5" strokeWidth={3} />
          </span>
          {label}
        </span>
        {picture && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-label={t('Enlarge {name}', { name: label })}
            onClick={() => onEnlarge(picture)}
          >
            <Maximize2 aria-hidden />
            {t('Enlarge')}
          </Button>
        )}
      </div>
      <div className="flex min-h-48 flex-1 items-start justify-center bg-muted p-3">
        {picture ? (
          <Picture picture={picture} className="max-h-96 max-w-full object-contain" />
        ) : (
          <span className="self-center text-sm text-muted-foreground">
            {role === 'expected_screen' ? t('No expected screen') : t('No actual screen')}
          </span>
        )}
      </div>
      <div className="flex items-start gap-2 border-t px-3 py-2 text-sm text-muted-foreground">
        {role === 'expected_screen' ? (
          <ImageIcon aria-hidden className="mt-0.5 size-4 shrink-0" />
        ) : (
          <Camera aria-hidden className="mt-0.5 size-4 shrink-0" />
        )}
        <span className="min-w-0 break-words">{picture ? caption : '—'}</span>
      </div>
    </div>
  );
}

function SideBySideDialog({
  pictures,
  onClose,
}: {
  pictures: { role: AttachmentRole; picture: AttachmentDTO }[];
  onClose: () => void;
}) {
  const t = useT();
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-6xl">
        <DialogHeader className="pr-6">
          <DialogTitle className="text-base">{t('Expected screen vs Actual screen')}</DialogTitle>
          <DialogDescription>{t('The two pictures at the same size.')}</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2">
          {pictures.map(({ role, picture }) => (
            <figure key={role} className="m-0 flex min-w-0 flex-col gap-1.5">
              <figcaption className="text-sm font-semibold">{attachmentRoleLabel(role)}</figcaption>
              <Picture
                picture={picture}
                className="max-h-[70vh] w-full rounded-md border object-contain"
              />
            </figure>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** The two pictures of a defect and the dialogs that enlarge them; shared by the card and the pane. */
function useScreens(defect: DefectDTO) {
  const expected = screenOf(defect.attachments, 'expected_screen');
  const actual = screenOf(defect.attachments, 'actual_screen');
  const [enlarged, setEnlarged] = useState<AttachmentDTO | null>(null);
  const [both, setBoth] = useState(false);
  const dialogs = (
    <>
      {enlarged && <PictureViewer pictures={[enlarged]} onClose={() => setEnlarged(null)} />}
      {both && expected && actual && (
        <SideBySideDialog
          pictures={[
            { role: 'expected_screen', picture: expected },
            { role: 'actual_screen', picture: actual },
          ]}
          onClose={() => setBoth(false)}
        />
      )}
    </>
  );
  return { expected, actual, setEnlarged, setBoth, dialogs };
}

type Translate = ReturnType<typeof useT>;

/** Names no step: a reference picture belongs to the whole test case. */
function expectedCaption(t: Translate, link: DefectLinkDTO | null, picture: AttachmentDTO | null) {
  if (!link?.caseDisplayId) return t('Reference picture');
  const who = picture && attachedBy(picture)?.displayName;
  return who
    ? t('Reference picture from {case} · {who}', { case: link.caseDisplayId, who })
    : t('Reference picture from {case}', { case: link.caseDisplayId });
}

function actualCaption(t: Translate, link: DefectLinkDTO | null, picture: AttachmentDTO | null) {
  if (!link?.runCode) return t('Evidence from the run');
  const who = picture && attachedBy(picture)?.displayName;
  return who
    ? t('Evidence from {run} · {who}', { run: link.runCode, who })
    : t('Evidence from {run}', { run: link.runCode });
}

/**
 * "Expected screen vs Actual screen" of the defect page: the reference picture and the picture
 * taken at the failing step, side by side (they are the files with that role in Evidence). Not
 * shown when the defect has neither picture.
 */
export function ExpectedActualScreens({ defect }: { defect: DefectDTO }) {
  const t = useT();
  const { expected, actual, setEnlarged, setBoth, dialogs } = useScreens(defect);
  const link = sourceLink(defect);
  if (!hasScreens(defect.attachments)) return null;
  return (
    <Card className="gap-3 px-5" role="region" aria-label={t('Expected screen vs Actual screen')}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold">{t('Expected screen vs Actual screen')}</h2>
        {expected && actual && (
          <Button type="button" variant="outline" size="sm" onClick={() => setBoth(true)}>
            <Columns2 aria-hidden />
            {t('Open side by side')}
          </Button>
        )}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <ScreenPanel
          role="expected_screen"
          picture={expected}
          onEnlarge={setEnlarged}
          caption={expectedCaption(t, link, expected)}
        />
        <ScreenPanel
          role="actual_screen"
          picture={actual}
          onEnlarge={setEnlarged}
          caption={actualCaption(t, link, actual)}
        />
      </div>
      <p className="m-0 flex items-center gap-2 text-sm text-muted-foreground">
        <Paperclip aria-hidden className="size-4 shrink-0" />
        {t('Both pictures are files in Evidence below.')}
      </p>
      {dialogs}
    </Card>
  );
}

/** One small picture of the side pane: click to enlarge. */
function Thumb({
  role,
  picture,
  onEnlarge,
}: {
  role: AttachmentRole;
  picture: AttachmentDTO | null;
  onEnlarge: (picture: AttachmentDTO) => void;
}) {
  const t = useT();
  const tone = TONES[role];
  const label = attachmentRoleLabel(role);
  return (
    <div className="flex min-w-0 flex-col overflow-hidden rounded-md border">
      <div className={cn('flex items-center gap-1.5 px-2 py-1 text-xs font-semibold', tone.head)}>
        <tone.Icon aria-hidden className="size-3" strokeWidth={3} />
        <span className="truncate">{label}</span>
      </div>
      {picture ? (
        <button
          type="button"
          aria-label={t('Enlarge {name}', { name: label })}
          onClick={() => onEnlarge(picture)}
          className="flex h-28 items-center justify-center bg-muted p-1 outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Picture picture={picture} className="max-h-full max-w-full object-contain" />
        </button>
      ) : (
        <span className="flex h-28 items-center justify-center bg-muted px-2 text-center text-xs text-muted-foreground">
          {role === 'expected_screen' ? t('No expected screen') : t('No actual screen')}
        </span>
      )}
    </div>
  );
}

/** The two pictures as small side-by-side thumbnails (side pane of the defects list). */
export function ExpectedActualThumbs({ defect }: { defect: DefectDTO }) {
  const { expected, actual, setEnlarged, dialogs } = useScreens(defect);
  if (!hasScreens(defect.attachments)) return null;
  return (
    <div className="grid grid-cols-2 gap-2">
      <Thumb role="expected_screen" picture={expected} onEnlarge={setEnlarged} />
      <Thumb role="actual_screen" picture={actual} onEnlarge={setEnlarged} />
      {dialogs}
    </div>
  );
}
