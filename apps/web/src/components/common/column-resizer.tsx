'use client';

import { useRef } from 'react';
import { useT } from '@/lib/i18n';

/** Arrow-key step of a column width, in px. */
const STEP = 16;

export interface ColumnResize {
  /** Width now, and how far it may go (px). */
  width: number;
  min: number;
  max: number;
  /** While the pointer drags: show this width, keep nothing yet. */
  onDrag: (width: number) => void;
  /** The drag ended with this width; `null` = it was broken off. */
  onDragEnd: (width: number | null) => void;
  /** A width from the keyboard. */
  onStep: (width: number) => void;
  /** Double click: back to the automatic width. */
  onAuto: () => void;
  /** The focus left the handles of this table. */
  onLeave: () => void;
}

/**
 * The handle at the right edge of a column title: drag it, or use Left / Right, Home (narrowest)
 * and End (widest); a double click puts the column back to automatic. It stands inside its
 * `TableHead`, which must be positioned (`relative` or pinned), and never sorts the column.
 */
export function ColumnResizer({
  name,
  resize: { width, min, max, ...on },
}: {
  /** Column name as shown. */
  name: string;
  resize: ColumnResize;
}) {
  const t = useT();
  const drag = useRef<{ startX: number; startWidth: number; width: number | null } | null>(null);
  const clamp = (w: number) => Math.min(max, Math.max(min, Math.round(w)));

  const finish = (keep: boolean) => {
    const last = drag.current?.width ?? null;
    drag.current = null;
    // A press without a movement is not a width.
    if (last !== null) on.onDragEnd(keep ? last : null);
  };

  return (
    <span
      role="separator"
      aria-orientation="vertical"
      aria-label={t('Width of column {name}', { name })}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={width}
      tabIndex={0}
      data-column-resizer=""
      title={t('Drag to change the width, double-click for automatic')}
      className="group/handle absolute inset-y-0 right-0 flex w-2 cursor-col-resize touch-none justify-end outline-none select-none"
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.preventDefault(); // no text selection while dragging
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = { startX: e.clientX, startWidth: width, width: null };
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d) return;
        const next = clamp(d.startWidth + e.clientX - d.startX);
        if (next === (d.width ?? d.startWidth)) return;
        d.width = next;
        on.onDrag(next);
      }}
      onPointerUp={() => finish(true)}
      onPointerCancel={() => finish(false)}
      onDoubleClick={on.onAuto}
      onKeyDown={(e) => {
        const move: Record<string, number | undefined> = {
          ArrowLeft: width - STEP,
          ArrowRight: width + STEP,
          Home: min,
          End: max,
        };
        const next = move[e.key];
        if (next === undefined) return;
        e.preventDefault();
        if (clamp(next) !== width) on.onStep(clamp(next));
      }}
      onBlur={(e) => {
        const to = e.relatedTarget;
        const table = e.currentTarget.closest('table');
        if (!(to?.hasAttribute('data-column-resizer') && table?.contains(to))) on.onLeave();
      }}
    >
      {/* Seen when the header row is under the pointer; strong on the handle in use. */}
      <span className="my-3 w-px bg-input opacity-0 transition-opacity group-hover/handle:w-0.5 group-hover/handle:bg-primary group-hover/head:opacity-100 group-focus-visible/handle:w-0.5 group-focus-visible/handle:bg-primary group-focus-visible/handle:opacity-100 group-active/handle:w-0.5 group-active/handle:bg-primary group-active/handle:opacity-100" />
    </span>
  );
}
