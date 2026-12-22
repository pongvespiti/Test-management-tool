/** What each column of the model sheet is: a known one, the control path, or a function. */
import {
  catalogFunctionKey,
  MAX_CATALOG_HEADER_KEY,
  type CatalogWorkbookColumn,
  type CatalogWorkbookWarning,
} from '@tmt/shared';
import { canon } from '../synonyms';
import { isControlPathHeader, type CatalogIdentityField } from './aliases';
import { isOnlyControlPath } from './control-path';
import type { CatalogHeader, CatalogHeaderCell } from './header';
import { isCatalogMark } from './marks';
import type { CatalogSheet } from './sheet';
import { quoted } from './text';

export interface CatalogFunctionColumn extends Omit<CatalogWorkbookColumn, 'markCount'> {
  col: number;
}

export interface CatalogColumns {
  codeCol: number;
  /** Null = no column says app or remote. */
  pathCol: number | null;
  fields: ReadonlyMap<CatalogIdentityField, number>;
  functions: CatalogFunctionColumn[];
  warnings: CatalogWorkbookWarning[];
}

/** '' also for one header over both rows. */
const groupAbove = ({ group, name }: CatalogHeaderCell): string => (group === name ? '' : group);

/** No group above it, then the more usual header, then the first one. */
const comparePreference = (a: CatalogHeaderCell, b: CatalogHeaderCell): number =>
  Number(groupAbove(a) !== '') - Number(groupAbove(b) !== '') ||
  a.known!.rank - b.known!.rank ||
  a.col - b.col;

/** What the cells below a header hold. */
interface Content {
  filled: number;
  marks: number;
  /** Cells that say app or remote and nothing else. */
  paths: number;
}

export function readCatalogColumns(sheet: CatalogSheet, header: CatalogHeader): CatalogColumns {
  const rows: number[] = [];
  for (let r = header.firstRow; r <= sheet.rowCount; r++) if (!sheet.isBlankRow(r)) rows.push(r);
  const contents = new Map(header.cells.map((c) => [c.col, contentOf(sheet, rows, c.col)]));
  const pathCol = findPathColumn(header.cells, contents, rows.length);

  const warnings: CatalogWorkbookWarning[] = [];
  const cells = header.cells.filter((c) => c.col !== pathCol);
  const known = knownColumns(cells, contents);
  const functions = new Map<string, CatalogFunctionColumn>();
  const duplicates = new Map<string, { first: CatalogHeaderCell; columns: string[] }>();
  /** The same header again; the empty rest of a merged header is no news. */
  const addDuplicate = (key: string, first: CatalogHeaderCell, cell: CatalogHeaderCell) => {
    const range = sheet.grid.merge(header.firstRow - 1, cell.col);
    const sameCell = range !== null && first.col >= range.left && first.col <= range.right;
    if (sameCell && contents.get(cell.col)!.filled === 0) return;
    const found = duplicates.get(key) ?? { first, columns: [sheet.letter(first.col)] };
    found.columns.push(sheet.letter(cell.col));
    duplicates.set(key, found);
  };

  for (const cell of cells) {
    const { col, group, name } = cell;
    const field = known.fieldOf.get(col);
    if (field) {
      const first = known.first.get(field)!;
      if (first !== cell && field !== 'rowNumber') addDuplicate(field, first, cell);
      continue;
    }
    if (name === '') {
      if (contents.get(col)!.filled === 0) continue;
      if (group === '') {
        warnings.push({ kind: 'header_unreadable', column: sheet.letter(col), text: '' });
        continue;
      }
    }
    const headerKey = catalogFunctionKey(group, name);
    if (headerKey.length > MAX_CATALOG_HEADER_KEY) {
      const text = quoted(`${group} ${name}`.trim());
      warnings.push({ kind: 'header_unreadable', column: sheet.letter(col), text });
      continue;
    }
    const same = functions.get(headerKey);
    if (same) addDuplicate(headerKey, header.cells[same.col - 1]!, cell);
    else functions.set(headerKey, { col, headerKey, groupName: group, name });
  }
  for (const { first, columns } of duplicates.values()) {
    const groupName = groupAbove(first);
    warnings.push({ kind: 'duplicate_header', groupName, name: first.name, columns });
  }
  return {
    codeCol: known.first.get('code')!.col,
    pathCol,
    fields: new Map([...known.first].map(([field, cell]) => [field, cell.col])),
    functions: [...functions.values()],
    warnings,
  };
}

function contentOf(sheet: CatalogSheet, rows: readonly number[], col: number): Content {
  const texts = rows.map((r) => sheet.text(r, col)).filter((t) => t !== '');
  return {
    filled: texts.length,
    marks: texts.filter(isCatalogMark).length,
    paths: texts.filter(isOnlyControlPath).length,
  };
}

/**
 * The column whose cells say app or remote. Its header may be missing or be any text, so the cells
 * decide; a header that says so is taken when no column has such cells.
 */
function findPathColumn(
  cells: readonly CatalogHeaderCell[],
  contents: ReadonlyMap<number, Content>,
  rowCount: number,
): number | null {
  // A header "Model" may be merged over the code and the path; the only one is the code.
  const codes = cells.filter((c) => c.known?.field === 'code').length;
  const rated = cells
    .filter((c) => c.known?.field !== 'code' || codes > 1)
    .map((c) => ({
      col: c.col,
      titled: isControlPathHeader(c.name),
      ...contents.get(c.col)!,
    }));
  const spoken = rated
    .filter((c) => c.paths * 2 >= (c.titled ? 1 : rowCount) && c.paths > 0)
    .toSorted((a, b) => b.paths - a.paths || Number(b.titled) - Number(a.titled));
  const titled = rated.filter((c) => c.titled && c.marks * 2 < Math.max(1, c.filled));
  return (spoken[0] ?? titled[0])?.col ?? null;
}

/**
 * The column of each field. A word like "Remarks" may also be the name of a function: a column of
 * marks is a function. So is one with another header, or below another group, than the column that
 * counts: the person then sees it and can ignore it.
 */
function knownColumns(cells: readonly CatalogHeaderCell[], contents: ReadonlyMap<number, Content>) {
  const first = new Map<CatalogIdentityField, CatalogHeaderCell>();
  const fieldOf = new Map<number, CatalogIdentityField>();
  const possible = cells.filter(({ col, known }) => {
    const { marks, filled } = contents.get(col)!;
    return known !== null && (known.field === 'code' || marks * 2 < Math.max(1, filled));
  });
  for (const cell of possible.toSorted(comparePreference)) {
    const { field } = cell.known!;
    const winner = first.get(field) ?? cell;
    first.set(field, winner);
    const sameHeader =
      groupAbove(winner) === groupAbove(cell) && canon(winner.name) === canon(cell.name);
    if (sameHeader || field === 'rowNumber') fieldOf.set(cell.col, field);
  }
  return { first, fieldOf };
}
