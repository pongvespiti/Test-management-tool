import type {
  CatalogFunctionGroup,
  CatalogFunctionRefDTO,
  CatalogServerFeatureRefDTO,
} from '@tmt/shared';

/**
 * Ids of the two columns that show no value. A function column has the function's id as text, as it
 * is stored in browsers since round 3; a server feature may have the same number, so it gets a prefix.
 */
export const MODEL_COLUMN = 'model';
export const FOUND_COLUMN = 'found';
export const functionColumnId = (functionId: number) => String(functionId);
export const serverColumnId = (featureId: number) => `s${featureId}`;

/** Pinned until the person chooses: what each row is, and why it is there. */
export const DEFAULT_PINS = [MODEL_COLUMN, FOUND_COLUMN] as const;

/** With the tick box before the code. */
const MODEL_WIDTH = 192;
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

/** Column of the grid (`useGridFocus`) with the model; the tick box is column 0. */
export const MODEL_COL = 1;

export type MatrixColumn = {
  id: string;
  /** Column of the grid; null for "Where it was found", which has nothing to press. */
  col: number | null;
  width: number;
  /** Distance from the left edge while the table scrolls; null = scrolls away. */
  left: number | null;
  /** First column of a group: it gets a line before it. */
  first: boolean;
} & MatrixColumnContent;

type MatrixColumnContent =
  | { kind: 'model' }
  | { kind: 'found' }
  | { kind: 'function'; fn: CatalogFunctionRefDTO }
  | { kind: 'server'; feature: CatalogServerFeatureRefDTO };

/** A server feature with the width that its values need (`serverColumnWidth`). */
export interface MatrixServerColumn {
  feature: CatalogServerFeatureRefDTO;
  width: number;
}

/** A heading over columns with values. */
export interface MatrixGroup {
  /** `pinned`: functions and server features that the person pinned. */
  kind: 'pinned' | 'functions' | 'server';
  /** Of the function group; null for the other two. */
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
  /** Where the box is scrolled to, to see the server columns that are not pinned; null = none. */
  serverScroll: number | null;
  /** The column is chosen as pinned, but there is no room for it now. */
  noRoomFor: (id: string) => boolean;
  /** There is room to pin this column as well. */
  canPin: (id: string) => boolean;
}

const step = (width: number) => Math.ceil(width / WIDTH_STEP) * WIDTH_STEP;

/** The narrowest column that takes the name in two lines. */
function nameWidth(name: string): number {
  const words = name.split(' ');
  const line = (part: string[]) => part.join(' ').length;
  const longest = Math.min(
    ...words.map((_, i) => Math.max(line(words.slice(0, i)), line(words.slice(i)))),
  );
  return Math.min(MAX_WIDTH, step(longest * LETTER + NAME_SPACE));
}

/** The narrowest column that takes the name and the count of `total` models. */
export function functionColumnWidth(name: string, total: number): number {
  const narrowest = MIN_WIDTHS[String(total).length - 1] ?? MIN_WIDTH_LONG;
  return Math.max(narrowest, nameWidth(name));
}

/** Around the text of a server value: chip, icon, cell; and the pencil of people who may edit. */
const SERVER_SPACE = 42;
const PENCIL_SPACE = 26;

/**
 * The narrowest column that takes the name and every one of `texts` on one line. Thai vowels and
 * tone marks stand over or under a letter and take no room.
 */
export function serverColumnWidth(
  name: string,
  texts: readonly string[],
  canEdit: boolean,
): number {
  const longest = Math.max(0, ...texts.map((text) => text.replace(/\p{Mn}/gu, '').length));
  const space = SERVER_SPACE + (canEdit ? PENCIL_SPACE : 0);
  return Math.max(nameWidth(name), step(longest * LETTER + space));
}

/**
 * Places the columns: Model, where it was found, the pinned ones under a heading of their own, then
 * the function groups and the server features. Every width is known beforehand, so the pinned columns
 * know where they stand.
 * `groups` = the shown functions; `boxWidth` 0 = not measured yet, no limit for the pins.
 */
export function matrixLayout({
  groups,
  server = [],
  pinned,
  showFound,
  boxWidth,
  total,
}: {
  groups: readonly CatalogFunctionGroup<CatalogFunctionRefDTO>[];
  /** The shown server features. */
  server?: readonly MatrixServerColumn[];
  /** Column ids in the order they were pinned. */
  pinned: readonly string[];
  showFound: boolean;
  boxWidth: number;
  /** All models, not only the ones shown, so that a filter does not change the widths. */
  total: number;
}): MatrixLayout {
  const values = new Map<string, { width: number; content: MatrixColumnContent }>([
    ...groups
      .flatMap((g) => g.functions)
      .map(
        (fn) =>
          [
            functionColumnId(fn.id),
            { width: functionColumnWidth(fn.name, total), content: { kind: 'function', fn } },
          ] as const,
      ),
    ...server.map(
      ({ feature, width }) =>
        [serverColumnId(feature.id), { width, content: { kind: 'server', feature } }] as const,
    ),
  ]);
  const widthOf = (id: string) => {
    if (id === MODEL_COLUMN) return MODEL_WIDTH;
    if (id === FOUND_COLUMN) return showFound ? FOUND_WIDTH : 0;
    return values.get(id)?.width ?? 0;
  };

  // What a person pinned comes before "where it was found", which is pinned by itself.
  const wanted = [
    ...pinned.filter((id) => id === MODEL_COLUMN),
    ...pinned.filter((id) => values.has(id)),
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
  let col = MODEL_COL;
  const add = (id: string, first: boolean, content: MatrixColumnContent) => {
    const width = widthOf(id);
    const stays = fitting.has(id);
    columns.push({
      id,
      col: content.kind === 'found' ? null : col++,
      width,
      left: stays ? offset : null,
      first,
      ...content,
    });
    if (stays) offset += width;
  };
  add(MODEL_COLUMN, false, { kind: 'model' });
  if (showFound) add(FOUND_COLUMN, false, { kind: 'found' });

  const headings: MatrixGroup[] = [];
  const addGroup = (kind: MatrixGroup['kind'], name: string | null, ids: readonly string[]) => {
    if (ids.length === 0) return;
    const from = columns.length;
    ids.forEach((id, i) => add(id, i === 0, values.get(id)!.content));
    const own = columns.slice(from);
    headings.push({
      kind,
      name,
      size: ids.length,
      width: own.reduce((sum, c) => sum + c.width, 0),
      left: own[0]!.left,
    });
  };
  addGroup(
    'pinned',
    null,
    wanted.filter((id) => values.has(id) && fitting.has(id)),
  );
  for (const g of groups)
    addGroup(
      'functions',
      g.groupName,
      g.functions.map((f) => functionColumnId(f.id)).filter((id) => !fitting.has(id)),
    );
  const beforeServer = columns.reduce((sum, c) => sum + c.width, 0);
  const serverIds = server
    .map((s) => serverColumnId(s.feature.id))
    .filter((id) => !fitting.has(id));
  addGroup('server', null, serverIds);

  return {
    columns,
    groups: headings,
    width: columns.reduce((sum, c) => sum + c.width, 0),
    pinnedWidth,
    serverScroll: serverIds.length > 0 ? beforeServer - pinnedWidth : null,
    noRoomFor: (id) => wanted.includes(id) && !fitting.has(id),
    canPin: (id) => pinnedWidth + widthOf(id) <= limit,
  };
}
