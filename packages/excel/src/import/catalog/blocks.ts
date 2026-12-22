/** The rows of each model: usually two, one for the app and one for the remote controller. */
import { CATALOG_CONTROL_PATHS, catalogCodeKey, type CatalogControlPath } from '@tmt/shared';
import type { MergeRange } from '../grid';
import type { CatalogColumns } from './columns';
import { readControlPath } from './control-path';
import type { CatalogSheet } from './sheet';

export interface CatalogBlockRow {
  row: number;
  /** Null = the row says neither, or the model has a row for this path already. */
  path: CatalogControlPath | null;
  /** What the cell of the path says. */
  pathText: string;
}

export interface CatalogBlock {
  /** As the file writes it; '' = rows without a code. */
  code: string;
  rows: CatalogBlockRow[];
}

/** The cell of the code merged over the rows of the model, or null. */
interface OpenBlock extends CatalogBlock {
  span: MergeRange | null;
}

export function readCatalogBlocks(
  sheet: CatalogSheet,
  columns: CatalogColumns,
  firstRow: number,
): CatalogBlock[] {
  const { codeCol, pathCol } = columns;
  const blocks: OpenBlock[] = [];
  for (let row = firstRow; row <= sheet.rowCount; row++) {
    if (sheet.isBlankRow(row)) continue;
    const code = sheet.text(row, codeCol);
    const pathText = pathCol === null ? '' : sheet.text(row, pathCol);
    if (code === '' && pathText === '' && !saysSomething(sheet, columns, row)) continue;

    const path = readControlPath(pathText);
    const range = sheet.grid.merge(row, codeCol);
    const span = range && range.bottom > range.top ? range : null;
    const open = blocks.at(-1);
    const taken = open?.rows.some((r) => r.path === path && path !== null) ?? false;
    if (open && (span ? open.span === span : continues(open, code, taken))) {
      open.rows.push({ row, path: taken ? null : path, pathText });
    } else {
      blocks.push({ code, span, rows: [{ row, path, pathText }] });
    }
  }
  return blocks;
}

/** A row without a merged code belongs to the model above when it is its other row. */
function continues(open: OpenBlock, code: string, taken: boolean): boolean {
  const sameModel = code === '' || catalogCodeKey(code) === catalogCodeKey(open.code);
  return !open.span && sameModel && !taken && open.rows.length < CATALOG_CONTROL_PATHS.length;
}

/** Notes below the table stand in other columns than the IDs and the functions. */
function saysSomething(sheet: CatalogSheet, columns: CatalogColumns, row: number): boolean {
  const ids = [columns.fields.get('swIndoor'), columns.fields.get('eepromIndoor')];
  return (
    ids.some((col) => col !== undefined && sheet.text(row, col) !== '') ||
    columns.functions.some(({ col }) => sheet.text(row, col) !== '')
  );
}
