'use client';

import { Camera, Paperclip } from 'lucide-react';
import { useRef } from 'react';
import { useT } from '@/lib/i18n';
import { attachmentUrl } from '@/services/collab';
import { useProject } from '@/providers/project-provider';
import { PendingStepThumb, StepThumb } from './step-thumb';
import type { StepEvidence } from './use-step-evidence';

/** Which files the step picker offers (pictures and videos; the server checks the real limits). */
const ACCEPT = 'image/*,video/*';

/** "Attach picture or video" link / button; opens the file picker for one step. */
export function StepAttachButton({
  index,
  evidence,
  variant,
}: {
  index: number;
  evidence: StepEvidence;
  /** `link` sits under the expected text, `button` beside the NG note box. */
  variant: 'link' | 'button';
}) {
  const t = useT();
  const input = useRef<HTMLInputElement>(null);
  const label = t('Attach picture or video');
  // Shown beside the link only when the steps table is wide; otherwise in the tooltip.
  const hint = t('saved with this step');
  return (
    <>
      <input
        ref={input}
        type="file"
        multiple
        hidden
        accept={ACCEPT}
        aria-label={`${label} ${index + 1}`}
        data-step-file={index}
        onChange={(e) => {
          evidence.upload(index, Array.from(e.currentTarget.files ?? []));
          e.currentTarget.value = '';
        }}
      />
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
        <button
          type="button"
          onClick={() => input.current?.click()}
          title={variant === 'link' ? `${label} · ${hint}` : undefined}
          aria-description={variant === 'link' ? hint : undefined}
          className={
            variant === 'link'
              ? 'inline-flex items-center gap-1.5 whitespace-nowrap text-sm font-semibold text-primary hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none'
              : 'inline-flex h-9 shrink-0 items-center gap-1.5 rounded-md border bg-card px-3 text-sm font-semibold hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none'
          }
        >
          <Camera aria-hidden className="size-4" />
          {label}
        </button>
        {variant === 'link' && (
          <span aria-hidden className="hidden text-xs text-muted-foreground @[56rem]:inline">
            · {hint}
          </span>
        )}
      </span>
    </>
  );
}

/** Small count badge on a step row that has evidence. */
export function StepEvidenceBadge({ count }: { count: number }) {
  const t = useT();
  if (count === 0) return null;
  return (
    <span
      title={t('Pictures and videos of this step')}
      className="inline-flex items-center gap-1 rounded-full bg-secondary px-2 py-0.5 text-xs font-semibold text-muted-foreground"
    >
      <Paperclip aria-hidden className="size-3" />
      <span aria-label={`${count} ${t('files')}`}>{count}</span>
    </span>
  );
}

/** The evidence tiles of one step (uploaded and uploading). Nothing when the step has none. */
export function StepTiles({ index, evidence }: { index: number; evidence: StepEvidence }) {
  const t = useT();
  const { projectId } = useProject();
  const items = evidence.forStep(index);
  const pending = evidence.pendingFor(index);
  if (items.length === 0 && pending.length === 0) return null;
  return (
    <ul
      aria-label={t('Step {n} evidence', { n: index + 1 })}
      className="m-0 mt-2 flex list-none flex-wrap items-start gap-2 p-0"
    >
      {items.map((a) => (
        <StepThumb
          key={a.id}
          attachment={a}
          openUrl={attachmentUrl(projectId, a.id)}
          downloadUrl={attachmentUrl(projectId, a.id, true)}
          onDelete={evidence.deleteFor(a)}
        />
      ))}
      {pending.map((p) => (
        <PendingStepThumb key={`pending-${p.id}`} name={p.name} progress={p.progress} />
      ))}
    </ul>
  );
}
