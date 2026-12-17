'use client';

import { useCallback, useState } from 'react';

/** Range, default and arrow-key step (all in percent) the backend allows (`limits.runListPercent`). */
export interface SplitLimits {
  min: number;
  max: number;
  default: number;
  step: number;
}

export interface SplitBounds {
  min: number;
  max: number;
}

/** Width (px) of the divider between the two panes; the percentages are of what is left. */
export const SPLIT_HANDLE_PX = 16;

/**
 * The range the list share may take now: the backend limits, narrowed so that the second pane keeps
 * at least `minSecondPx` of a container `containerPx` wide. An unmeasured container (0) adds no
 * narrowing. The range never collapses below the backend minimum.
 */
export function splitBounds(
  limits: SplitLimits,
  containerPx: number,
  minSecondPx: number,
): SplitBounds {
  const track = containerPx - SPLIT_HANDLE_PX;
  if (track <= 0) return { min: limits.min, max: limits.max };
  const room = ((track - minSecondPx) / track) * 100;
  return { min: limits.min, max: Math.max(limits.min, Math.min(limits.max, room)) };
}

export const clampSplit = (value: number, { min, max }: SplitBounds) =>
  Math.min(max, Math.max(min, value));

/** The share after dragging the divider `deltaPx` to the right from where it started. */
export function percentFromDrag(startPercent: number, deltaPx: number, trackPx: number): number {
  if (trackPx <= 0) return startPercent;
  return startPercent + (deltaPx / trackPx) * 100;
}

/** The share a key leads to, or null for a key that does nothing. */
export function percentFromKey(
  key: string,
  percent: number,
  bounds: SplitBounds,
  step: number,
): number | null {
  const current = Math.round(percent);
  switch (key) {
    case 'ArrowLeft':
    case 'ArrowUp':
      return clampSplit(current - step, bounds);
    case 'ArrowRight':
    case 'ArrowDown':
      return clampSplit(current + step, bounds);
    case 'Home':
      return bounds.min;
    case 'End':
      return bounds.max;
    default:
      return null;
  }
}

/**
 * The share (percent) of the Test run page the case list takes. It stays `null` until the limits
 * have arrived from the backend; then it starts at the person's saved share (`saved`, null = none)
 * or the default, and follows what they choose, always inside the limits and the space the second
 * pane needs (a narrow window only pushes the divider back for now, the chosen value comes back
 * when there is room again). `saved` is only the starting point: once the person has chosen,
 * a refreshed copy of the saved value does not move the divider.
 */
export function useSplitPercent({
  limits,
  saved = null,
  containerPx,
  minSecondPx,
}: {
  limits: SplitLimits | undefined;
  saved?: number | null;
  containerPx: number;
  minSecondPx: number;
}) {
  const [chosen, setChosen] = useState<number | null>(null);
  const bounds = limits ? splitBounds(limits, containerPx, minSecondPx) : null;
  const percent = limits && bounds ? clampSplit(chosen ?? saved ?? limits.default, bounds) : null;
  const setPercent = useCallback((value: number) => setChosen(Math.round(value * 10) / 10), []);
  return {
    percent,
    bounds,
    step: limits?.step ?? 0,
    trackPx: Math.max(0, containerPx - SPLIT_HANDLE_PX),
    setPercent,
  };
}
