/**
 * A made-up model workbook of the product catalog, built in memory: two header rows, two rows per
 * model. Also exported as `@tmt/excel/testing`, so that the API tests can upload one.
 */
import { ExcelJS, type CellValue, type Worksheet } from '../../src/cjs';

/** The columns before the functions; `path` says app or remote. */
export type CatalogSheetColumn =
  | 'no'
  | 'code'
  | 'sw'
  | 'eeprom'
  | 'gen'
  | 'fitment'
  | 'market'
  | 'status'
  | 'remark'
  | 'remoteCode'
  | 'path';

/** Marks by `Group/Function`, or by the name of the function when that is enough. */
export type CatalogSheetMarks = Readonly<Record<string, CellValue>>;

export interface CatalogSheetModel extends Partial<
  Record<Exclude<CatalogSheetColumn, 'path' | 'no'>, CellValue>
> {
  code: CellValue;
  /** Null = the row is left out. */
  app?: CatalogSheetMarks | null;
  remote?: CatalogSheetMarks | null;
  /** What the two rows say, instead of `App` and `Physical R/C`. */
  pathTexts?: readonly [CellValue, CellValue];
  /** Fixed number formats, by column. */
  formats?: Partial<Record<CatalogSheetColumn, string>>;
  /** Function cells merged over both rows; the value is the one of the app row. */
  mergedMarks?: readonly string[];
}

export interface CatalogSheetGroup {
  /** '' = no group above the functions. */
  group: string;
  functions: readonly string[];
}

export interface CatalogWorkbookOptions {
  sheetName?: string;
  /** A merged title above the headers; null = the headers are the first rows. */
  title?: string | null;
  /** Columns in their order; `functions` stands for all function columns. */
  columns?: readonly (CatalogSheetColumn | 'functions')[];
  /** Other header texts. */
  headers?: Partial<Record<CatalogSheetColumn, string>>;
  groups?: readonly CatalogSheetGroup[];
  /** Null = a blank row. */
  models?: readonly (CatalogSheetModel | null)[];
  /** Columns that are hidden in Excel: a known one or `Group/Function`. */
  hidden?: readonly string[];
  /** False: each code and ID only in the first row of its model, nothing merged there. */
  mergeRows?: boolean;
  /** Rows under the table, in the first column. */
  notes?: readonly string[];
}

const HEADERS: Readonly<Record<CatalogSheetColumn, string>> = {
  no: 'No.',
  code: 'Model code',
  sw: 'SW ID',
  eeprom: 'EEPROM ID',
  gen: 'Gen',
  fitment: 'Built in / Option',
  market: 'Market',
  status: 'CUR/NEW',
  remark: 'Remarks',
  remoteCode: 'R/C code',
  path: 'Control',
};

const COLUMNS: readonly (CatalogSheetColumn | 'functions')[] = [
  ...(['no', 'code', 'sw', 'eeprom', 'gen', 'fitment', 'market', 'status'] as const),
  ...(['remark', 'remoteCode', 'path', 'functions'] as const),
];

export const CATALOG_SHEET_GROUPS: readonly CatalogSheetGroup[] = [
  { group: 'Mode', functions: ['Cool', 'Dry', 'Fan'] },
  { group: 'Special mode', functions: ['Eco', 'Turbo'] },
];

/** Three models without any quirk. */
export const CATALOG_SHEET_MODELS: readonly CatalogSheetModel[] = [
  {
    code: 'ACU**X',
    sw: 'SW-4120',
    eeprom: 'EE-2214',
    gen: 'Gen 4',
    fitment: 'Built in',
    market: 'TH',
    status: 'CUR',
    remark: 'Wall type',
    remoteCode: 'RC-01',
    app: { Cool: 'O', Dry: 'O', Fan: '△', Eco: 'X' },
    remote: { Cool: 'O', Dry: 'O', Fan: 'O', Eco: 'O', Turbo: 'X' },
  },
  {
    code: 'ACK**D',
    sw: 'SW-4130',
    eeprom: 'EE-2230',
    gen: 'Gen 4',
    fitment: 'Option',
    market: 'VN',
    status: 'NEW',
    app: { Cool: 'O', Dry: 'X', Fan: 'O' },
    remote: { Cool: 'O', Dry: 'O', Fan: 'O' },
  },
  {
    code: 'ACW**H',
    sw: 'SW-4190',
    eeprom: 'Not found',
    gen: 'Gen 3',
    market: 'TH',
    status: 'CUR',
    app: { Cool: 'O' },
    remote: { Cool: 'O' },
  },
];

