import type { CSSProperties } from 'react';
import type { MatrixColumn } from './matrix-columns';

/** The ring of a control that fills its cell. */
export const CELL_RING =
  'rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset';

/** A heading that opens a menu. */
export const HEAD_BUTTON =
  'flex size-full flex-col px-1 hover:bg-secondary aria-expanded:bg-secondary';

/** The line before the columns from the server is stronger than the one between function groups. */
export const SERVER_EDGE = 'border-l-2 border-l-muted-foreground/50';

/** The line before the first column of a group; the pinned ones are one group of both kinds. */
export const edgeOf = ({ kind, left }: Pick<MatrixColumn, 'kind' | 'left'>) =>
  kind === 'server' && left === null ? SERVER_EDGE : 'border-l';

/** Props of a cell that stays at `left` px while the table scrolls sideways (null = it scrolls). */
export function pinProps(left: number | null): {
  className?: string;
  style?: CSSProperties;
  'data-pin'?: 'left';
} {
  return left === null ? {} : { className: 'sticky z-[1]', style: { left }, 'data-pin': 'left' };
}
