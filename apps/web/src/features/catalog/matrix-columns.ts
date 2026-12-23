import type { CatalogFunctionGroup, CatalogFunctionRefDTO } from '@tmt/shared';

/** Ids of the two columns that are no function; a function column has the function's id as text. */
export const MODEL_COLUMN = 'model';
export const FOUND_COLUMN = 'found';
export const functionColumnId = (functionId: number) => String(functionId);

/** Pinned until the person chooses: what each row is, and why it is there. */
export const DEFAULT_PINS = [MODEL_COLUMN, FOUND_COLUMN] as const;

const MODEL_WIDTH = 176;
/** With the tick box before the code. */
const SELECT_MODEL_WIDTH = 192;
const FOUND_WIDTH = 290;
/** Narrowest function column: its count line "47 of 50" with an icon, by the digits of the total. */
const MIN_WIDTHS = [76, 76, 84] as const;
const MIN_WIDTH_LONG = 96;
const MAX_WIDTH = 132;
const WIDTH_STEP = 4;
/** Widest a letter of the heading font gets on average, and the space beside a name (px). */
const LETTER = 6.7;
const NAME_SPACE = 14;
/** The pinned columns take at most this part of the table, so that the rest can still be read. */
const PINNED_SHARE = 0.6;

export interface MatrixColumn {
  id: string;
  /** Null for the model and for where the ID filter found it. */
  fn: CatalogFunctionRefDTO | null;
  width: number;
  /** Distance from the left edge while the table scrolls; null = scrolls away. */
  left: number | null;
  /** First column of a group: it gets a line before it. */
  first: boolean;
}

/** A heading over function columns. */
export interface MatrixGroup {
  /** Null = the functions the person pinned. */
  name: string | null;
  size: number;
  width: number;
  left: number | null;
}

export interface MatrixLayout {
  columns: MatrixColumn[];
  groups: MatrixGroup[];
  /** Of all columns. */
  width: number;
  pinnedWidth: number;
  /** The column is chosen as pinned, but there is no room for it now. */
  noRoomFor: (id: string) => boolean;
  /** There is room to pin this column as well. */
  canPin: (id: string) => boolean;
}

/** The narrowest column that takes the name in two lines and the count of `total` models. */
export function functionColumnWidth(name: string, total: number): number {
  const narrowest = MIN_WIDTHS[String(total).length - 1] ?? MIN_WIDTH_LONG;
  const words = name.split(' ');
  const line = (part: string[]) => part.join(' ').length;
  const longest = Math.min(
    ...words.map((_, i) => Math.max(line(words.slice(0, i)), line(words.slice(i)))),
  );
  const wanted = Math.ceil((longest * LETTER + NAME_SPACE) / WIDTH_STEP) * WIDTH_STEP;
  return Math.min(MAX_WIDTH, Math.max(narrowest, wanted));
}

/**
 * Places the columns: Model, where it was found, the pinned functions under a heading of their own,
 * then the groups. Every width is known beforehand, so the pinned columns know where they stand.
 * `groups` = the shown functions; `boxWidth` 0 = not measured yet, no limit for the pins.
 */
export function matrixLayout({
  groups,
  pinned,
  showFound,
  boxWidth,
  total,
  selectable = false,
}: {
  groups: readonly CatalogFunctionGroup<CatalogFunctionRefDTO>[];
  /** Column ids in the order they were pinned. */
  pinned: readonly string[];
  showFound: boolean;
  boxWidth: number;
  /** All models, not only the ones shown, so that a filter does not change the widths. */
  total: number;
  /** The model column has a tick box. */
  selectable?: boolean;
}): MatrixLayout {
  const functions = new Map(
    groups.flatMap((g) => g.functions).map((f) => [functionColumnId(f.id), f]),
  );
  const widthOf = (id: string) => {
    if (id === MODEL_COLUMN) return selectable ? SELECT_MODEL_WIDTH : MODEL_WIDTH;
    if (id === FOUND_COLUMN) return showFound ? FOUND_WIDTH : 0;
    const fn = functions.get(id);
    return fn ? functionColumnWidth(fn.name, total) : 0;
  };

  // The functions a person pinned come before "where it was found", which is pinned by itself.
  const wanted = [
    ...pinned.filter((id) => id === MODEL_COLUMN),
    ...pinned.filter((id) => functions.has(id)),
    ...pinned.filter((id) => id === FOUND_COLUMN && showFound),
  ];
  const limit = boxWidth > 0 ? boxWidth * PINNED_SHARE : Number.POSITIVE_INFINITY;
  const fitting = new Set<string>();
  let pinnedWidth = 0;
  for (const id of wanted) {
    if (pinnedWidth + widthOf(id) > limit) continue;
    fitting.add(id);
    pinnedWidth += widthOf(id);
  }

  const columns: MatrixColumn[] = [];
  let offset = 0;
  const add = (id: string, first: boolean) => {
    const width = widthOf(id);
    const stays = fitting.has(id);
    const fn = functions.get(id) ?? null;
    columns.push({ id, fn, width, left: stays ? offset : null, first });
    if (stays) offset += width;
  };
  add(MODEL_COLUMN, false);
  if (showFound) add(FOUND_COLUMN, false);

  const headings: MatrixGroup[] = [];
  const addGroup = (name: string | null, ids: readonly string[]) => {
    if (ids.length === 0) return;
    const from = columns.length;
    ids.forEach((id, i) => add(id, i === 0));
    const own = columns.slice(from);
    headings.push({
      name,
      size: ids.length,
      width: own.reduce((sum, c) => sum + c.width, 0),
      left: own[0]!.left,
    });
  };
  addGroup(
    null,
    wanted.filter((id) => functions.has(id) && fitting.has(id)),
  );
  for (const g of groups)
    addGroup(
      g.groupName,
      g.functions.map((f) => functionColumnId(f.id)).filter((id) => !fitting.has(id)),
    );

  return {
    columns,
    groups: headings,
    width: columns.reduce((sum, c) => sum + c.width, 0),
    pinnedWidth,
    noRoomFor: (id) => wanted.includes(id) && !fitting.has(id),
    canPin: (id) => pinnedWidth + widthOf(id) <= limit,
  };
}
