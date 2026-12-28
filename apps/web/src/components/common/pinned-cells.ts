'use client';

import { useEffect, useLayoutEffect, useMemo, useState, type CSSProperties } from 'react';
import { cn } from '@/lib/utils';

export type PinSide = 'left' | 'right';

/** Where one pinned column stays. */
export interface PinPlace {
  side: PinSide;
  /** Distance from that side of the scrolling box, in px. */
  offset: number;
}

type PinPlaces = Readonly<Record<string, PinPlace>>;

const NOTHING_PINNED: PinPlaces = {};
/** Room the pinned columns must leave for the ones that scroll, or those could never be read. */
const MIN_SCROLLING_ROOM = 160;

/**
 * Places the pinned columns of one table, in the order they are shown: the `end` ones from the right
 * edge inwards, the others from the left edge, each after the pinned ones before it. A pinned column
 * that would leave less than `MIN_SCROLLING_ROOM` for the rest scrolls with the table instead.
 */
export function placePins(
  columns: readonly { id: string; width: number }[],
  pinned: readonly string[],
  end: readonly string[],
  boxWidth: number,
): PinPlaces {
  const places: Record<string, PinPlace> = {};
  let room = boxWidth - MIN_SCROLLING_ROOM;
  const place = (side: PinSide, list: readonly { id: string; width: number }[]) => {
    let offset = 0;
    for (const { id, width } of list) {
      if (!pinned.includes(id) || width > room) continue;
      // Rounded down: a part of a pixel must overlap, not leave a gap the rows show through.
      places[id] = { side, offset: Math.floor(offset) };
      offset += width;
      room -= width;
    }
  };
  place('right', columns.filter((c) => end.includes(c.id)).toReversed());
  place(
    'left',
    columns.filter((c) => !end.includes(c.id)),
  );
  return places;
}

/**
 * Makes a control of a scrolling cell stop beside the pinned columns, not under them. (Not
 * `scroll-padding` on the box: that would also move the table for a control in a pinned cell.)
 */
const CLEAR_OF_PINS =
  '[&_:is(a,button)]:scroll-ml-(--pins-left) [&_:is(a,button)]:scroll-mr-(--pins-right)';

/** Tab can land on a control that lies under a pinned column, which browsers count as visible. */
function revealFocused({ target }: FocusEvent) {
  if (!(target instanceof HTMLElement) || !target.matches(':focus-visible')) return;
  const cell = target.closest('td,th');
  if (cell && !cell.hasAttribute('data-pin'))
    target.scrollIntoView({ inline: 'nearest', block: 'nearest' });
}

export interface PinnedCells {
  isPinned: (id: string) => boolean;
  /**
   * Props of a header or body cell of column `id` (spread them; `className` is the cell's own).
   * `lastId` is the last column of a cell that spans several pinned ones.
   */
  cell: (
    id: string,
    className?: string,
    lastId?: string,
  ) => { className?: string; style?: CSSProperties; 'data-pin'?: PinSide };
}

/** The header, body and group rows need an opaque background: a pinned cell takes over its row's. */
const PINNED = 'sticky z-[1] bg-inherit';
const EDGE = {
  left: 'shadow-[1px_0_0_var(--border)]',
  right: 'shadow-[-1px_0_0_var(--border)]',
} as const;

/**
 * Columns that stay in place while a `Table` scrolls sideways. `columns` are the ids of the shown
 * columns in order, one per header cell; the offsets come from the measured header cells. While the
 * whole table fits nothing is pinned, so it looks like any other table.
 * Returns the `ref` of the `Table` and the props of its cells.
 */
export function usePinnedCells(
  columns: readonly string[],
  pinned: readonly string[],
  end: readonly string[] = [],
): [attach: (table: HTMLTableElement | null) => void, pins: PinnedCells] {
  const [table, setTable] = useState<HTMLTableElement | null>(null);
  const [places, setPlaces] = useState<PinPlaces>(NOTHING_PINNED);
  // Joined, so a caller may build the lists on every render.
  const setup = JSON.stringify([columns, pinned, end]);

  useLayoutEffect(() => {
    const box = table?.parentElement;
    if (!table || !box) return;
    const [ids, pins, ends] = JSON.parse(setup) as [string[], string[], string[]];
    const heads = [...(table.tHead?.rows[0]?.cells ?? [])];
    const measure = () => {
      const scrolls = box.scrollWidth > box.clientWidth + 1;
      const widths = heads.map((th) => th.getBoundingClientRect().width);
      const measured = ids.map((id, i) => ({ id, width: widths[i] ?? 0 }));
      const next = scrolls ? placePins(measured, pins, ends, box.clientWidth) : NOTHING_PINNED;
      setPlaces((cur) => (JSON.stringify(cur) === JSON.stringify(next) ? cur : next));
      const held = (side: PinSide) =>
        measured.reduce((sum, c) => sum + (next[c.id]?.side === side ? c.width : 0), 0);
      box.style.setProperty('--pins-left', `${held('left')}px`);
      box.style.setProperty('--pins-right', `${held('right')}px`);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    [box, table, ...heads].forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [table, setup]);

  const anyPinned = Object.keys(places).length > 0;
  useEffect(() => {
    const box = anyPinned ? table?.parentElement : null;
    box?.addEventListener('focusin', revealFocused);
    return () => box?.removeEventListener('focusin', revealFocused);
  }, [table, anyPinned]);

  // The same object until a place changes, so rows that are kept (`memo`) stay as they are.
  const pins = useMemo(
    () => cellsAt(places, (JSON.parse(setup) as [string[]])[0]),
    [places, setup],
  );
  return [setTable, pins];
}

/** The cells for these places; `columns` are the ids of the shown columns in order. */
function cellsAt(places: PinPlaces, columns: readonly string[]): PinnedCells {
  const anyPinned = Object.keys(places).length > 0;
  return {
    isPinned: (id) => places[id] !== undefined,
    cell: (id, className, lastId = id) => {
      const place = places[id];
      if (!place) return { className: anyPinned ? cn(className, CLEAR_OF_PINS) : className };
      // The line marks where the scrolling columns go under; not between two pinned ones.
      const beside = columns[columns.indexOf(lastId) + (place.side === 'left' ? 1 : -1)];
      const inner = beside !== undefined && places[beside]?.side === place.side;
      return {
        className: cn(className, PINNED, !inner && EDGE[place.side]),
        style: { [place.side]: place.offset },
        'data-pin': place.side,
      };
    },
  };
}
