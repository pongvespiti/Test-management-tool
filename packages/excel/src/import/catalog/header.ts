/** Finds the header rows of the model sheet and what each header says. Columns have no fixed place. */
import { normalizeCatalogName } from '@tmt/shared';
import type { MergeRange } from '../grid';
import { knownHeader, knownHeaderIn, type KnownHeader } from './aliases';
import type { CatalogSheet } from './sheet';
import { cleanText } from './text';

/** The headers are among the first rows; a title and notes may stand above them. */
const HEADER_SEARCH_ROWS = 50;

export interface CatalogHeaderCell {
  col: number;
  /** '' = no group row, or nothing above the column. */
  group: string;
  /** '' = only a group. */
  name: string;
  /** Set when the header has the text of a known column that is not a function. */
  known: KnownHeader | null;
}

export interface CatalogHeader {
  cells: CatalogHeaderCell[];
  /** The columns whose header is the one of the model code. */
  codeColumns: number[];
  /** The first row below the headers. */
  firstRow: number;
}

/** Null when no header is the one of the model code. */
export function findCatalogHeader(sheet: CatalogSheet): (CatalogHeader & { score: Score }) | null {
  let best: (CatalogHeader & { score: Score }) | null = null;
  for (let top = 1; top <= Math.min(HEADER_SEARCH_ROWS, sheet.rowCount); top++) {
    for (const bottom of [top, top + 1]) {
      const header = readHeader(sheet, top, bottom);
      if (!header) continue;
      const found = { ...header, score: scoreOf(header) };
      if (!best || isBetter(found.score, best.score)) best = found;
    }
  }
  return best;
}

/** The headers of the row that looks most like the header row, for the message to the person. */
export function listCatalogHeaders(sheet: CatalogSheet): string[] {
  let best: { known: number; headers: string[] } = { known: 0, headers: [] };
  for (let r = 1; r <= Math.min(HEADER_SEARCH_ROWS, sheet.rowCount); r++) {
    const texts = sheet.columns.map((c) =>
      normalizeCatalogName(cleanText(sheet.grid.ownText(r, c))),
    );
    const headers = [...new Set(texts.filter((t) => t !== ''))];
    const known = headers.filter((h) => knownHeader(h) !== null).length;
    const better =
      known > best.known || (known === best.known && headers.length > best.headers.length);
    if (better) best = { known, headers };
  }
  return best.headers;
}

/** Known columns, then columns with another header, then those with a group above the name. */
type Score = readonly [known: number, distinct: number, grouped: number];

/** Below a group, not one header over both rows. */
const isGrouped = (c: CatalogHeaderCell) => c.group !== '' && c.group !== c.name;

function scoreOf({ cells }: CatalogHeader): Score {
  const known = new Set(cells.flatMap((c) => c.known?.field ?? []));
  const others = cells.filter((c) => c.name !== '' && (c.known === null || isGrouped(c)));
  return [
    known.size,
    new Set(others.map((c) => `${c.group}\t${c.name}`)).size,
    others.filter(isGrouped).length,
  ];
}

export function isBetter(a: Score, b: Score): boolean {
  const i = a.findIndex((n, at) => n !== b[at]);
  return i >= 0 && a[i]! > b[i]!;
}

const isTall = (m: MergeRange | null) => m !== null && m.bottom > m.top;
const isWide = (m: MergeRange | null) => m !== null && m.right > m.left;

/** Reads `top` as the row of the groups and `bottom` as the row of the names; the same = no groups. */
function readHeader(sheet: CatalogSheet, top: number, bottom: number): CatalogHeader | null {
  const { grid } = sheet;
  const textOf = (r: number, c: number) => normalizeCatalogName(sheet.text(r, c));
  const cells = sheet.columns.map((col): CatalogHeaderCell => {
    const name = textOf(bottom, col);
    if (top === bottom) return { col, group: '', name, known: knownHeader(name) };
    const group = textOf(top, col);
    const above = grid.merge(top, col);
    const oneHeader = isTall(above) && above === grid.merge(bottom, col);
    // One header over both rows, or a group of one column without a name: the text is both.
    if (oneHeader || (name === '' && !isWide(above))) {
      return { col, group, name: group, known: knownHeader(group) };
    }
    return { col, group, name, known: knownHeaderIn(group, name) };
  });
  const codeColumns = cells.filter((c) => c.known?.field === 'code').map((c) => c.col);
  if (codeColumns.length === 0) return null;
  const last = Math.max(bottom, ...codeColumns.map((c) => grid.merge(bottom, c)?.bottom ?? bottom));
  return {
    cells: cells.map((c) => (isTitle(grid.merge(top, c.col), cells) ? { ...c, group: '' } : c)),
    codeColumns,
    firstRow: last + 1,
  };
}

/** A text merged over the code and other columns is a title or the name of the identity part. */
function isTitle(above: MergeRange | null, cells: readonly CatalogHeaderCell[]): boolean {
  if (!isWide(above)) return false;
  const under = cells.filter((c) => c.col >= above!.left && c.col <= above!.right);
  return (
    under.some((c) => c.known?.field === 'code') && under.some((c) => c.known?.field !== 'code')
  );
}