interface Column {
  known: CatalogSheetColumn | null;
  group: string;
  name: string;
}

const oneSpaced = (text: string) => text.trim().replace(/\s+/g, ' ');
const functionKey = (group: string, name: string) => `${oneSpaced(group)}/${oneSpaced(name)}`;

export async function catalogWorkbook(options: CatalogWorkbookOptions = {}): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  addCatalogSheet(wb.addWorksheet(options.sheetName ?? 'Models'), options);
  return Buffer.from(await wb.xlsx.writeBuffer());
}

/** Fills a sheet; for a workbook with more sheets. */
export function addCatalogSheet(ws: Worksheet, options: CatalogWorkbookOptions = {}): void {
  const { title = 'Model capability (made up)', headers = {}, mergeRows = true } = options;
  const { groups = CATALOG_SHEET_GROUPS, models = CATALOG_SHEET_MODELS } = options;
  const columns = (options.columns ?? COLUMNS).flatMap((column): Column[] =>
    column === 'functions'
      ? groups.flatMap(({ group, functions }) =>
          functions.map((name) => ({ known: null, group, name })),
        )
      : [{ known: column, group: '', name: headers[column] ?? HEADERS[column] }],
  );
  let row = 1;
  if (title !== null) {
    ws.getCell(1, 1).value = title;
    ws.mergeCells(1, 1, 1, columns.length);
    row = 3;
  }
  writeHeaders(ws, row, columns);
  row += 2;
  let no = 0;
  for (const model of models) {
    if (model) no += 1;
    row += model ? writeModel(ws, row, columns, model, no, mergeRows) : 1;
  }
  for (const note of options.notes ?? []) ws.getCell((row += 1), 1).value = note;
  for (const [i, { known, group, name }] of columns.entries()) {
    if (options.hidden?.includes(known ?? functionKey(group, name)))
      ws.getColumn(i + 1).hidden = true;
  }
}

function writeHeaders(ws: Worksheet, top: number, columns: readonly Column[]): void {
  let groupStart = 0;
  for (const [i, { known, group, name }] of columns.entries()) {
    const col = i + 1;
    if (known) {
      ws.getCell(top, col).value = name;
      ws.mergeCells(top, col, top + 1, col);
      continue;
    }
    if (name !== '') ws.getCell(top + 1, col).value = name;
    const before = columns[i - 1];
    if (!before || before.known || before.group !== group) groupStart = col;
    const after = columns[i + 1];
    if (group === '' || (after && !after.known && after.group === group)) continue;
    ws.getCell(top, groupStart).value = group;
    if (col > groupStart) ws.mergeCells(top, groupStart, top, col);
  }
}

/** Returns the number of rows. */
function writeModel(
  ws: Worksheet,
  top: number,
  columns: readonly Column[],
  model: CatalogSheetModel,
  no: number,
  mergeRows: boolean,
): number {
  const [app = 'App', remote = 'Physical R/C'] = model.pathTexts ?? [];
  const rows = [
    { path: app, marks: model.app === undefined ? {} : model.app },
    { path: remote, marks: model.remote === undefined ? {} : model.remote },
  ].flatMap(({ path, marks }) => (marks ? [{ path, marks }] : []));
  const bottom = top + rows.length - 1;
  for (const [i, { known, group, name }] of columns.entries()) {
    const col = i + 1;
    if (known && known !== 'path') {
      const cell = ws.getCell(top, col);
      const value = known === 'no' ? no : model[known];
      if (value !== undefined) cell.value = value;
      if (model.formats?.[known]) cell.numFmt = model.formats[known];
      if (mergeRows && bottom > top) ws.mergeCells(top, col, bottom, col);
      continue;
    }
    for (const [at, { path, marks }] of rows.entries()) {
      const value = known ? path : (marks[functionKey(group, name)] ?? marks[oneSpaced(name)]);
      if (value !== undefined && value !== null) ws.getCell(top + at, col).value = value;
    }
    if (!known && model.mergedMarks?.includes(name)) ws.mergeCells(top, col, bottom, col);
  }
  return rows.length;
}
