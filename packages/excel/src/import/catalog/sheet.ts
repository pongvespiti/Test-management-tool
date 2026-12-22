/** One sheet of the model workbook: the text of a cell, whether it can be trusted, and its link. */
import { ImportFormatError } from '../errors';
import { cellsOf, columnLetter, Grid, type RawCell } from '../grid';
import type { CatalogLink } from './links';
import { cleanText, isExcelError } from './text';

export interface ShownText {
  text: string;
  /**
   * False when Excel shows something else than the text: a date (an ID like 1-2 that Excel changed),
   * a number format with more than zeros, or a formula that failed.
   */
  sure: boolean;
}

/** All links together. */
const MAX_LINKED_CELLS = 500_000;

const HYPERLINK_FORMULA = /^\s*HYPERLINK\(\s*"((?:[^"]|"")*)"/i;
/** Zeros with fixed text around them: `0000000`, `"SW-"0000`. */
const ZEROS = /^(?:"([^"]*)")?(0+)(?:"([^"]*)")?$/;
/** Formats that show the digits as they are; a thousands comma belongs to the format. */
const PLAIN_NUMBER = /^(general|@|#|#,##0|(#,##)?0\.0+)$/i;

export class CatalogSheet {
  readonly name: string;
  readonly grid: Grid;
  private readonly links = new Map<number, string>();

  constructor(name: string, grid: Grid, links: readonly CatalogLink[]) {
    this.name = name;
    this.grid = grid;
    let linked = 0;
    for (const link of links) {
      for (const [r, c] of cellsOf(link)) {
        // Each cell has one link, so more than this is no workbook that Excel wrote.
        if ((linked += 1) > MAX_LINKED_CELLS) {
          throw new ImportFormatError('FILE_TOO_LARGE', 'The workbook has too many links');
        }
        this.links.set(Grid.key(r, c), cleanText(link.target));
      }
    }
  }

  get rowCount(): number {
    return this.grid.rowCount;
  }

  /** 1 to the last one. */
  get columns(): number[] {
    return Array.from({ length: this.grid.colCount }, (_, i) => i + 1);
  }

  /** Inside a merged range the text of the range. */
  text(r: number, c: number): string {
    return cleanText(this.grid.text(r, c));
  }

  /** True when nothing is typed in the row itself; a range merged from above does not count. */
  isBlankRow(r: number): boolean {
    return this.columns.every((c) => cleanText(this.grid.ownText(r, c)) === '');
  }

  /** The text of a cell that may hold a number: an ID, a code. */
  shown(r: number, c: number): ShownText {
    const text = this.text(r, c);
    if (text === '') return { text, sure: true };
    if (isExcelError(text)) return { text, sure: false };
    const raw = this.grid.raw(r, c);
    const value = resultOf(raw);
    if (typeof value === 'number') return shownNumber(value, raw!.numFmt ?? '', text);
    return { text, sure: !(value instanceof Date) && typeof value !== 'boolean' };
  }

  /** Where the cell links to, also with a formula; null = no link. */
  link(r: number, c: number): string | null {
    // Of a merged cell the link may be written for the whole range or for its first cell.
    const range = this.grid.merge(r, c);
    const target =
      this.links.get(Grid.key(r, c)) ??
      (range ? this.links.get(Grid.key(range.top, range.left)) : undefined);
    if (target !== undefined) return target;
    const formula = (this.grid.raw(r, c)?.value as { formula?: unknown } | null)?.formula;
    if (typeof formula !== 'string') return null;
    const written = HYPERLINK_FORMULA.exec(formula)?.[1];
    return written === undefined ? null : cleanText(written.replaceAll('""', '"'));
  }

  letter(c: number): string {
    return columnLetter(c);
  }
}

/** Space for alignment (`_)`, `* `), colours and languages (`[Red]`, `[$-409]`). */
const FORMAT_LAYOUT = /_.|\*.|\[[^\]]*\]/g;

function resultOf(raw: RawCell | null): unknown {
  const value = raw?.value;
  if (typeof value !== 'object' || value === null || value instanceof Date) return value;
  return 'result' in value ? value.result : null;
}

function shownNumber(value: number, numFmt: string, text: string): ShownText {
  const format = numFmt.split(';')[0]!.replace(FORMAT_LAYOUT, '').trim();
  if (format === '' || PLAIN_NUMBER.test(format)) return { text, sure: true };
  const zeros = ZEROS.exec(format);
  if (!zeros || !Number.isInteger(value) || value < 0) return { text, sure: false };
  const [, before = '', digits, after = ''] = zeros;
  return { text: before + String(value).padStart(digits!.length, '0') + after, sure: true };
}
