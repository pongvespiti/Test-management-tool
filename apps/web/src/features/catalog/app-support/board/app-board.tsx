'use client';

import type { FocusEvent } from 'react';
import { ScrollEdges } from '@/components/common/scroll-edges';
import { cn } from '@/lib/utils';
import type { BoardActions } from './app-board-card';
import { AppBoardColumn } from './app-board-column';
import type { BoardColumn } from './app-board-texts';

/** Keeps the focus clear of the heads and of the pinned Not set (its width and the gap). */
const CLEAR_OF_PINS =
  '[&_:is(a,button)]:scroll-mt-20 md:[&_:is(a,button)]:scroll-mr-[236px] [&_:is(a,button)]:scroll-mb-3';

/** Tab can land on a control under the pinned column, which browsers count as visible. */
function revealFocused({ target }: FocusEvent<HTMLElement>) {
  if (target.matches(':focus-visible') && !target.closest('[data-pin]'))
    target.scrollIntoView({ inline: 'nearest', block: 'nearest' });
}

/**
 * The columns, in a box of its own that scrolls both ways, so that the page does not. Not set stays
 * at the right from `md` up; on a phone it would leave no room for the others.
 */
export function AppBoard({
  columns,
  ticks,
  activeId,
  actions,
  supportedShown,
  showsAll,
  onShowAll,
}: {
  columns: readonly BoardColumn[];
  ticks: ReadonlySet<number>;
  activeId: number | null;
  actions: BoardActions | null;
  /** Cards of Supported before "Show all". */
  supportedShown: number;
  showsAll: boolean;
  onShowAll: (all: boolean) => void;
}) {
  return (
    <ScrollEdges className="flex min-h-0 flex-1 flex-col">
      <div
        data-scroll
        onFocus={revealFocused}
        className="min-h-0 flex-1 overflow-auto max-lg:max-h-[70dvh]"
      >
        <div className="flex min-h-full w-max items-stretch gap-3">
          {columns.map((column) => {
            const pinned = column.kind === 'not_set' && columns.length > 1;
            return (
              <div
                key={column.key}
                data-board-column
                data-pin={pinned ? 'right' : undefined}
                className={cn(
                  'flex',
                  pinned ? 'right-0 z-20 -ml-3 bg-card pl-3 md:sticky' : CLEAR_OF_PINS,
                )}
              >
                <AppBoardColumn
                  column={column}
                  ticks={ticks}
                  activeId={activeId}
                  actions={actions}
                  showsAll={showsAll}
                  onShowAll={
                    column.kind === 'supported' && column.models.length > supportedShown
                      ? onShowAll
                      : undefined
                  }
                />
              </div>
            );
          })}
        </div>
      </div>
    </ScrollEdges>
  );
}
