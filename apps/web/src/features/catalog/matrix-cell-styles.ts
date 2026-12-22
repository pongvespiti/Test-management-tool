import type { CSSProperties } from 'react';

/** The ring of a control that fills its cell. */
export const CELL_RING =
  'rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset';

/** Props of a cell that stays at `left` px while the table scrolls sideways (null = it scrolls). */
export function pinProps(left: number | null): {
  className?: string;
  style?: CSSProperties;
  'data-pin'?: 'left';
} {
  return left === null ? {} : { className: 'sticky z-[1]', style: { left }, 'data-pin': 'left' };
}
