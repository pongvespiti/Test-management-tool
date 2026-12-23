'use client';

import type { FieldDef, TestCaseDTO } from '@tmt/shared';
import { useCallback, useState } from 'react';
import type { ViewColumn } from '@/components/common/view-options-menu';
import { useColumnWidths, type ColumnWidths } from '@/hooks/use-column-widths';
import { useHiddenColumns } from '@/hooks/use-hidden-columns';
import { up, useMediaQuery } from '@/hooks/use-media-query';
import { usePinnedColumns } from '@/hooks/use-pinned-columns';
import { columnWidths, widthNeeded } from './case-column-widths';
import { useFieldsUnder, useTableRoom } from './use-fields-fit';
import { useNaturalWidths } from './use-natural-widths';

/** Hidden and pinned columns and their widths (kept per browser, for every suite). */
const HIDDEN_COLUMNS_KEY = 'tmt:casesHiddenColumns';
const PINNED_COLUMNS_KEY = 'tmt:casesPinnedColumns';
const COLUMN_WIDTHS_KEY = 'tmt:casesColumnWidths';
/** The tick box column is pinned together with the ID it belongs to. */
const DEFAULT_PINS = ['id'] as const;
/** The columns with the custom fields under the title: the type is a chip there. */
const UNDER_COLUMNS = ['id', 'priority', 'title', 'status', 'owner', 'updated'] as const;

/** Column id of a custom field: its key may be the same word as one of ours ("owner"). */
export const fieldColumnId = (key: string) => `field:${key}`;

/** Every column of the case table in order: the custom fields stand before "Updated". */
export function caseColumns(fields: readonly FieldDef[]): ViewColumn[] {
  return [
    { id: 'id', label: 'ID', locked: true },
    { id: 'priority', label: 'Priority' },
    { id: 'title', label: 'Title', locked: true },
    { id: 'type', label: 'Type' },
    { id: 'owner', label: 'Owner' },
    { id: 'status', label: 'Status' },
    ...fields.map((f) => ({ id: fieldColumnId(f.key), label: f.label, literal: true })),
    { id: 'updated', label: 'Updated' },
  ];
}

/** How the case table is drawn now. */
export interface CaseTableLayout {
  /** `ref` of the table: its box decides whether the field columns fit. */
  attach: (table: HTMLTableElement | null) => void;
  /** Width of that box in px (0 = not measured). */
  room: number;
  /** Ids of the shown columns; with `under` also what has no column of its own. */
  shown: readonly string[];
  /** Ids of the drawn columns, in order. */
  columnIds: readonly string[];
  /** Ids of the columns that stay in place while the table scrolls sideways. */
  pinned: readonly string[];
  /** The custom fields are lines under the title, not columns. */
  under: boolean;
  /** Width of every drawn column; `null` below `lg`, where the browser decides. */
  widths: Readonly<Record<string, number>> | null;
  /** The person set the width of this column. */
  isOwn: (id: string) => boolean;
  /** A drag starts: the layout and the room stay as they are until `setWidth` or `settle`. */
  hold: () => void;
  /** Keeps a width (`null` = automatic) and decides the fit of the fields again. */
  setWidth: (id: string, width: number | null) => void;
  /** Keeps a width; the fit is decided at `settle`, so that the handle in use does not go away. */
  stepWidth: (id: string, width: number) => void;
  settle: () => void;
}

/** What the layout was decided with, while a column width changes. */
interface Held {
  widths: ColumnWidths;
  /** A scrollbar of the page that comes or goes with the row heights must not change it. */
  room: number;
  /** Room when the pointer started to drag: the other columns keep their widths too. */
  drawn?: number;
}

/** The columns of the case list: what the View menu changes, their widths and the layout. */
export function useCaseColumns(
  fields: readonly FieldDef[],
  { cases, selectable }: { cases: readonly TestCaseDTO[]; selectable: boolean },
) {
  const columns = caseColumns(fields);
  const { hidden, toggle, showAll } = useHiddenColumns(HIDDEN_COLUMNS_KEY);
  const pins = usePinnedColumns(PINNED_COLUMNS_KEY, DEFAULT_PINS);
  const own = useColumnWidths(COLUMN_WIDTHS_KEY);
  const [held, setHeld] = useState<Held | null>(null);
  const [attachRoom, measured] = useTableRoom();
  const room = held?.drawn ?? measured;
  // A phone keeps its sideways scroll: the text under a narrow title would be unreadable.
  const desktop = useMediaQuery(up('lg'));

  const shown = columns.filter((c) => c.locked || !hidden.has(c.id)).map((c) => c.id);
  const [attachNatural, natural] = useNaturalWidths();
  const attach = useCallback(
    (node: HTMLTableElement | null) => {
      // A table that goes away in the middle of a change does not hold the next one.
      if (!node) setHeld(null);
      attachRoom(node);
      attachNatural(node);
    },
    [attachRoom, attachNatural],
  );
  const hasFields = fields.some((f) => shown.includes(fieldColumnId(f.key)));
  const set = { ids: shown, selectable, hasCodes: cases.some((c) => c.code), natural };
  const needs = desktop && hasFields ? widthNeeded(set, held?.widths ?? own.widths) : null;
  const under = useFieldsUnder(needs, held?.room ?? measured);
  const columnIds = under ? UNDER_COLUMNS.filter((id) => shown.includes(id)) : shown;

  const layout: CaseTableLayout = {
    attach,
    room,
    shown,
    columnIds,
    pinned: pins.pinned,
    under,
    widths: desktop ? columnWidths({ ...set, ids: columnIds }, own.widths, room, under) : null,
    isOwn: (id) => desktop && own.widths[id] !== undefined,
    // A step from the keyboard may already hold what the layout was decided with.
    hold: () => setHeld({ ...(held ?? { widths: own.widths, room }), drawn: room }),
    setWidth: (id, width) => {
      own.setWidth(id, width);
      setHeld(null);
    },
    stepWidth: (id, width) => {
      setHeld(held ?? { widths: own.widths, room });
      own.setWidth(id, width);
    },
    settle: () => setHeld(null),
  };

  return {
    layout,
    /** Props of `ViewOptionsMenu`. */
    menu: {
      columns,
      hidden,
      onToggle: toggle,
      onReset: () => {
        showAll();
        pins.reset();
        own.reset();
      },
      changed: own.changed,
      pins: {
        // Only what has a column of its own now.
        columns: columns.filter((c) => columnIds.includes(c.id)),
        pinned: pins.pinned,
        changed: pins.changed,
        onToggle: pins.toggle,
      },
    },
  };
}
