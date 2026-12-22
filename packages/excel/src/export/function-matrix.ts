/**
 * Function support as a workbook: one sheet per control path (models down, functions by group
 * across, values in words) and a sheet with the filters. Every text goes in as a plain string,
 * which Excel shows and never reads as a formula, also when it starts with `=`.
 */
import type { Row, Worksheet } from 'exceljs';
import {
  CATALOG_CONTROL_PATHS,
  catalogSpecMap,
  catalogSpecValue,
  groupCatalogFunctions,
  type CatalogControlPath,
  type CatalogFunctionRefDTO,
  type CatalogMarketStatus,
  type CatalogMatrixModelDTO,
  type CatalogSpecValue,
  type CatalogValueFilter,
  type CatalogValueSort,
} from '@tmt/shared';
import { ExcelJS } from '../cjs';

/** The filters as they were used; an empty text or list = no filter. */
export interface FunctionMatrixFilters {
  q: string;
  markets: readonly string[];
  ids: string;
  groupName: string | null;
  functionQ: string;
  values: readonly CatalogValueFilter[];
  sort: CatalogValueSort | null;
}

export interface FunctionMatrixSheetData {
  /** The rows, filtered and in order. */
  models: readonly Pick<CatalogMatrixModelDTO, 'code' | 'markets' | 'marketStatus' | 'specs'>[];
  /** The columns, filtered. */
  functions: readonly CatalogFunctionRefDTO[];
  /** Every function in use: a value filter may name one that is not a column. */
  allFunctions: readonly CatalogFunctionRefDTO[];
  modelTotal: number;
  filters: FunctionMatrixFilters;
  /** The sheet that opens first. */
  path: CatalogControlPath;
  /** Date and time of the export, as text. */
  exportedAt: string;
}

const VALUE_WORDS: Record<CatalogSpecValue, string> = {
  read_write: 'Read/Write',
  read_only: 'Read only',
  not_supported: 'Not supported',
  unknown: 'Not known',
};
const PATH_WORDS: Record<CatalogControlPath, string> = { app: 'Via app', remote: 'Via remote' };
const MARKET_STATUS_WORDS: Record<CatalogMarketStatus, string> = {
  new: 'New',
  current: 'Current',
  discontinued: 'Discontinued',
};

const MODEL_COLUMNS = [
  { title: 'Model', width: 20 },
  { title: 'Markets', width: 16 },
  { title: 'Market status', width: 15 },
] as const;
const FUNCTION_WIDTH = 15;
const HEADER_ROWS = 2;
const NO_FILTER = 'All';

const BORDER = { style: 'thin' as const, color: { argb: 'FFBFBFBF' } };
const BOX = { top: BORDER, left: BORDER, bottom: BORDER, right: BORDER };
const HEADER_FILL = {
  type: 'pattern' as const,
  pattern: 'solid' as const,
  fgColor: { argb: 'FFDDEBF7' },
};
const BOLD = { name: 'Calibri', size: 11, bold: true };
const CENTRED = { horizontal: 'center', vertical: 'middle', wrapText: true } as const;

export async function functionMatrixWorkbook(data: FunctionMatrixSheetData): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Test Management Tool';
  wb.created = new Date();
  for (const path of CATALOG_CONTROL_PATHS)
    fillMatrix(wb.addWorksheet(PATH_WORDS[path]), data, path);
  fillFilters(wb.addWorksheet('Filters'), data);
  wb.views = [
    {
      x: 0,
      y: 0,
      width: 24_000,
      height: 14_000,
      firstSheet: 0,
      activeTab: CATALOG_CONTROL_PATHS.indexOf(data.path),
      visibility: 'visible',
    },
  ];
  return Buffer.from(await wb.xlsx.writeBuffer());
}

