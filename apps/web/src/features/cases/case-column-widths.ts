import type { ColumnWidths } from '@/hooks/use-column-widths';

/** Tick box column: no heading, so no width of its own. */
export const SELECT_WIDTH = 36;

/** Automatic width (px, for the title and the fields the least one) and the limits of a drag. */
interface WidthRule {
  auto: number;
  min: number;
  max: number;
}

const RULES: Readonly<Record<string, WidthRule>> = {
  id: { auto: 76, min: 64, max: 320 },
  priority: { auto: 36, min: 32, max: 160 },
  // More than the title takes by itself on the widest page (1680 px).
  title: { auto: 116, min: 116, max: 2000 },
  type: { auto: 76, min: 56, max: 240 },
  owner: { auto: 120, min: 40, max: 320 },
  status: { auto: 76, min: 56, max: 240 },
  updated: { auto: 90, min: 56, max: 240 },
};
const FIELD: WidthRule = { auto: 88, min: 72, max: 600 };
/** Widest a field column gets by itself; the rest of the room goes to the title. */
const FIELD_AUTO_MAX = 220;
/** Avatar only: the name does not get room of its own beside the fields under the title. */
const OWNER_UNDER = 80;
/** Least title width beside field columns: with less, the fields go under the title. */
const TITLE_BESIDE_FIELDS = 180;
/** An ID with a code of the team under it: the code breaks into lines of 10 characters. */
const ID_WITH_CODE = 92;
/** Side padding of a cell. */
const PADDING = 16;

const rule = (id: string) => RULES[id] ?? FIELD;
const isField = (id: string) => !(id in RULES);
const sum = (widths: readonly number[]) => widths.reduce((a, b) => a + b, 0);

export const widthLimits = (id: string) => ({ min: rule(id).min, max: rule(id).max });

const clampWidth = (id: string, width: number) =>
  Math.min(rule(id).max, Math.max(rule(id).min, Math.round(width)));

export interface ColumnSet {
  /** Ids of the drawn columns, in order (without the tick box). */
  ids: readonly string[];
  /** The tick box column is there. */
  selectable: boolean;
  /** A case on the page has a code under its ID. */
  hasCodes: boolean;
  /** Widest content of the columns that never break into lines (`useNaturalWidths`). */
  natural: ColumnWidths;
}

/** The columns that never break into lines, in either layout. */
const ONE_LINE: readonly string[] = ['id', 'type', 'status'];

const autoFloor = (id: string, { hasCodes, natural }: ColumnSet) =>
  Math.max(
    id === 'id' && hasCodes ? ID_WITH_CODE : rule(id).auto,
    ONE_LINE.includes(id) ? Math.ceil(natural[id] ?? 0) + PADDING : 0,
  );

/** Room the table needs to show the fields as columns: a real floor, or the person's own width. */
export function widthNeeded(set: ColumnSet, own: ColumnWidths): number {
  return (
    (set.selectable ? SELECT_WIDTH : 0) +
    sum(
      set.ids.map((id) => {
        const mine = own[id];
        if (mine !== undefined) return clampWidth(id, mine);
        return id === 'title' ? TITLE_BESIDE_FIELDS : autoFloor(id, set);
      }),
    )
  );
}

/**
 * Width of every drawn column in a box of `room` px. The automatic ones never depend on the
 * person's `own` widths, so changing one column moves no other. The title takes what the other
 * automatic columns leave; the fields share it up to `FIELD_AUTO_MAX`.
 */
export function columnWidths(
  set: ColumnSet,
  own: ColumnWidths,
  room: number,
  fieldsUnder: boolean,
): Record<string, number> {
  const auto = Object.fromEntries(set.ids.map((id) => [id, autoFloor(id, set)]));
  if (fieldsUnder) {
    if (auto.owner) auto.owner = OWNER_UNDER;
    // The time stands on one line there.
    if (auto.updated)
      auto.updated = Math.max(auto.updated, Math.ceil(set.natural.updated ?? 0) + PADDING);
  }
  const spare = () =>
    Math.max(0, room - (set.selectable ? SELECT_WIDTH : 0) - sum(Object.values(auto)));
  const fields = set.ids.filter(isField);
  const beyond = Math.max(0, spare() - (TITLE_BESIDE_FIELDS - rule('title').auto));
  const share = Math.min(FIELD_AUTO_MAX - FIELD.auto, Math.floor(beyond / (fields.length + 2)));
  for (const id of fields) auto[id] = FIELD.auto + share;
  auto.title = rule('title').auto + spare();
  return Object.fromEntries(
    set.ids.map((id) => [id, own[id] === undefined ? auto[id]! : clampWidth(id, own[id])]),
  );
}
