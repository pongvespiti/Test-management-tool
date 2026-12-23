'use client';

import { useRef } from 'react';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import type { PaneLimits } from '@/hooks/use-pane-width';

/**
 * The drag handle between a list and the pane beside it. With the pane on the right (`side`, the
 * default) drag left to widen it; with the pane on the left drag right. With the keyboard, Left /
 * Right move the handle one `limits.step` and Home / End move it as far left / right as it goes.
 * With `onReset`, a double click asks for the default width.
 */
export function PaneResizer({
  width,
  limits,
  onChange,
  onReset,
  side = 'right',
  label,
  title,
  className,
  gripClassName,
}: {
  /** Current width of the pane. */
  width: number;
  limits: PaneLimits;
  onChange: (width: number) => void;
  onReset?: () => void;
  /** Where the pane is, seen from the handle. */
  side?: 'left' | 'right';
  /** Accessible name and tooltip, already translated (default: the wording of a details pane). */
  label?: string;
  title?: string;
  className?: string;
  gripClassName?: string;
}) {
  const t = useT();
  // How much the pane grows when the handle moves one pixel to the right.
  const grow = side === 'left' ? 1 : -1;
  const drag = useRef<{ startX: number; startWidth: number } | null>(null);
  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label={label ?? t('Resize the details pane')}
      aria-valuemin={limits.min}
      aria-valuemax={limits.max}
      aria-valuenow={width}
      tabIndex={0}
      title={title ?? t('Drag to resize')}
      className={cn(
        'group flex w-4 shrink-0 cursor-col-resize touch-none items-center justify-center self-stretch outline-none',
        className,
      )}
      onPointerDown={(e) => {
        if (e.button > 0) return; // the context menu of a right click would keep the drag running
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = { startX: e.clientX, startWidth: width };
      }}
      onPointerMove={(e) => {
        if (drag.current)
          onChange(drag.current.startWidth + grow * (e.clientX - drag.current.startX));
      }}
      onPointerUp={() => {
        drag.current = null;
      }}
      onPointerCancel={() => {
        drag.current = null;
      }}
      onDoubleClick={onReset}
      onKeyDown={(e) => {
        const move: Record<string, number | undefined> = {
          ArrowLeft: width - grow * limits.step,
          ArrowRight: width + grow * limits.step,
          Home: side === 'left' ? limits.min : limits.max,
          End: side === 'left' ? limits.max : limits.min,
        };
        const next = move[e.key];
        if (next === undefined) return;
        e.preventDefault();
        onChange(next);
      }}
    >
      <div
        className={cn(
          'h-14 w-1 rounded-full bg-border transition-colors group-hover:bg-primary/60 group-focus-visible:bg-primary',
          gripClassName,
        )}
      />
    </div>
  );
}