function fillMatrix(
  ws: Worksheet,
  { models, functions }: FunctionMatrixSheetData,
  path: CatalogControlPath,
): void {
  const groups = groupCatalogFunctions(functions);
  const columns = groups.flatMap((g) => g.functions);
  const lastColumn = MODEL_COLUMNS.length + columns.length;
  ws.views = [{ state: 'frozen', xSplit: 1, ySplit: HEADER_ROWS }];
  ws.pageSetup = {
    orientation: 'landscape',
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: 0,
    printTitlesRow: `1:${HEADER_ROWS}`,
  };
  ws.columns = [
    ...MODEL_COLUMNS.map(({ width }) => ({ width })),
    ...columns.map(() => ({ width: FUNCTION_WIDTH })),
  ];
  const titles = MODEL_COLUMNS.map((c) => c.title);
  styleHeader(ws.addRow([...titles, ...groups.flatMap((g) => g.functions.map(() => g.groupName))]));
  styleHeader(ws.addRow([...titles, ...columns.map((f) => f.name)]));
  MODEL_COLUMNS.forEach((_, i) => ws.mergeCells(1, i + 1, HEADER_ROWS, i + 1));
  let from = MODEL_COLUMNS.length + 1;
  for (const { functions: inGroup } of groups) {
    const to = from + inGroup.length - 1;
    if (to > from) ws.mergeCells(1, from, 1, to);
    from = to + 1;
  }
  for (const model of models) {
    const specs = catalogSpecMap(model.specs);
    const row = ws.addRow([
      model.code,
      model.markets.join(', '),
      MARKET_STATUS_WORDS[model.marketStatus],
      ...columns.map((f) => VALUE_WORDS[catalogSpecValue(specs, f.id, path)]),
    ]);
    row.eachCell((cell, column) => {
      cell.border = BOX;
      // A model may be sold in more markets than fit on one line.
      cell.alignment =
        column > MODEL_COLUMNS.length ? CENTRED : { vertical: 'middle', wrapText: true };
    });
    row.getCell(1).font = BOLD;
  }
  ws.autoFilter = {
    from: { row: HEADER_ROWS, column: 1 },
    to: { row: HEADER_ROWS + models.length, column: lastColumn },
  };
}

function styleHeader(row: Row): void {
  row.eachCell((cell) => {
    cell.font = BOLD;
    cell.fill = HEADER_FILL;
    cell.border = BOX;
    cell.alignment = CENTRED;
  });
}

function fillFilters(ws: Worksheet, data: FunctionMatrixSheetData): void {
  ws.columns = [{ width: 26 }, { width: 70 }];
  styleHeader(ws.addRow(['Filter', 'Used']));
  for (const line of filterLines(data)) {
    const row = ws.addRow(line);
    row.eachCell((cell) => {
      cell.border = BOX;
      cell.alignment = { vertical: 'top', wrapText: true };
    });
  }
}

function filterLines(data: FunctionMatrixSheetData): [string, string][] {
  const { filters: f, allFunctions } = data;
  const nameOf = ({ functionId, controlPath }: CatalogValueFilter | CatalogValueSort) => {
    const fn = allFunctions.find((x) => x.id === functionId);
    const name = fn ? `${fn.groupName} › ${fn.name}` : 'A function no longer in use';
    return `${name}, ${PATH_WORDS[controlPath].toLowerCase()}`;
  };
  const values: [string, string][] = f.values.map((v) => [
    'Value',
    `${nameOf(v)}: ${v.values.map((x) => VALUE_WORDS[x]).join(' or ')}`,
  ]);
  const first = VALUE_WORDS[f.sort?.dir === 'desc' ? 'unknown' : 'read_write'];
  return [
    ['Model or class code', f.q || NO_FILTER],
    ['Market', f.markets.join(' or ') || NO_FILTER],
    ['SW/EEPROM ID', f.ids || NO_FILTER],
    ['Function group', f.groupName ?? NO_FILTER],
    ['Function name', f.functionQ || NO_FILTER],
    ...(values.length > 0 ? values : [['Value', NO_FILTER] as [string, string]]),
    ['Order of models', f.sort ? `${nameOf(f.sort)}: ${first} first` : 'Model code'],
    ['Models', `${data.models.length} of ${data.modelTotal}`],
    ['Functions', `${data.functions.length} of ${allFunctions.length}`],
    ['Exported', data.exportedAt],
    ...(f.ids
      ? [['Note', 'Each value is about all classes of the model.'] as [string, string]]
      : []),
  ];
}
