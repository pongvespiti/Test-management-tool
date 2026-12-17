'use client';

import { useRef } from 'react';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { clampSplit, percentFromDrag, percentFromKey, type SplitBounds } from './use-split-percent';

export type SplitCommitSource = 'pointer' | 'keyboard';

/**
 * The divider between the case list (left) and the case panel (right) of the Test run page.
 * Drag it sideways, or use the arrow keys (one `step` at a time), Home (narrowest list) and End
 * (widest list). `percent` is the list's share; it stays disabled until the limits have arrived.
 * `onChange` follows every move; `onCommit` says the person has settled on a share (once when the
 * pointer is released, after each key press) so the caller can save it.
 */
export function SplitResizer({
  percent,
  bounds,
  step,
  trackPx,
  onChange,
  onCommit,
  className,
}: {
  /** The list's share of the width, or null while the limits are still loading. */
  percent: number | null;
  bounds: SplitBounds | null;
  step: number;
  /** Width (px) the two panes share; the drag distance is turned into percent with it. */
  trackPx: number;
  onChange: (percent: number) => void;
  onCommit?: (percent: number, source: SplitCommitSource) => void;
  className?: string;
}) {
  const t = useT();
  const drag = useRef<{ startX: number; startPercent: number; last: number | null } | null>(null);
  const finishDrag = () => {
    const last = drag.current?.last ?? null;
    drag.current = null;
    if (last !== null) onCommit?.(last, 'pointer');
  };
  const enabled = percent !== null && bounds !== null;
  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label={t('Resize the case list')}
      aria-disabled={!enabled}
      aria-valuemin={bounds ? Math.round(bounds.min) : undefined}
      aria-valuemax={bounds ? Math.round(bounds.max) : undefined}
      aria-valuenow={percent === null ? undefined : Math.round(percent)}
      tabIndex={enabled ? 0 : -1}
      title={enabled ? t('Drag to resize') : undefined}
      className={cn(
        'group flex cursor-col-resize touch-none items-center justify-center outline-none select-none',
        !enabled && 'pointer-events-none opacity-40',
        className,
      )}
      onPointerDown={(e) => {
        if (!enabled) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = { startX: e.clientX, startPercent: percent, last: null };
      }}
      onPointerMove={(e) => {
        const start = drag.current;
        if (!start || !bounds) return;
        const next = clampSplit(
          percentFromDrag(start.startPercent, e.clientX - start.startX, trackPx),
          bounds,
        );
        start.last = next;
        onChange(next);
      }}
      onPointerUp={finishDrag}
      onPointerCancel={finishDrag}
      onKeyDown={(e) => {
        if (!enabled) return;
        const next = percentFromKey(e.key, percent, bounds, step);
        if (next === null) return;
        e.preventDefault();
        onChange(next);
        if (next !== Math.round(percent)) onCommit?.(next, 'keyboard');
      }}
    >
      <div className="h-14 w-1 rounded-full bg-border transition-colors group-hover:bg-primary/60 group-focus-visible:bg-primary" />
    </div>
  );
}
