'use client';

import { useRef } from 'react';
import { useT } from '@/lib/i18n';
import type { PaneLimits } from '@/hooks/use-pane-width';

/**
 * The drag handle between a list and the pane on its right: drag left to widen the pane, right to
 * narrow it; with the keyboard, Left / Right (a pane `limits.step` at a time) and Home / End.
 */
export function PaneResizer({
  width,
  limits,
  onChange,
  className,
}: {
  /** Current width of the pane on the right. */
  width: number;
  limits: PaneLimits;
  onChange: (width: number) => void;
  className?: string;
}) {
  const t = useT();
  const drag = useRef<{ startX: number; startWidth: number } | null>(null);
  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label={t('Resize the details pane')}
      aria-valuemin={limits.min}
      aria-valuemax={limits.max}
      aria-valuenow={width}
      tabIndex={0}
      title={t('Drag to resize')}
      className={`group flex w-4 shrink-0 cursor-col-resize items-center justify-center self-stretch outline-none touch-none ${className ?? ''}`}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = { startX: e.clientX, startWidth: width };
      }}
      onPointerMove={(e) => {
        if (drag.current) onChange(drag.current.startWidth + (drag.current.startX - e.clientX));
      }}
      onPointerUp={() => {
        drag.current = null;
      }}
      onPointerCancel={() => {
        drag.current = null;
      }}
      onKeyDown={(e) => {
        const move: Record<string, number | undefined> = {
          ArrowLeft: width + limits.step,
          ArrowRight: width - limits.step,
          Home: limits.max,
          End: limits.min,
        };
        const next = move[e.key];
        if (next === undefined) return;
        e.preventDefault();
        onChange(next);
      }}
    >
      <div className="h-14 w-1 rounded-full bg-border transition-colors group-hover:bg-primary/60 group-focus-visible:bg-primary" />
    </div>
  );
}
