/**
 * Reads the model workbook of the product catalog: which functions each AC model has by the app and
 * by the remote controller, and its IDs. It knows nothing of the catalog; `compareCatalogImport` in
 * `@tmt/shared` does the rest. Columns are found by their headers, never by their place.
 */
import {
  CATALOG_ERRORS,
  CATALOG_LIMITS,
  catalogCodeKey,
  isCatalogModelCode,
  MAX_CATALOG_IMPORT_MODELS,
  normalizeCatalogCode,
  type CatalogImportNoModelsDetails,
  type CatalogWorkbook,
  type CatalogWorkbookModel,
  type CatalogWorkbookWarning,
} from '@tmt/shared';
import { readCatalogBlocks, type CatalogBlock } from './catalog/blocks';
import { readCatalogColumns, type CatalogColumns } from './catalog/columns';
import {
  findCatalogHeader,
  isBetter,
  listCatalogHeaders,
  type CatalogHeader,
} from './catalog/header';
import { readWorkbookLinks } from './catalog/links';
import { isCatalogMark } from './catalog/marks';
import { readCatalogModel } from './catalog/model';
import { CatalogSheet } from './catalog/sheet';
import { cleanText, quoted } from './catalog/text';
import { ImportFormatError } from './errors';
import { readUpload } from './workbook';

/** No sheet has a column for the model code; `details` names the headers that were found. */
export class CatalogNoModelsError extends ImportFormatError {
  readonly details: CatalogImportNoModelsDetails;

  constructor(details: CatalogImportNoModelsDetails) {
    super(CATALOG_ERRORS.importNoModels, 'The workbook has no column for the model code');
    this.name = 'CatalogNoModelsError';
    this.details = details;
  }
}

/** Throws an `ImportFormatError` for a file that is no such workbook. */
export async function readCatalogWorkbook(
  buffer: Buffer,
  fileName: string,
): Promise<CatalogWorkbook> {
  const workbook = await readUpload(buffer, fileName);
  if (workbook.kind !== 'xlsx') {
    // A text file has no merged groups and no links.
    throw new ImportFormatError('UNSUPPORTED_FILE_TYPE', 'Only .xlsx files can be imported');
  }
  const links = await readWorkbookLinks(buffer);
  const visible = workbook.sheetNames.filter((n) => workbook.sheetState(n) === 'visible');
  const hidden = workbook.sheetNames.filter((n) => !visible.includes(n));
  const toSheet = (name: string) =>
    new CatalogSheet(name, workbook.grid(name), links.get(name) ?? []);
  const sheets = visible.map(toSheet);
  const chosen = chooseSheet(sheets) ?? chooseSheet(hidden.map(toSheet));
  if (chosen) return readSheet(chosen.sheet, chosen.header);
  const sheet = sheets[0] ?? toSheet(hidden[0]!);
  throw new CatalogNoModelsError({
    sheet: cleanText(sheet.name),
    headers: listCatalogHeaders(sheet),
  });
}

/** The sheet with the most known headers; null = none has a column for the model code. */
function chooseSheet(sheets: readonly CatalogSheet[]) {
  const found = sheets.flatMap((sheet) => {
    const header = findCatalogHeader(sheet);
    return header ? [{ sheet, header }] : [];
  });
  let best = found[0] ?? null;
  for (const one of found) if (isBetter(one.header.score, best!.header.score)) best = one;
  return best;
}

function readSheet(sheet: CatalogSheet, header: CatalogHeader): CatalogWorkbook {
  const columns = readCatalogColumns(sheet, header);
  const blocks = readCatalogBlocks(sheet, columns, header.firstRow);
  const { models, warnings, cutAt } = readModels(sheet, columns, blocks);
  const lastRow = cutAt ?? (sheet.grid.truncated ? sheet.rowCount : null);
  return {
    sheet: cleanText(sheet.name),
    columns: columns.functions.map(({ col, ...column }) => ({
      ...column,
      markCount: countMarks(sheet, blocks, col),
    })),
    models,
    warnings: [
      ...(lastRow === null ? [] : [{ kind: 'sheet_cut', row: lastRow } as const]),
      ...columns.warnings,
      ...warnings,
    ],
  };
}

/** Also in rows of models that are not read, so that a column in use is not taken for an empty one. */
const countMarks = (sheet: CatalogSheet, blocks: readonly CatalogBlock[], col: number): number =>
  blocks.flatMap((b) => b.rows).filter(({ row }) => isCatalogMark(sheet.text(row, col))).length;

function readModels(sheet: CatalogSheet, columns: CatalogColumns, blocks: readonly CatalogBlock[]) {
  const models: CatalogWorkbookModel[] = [];
  const warnings: CatalogWorkbookWarning[] = [];
  /** By code: the first row of each model with it. */
  const rowsOf = new Map<string, { code: string; rows: number[] }>();
  let cutAt: number | null = null;
  for (const [i, block] of blocks.entries()) {
    const row = block.rows[0]!.row;
    const code = readModelCode(block.code);
    if (code === null) {
      warnings.push({ kind: 'code_unreadable', row, text: quoted(block.code) });
      continue;
    }
    const same = rowsOf.get(catalogCodeKey(code));
    if (same) {
      same.rows.push(row);
      continue;
    }
    if (models.length === MAX_CATALOG_IMPORT_MODELS) {
      cutAt = blocks[i - 1]!.rows.at(-1)!.row;
      break;
    }
    rowsOf.set(catalogCodeKey(code), { code, rows: [row] });
    const read = readCatalogModel(sheet, columns, block, code);
    models.push(read.model);
    warnings.push(...read.warnings);
    if (warnings.length > MAX_WARNINGS) {
      throw new ImportFormatError('FILE_TOO_LARGE', 'Too many cells of the sheet cannot be read');
    }
  }
  for (const { code, rows } of rowsOf.values()) {
    if (rows.length > 1) warnings.push({ kind: 'duplicate_model', code, rows });
  }
  return { models, warnings, cutAt };
}

/** All are sent and kept with the import; nobody reads more, and no list is cut in silence. */
const MAX_WARNINGS = 20_000;

/** Stars that look like the ones of a keyboard. */
const STARS = /[＊∗⁎✱]/g;

function readModelCode(text: string): string | null {
  const code = normalizeCatalogCode(text.replace(STARS, '*'));
  // Tested before the case changes, as `isCatalogModelCode` says.
  const valid = isCatalogModelCode(text.replace(STARS, '*'));
  return valid && code.length <= CATALOG_LIMITS.maxModelCode ? code : null;
}
