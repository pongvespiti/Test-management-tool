import { describe, expect, it } from '@jest/globals';
import { ExcelJS, type CellValue } from '../src/cjs';
import { CatalogNoModelsError, ImportFormatError, readCatalogWorkbook } from '../src/import';
import {
  addCatalogSheet,
  catalogWorkbook,
  CATALOG_SHEET_MODELS,
  type CatalogSheetModel,
  type CatalogWorkbookOptions,
} from './fixtures/catalog';

type Rows = readonly (readonly CellValue[])[];

const read = (buffer: Buffer) => readCatalogWorkbook(buffer, 'models.xlsx');
const readOptions = async (options: CatalogWorkbookOptions) => read(await catalogWorkbook(options));

/** A sheet as typed; `merges` like `B1:C1`. */
async function readRows(rows: Rows, merges: string[] = []) {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Sheet1');
  rows.forEach((row, r) => {
    row.forEach((value, c) => {
      if (value !== '') ws.getCell(r + 1, c + 1).value = value;
    });
  });
  for (const m of merges) ws.mergeCells(m);
  return read(Buffer.from(await wb.xlsx.writeBuffer()));
}

/** One model with the given values. */
const one = (values: Partial<CatalogSheetModel>): CatalogWorkbookOptions => ({
  models: [{ code: 'ACU**X', app: { Cool: 'O' }, remote: { Cool: 'O' }, ...values }],
});

const names = (wb: Awaited<ReturnType<typeof read>>) =>
  wb.columns.map((c) => `${c.groupName}/${c.name}`);

describe('header rows', () => {
  const groups = ['', '', 'Mode', '', 'Sensor'];
  const functions = ['Model', 'Control', 'Cool', 'Dry', 'Room'];
  const app = ['ACU**X', 'App', 'O', 'X', 'O'];
  const remote = ['', 'R/C', 'O', 'O', ''];
  const wanted = ['Mode/Cool', 'Mode/Dry', 'Sensor/Room'];

  it('finds the known headers in the lower row', async () => {
    const wb = await readRows([groups, functions, app, remote], ['C1:D1']);
    expect(names(wb)).toEqual(wanted);
    expect(wb.models[0]!.cells).toHaveLength(6);
    expect(wb.warnings).toEqual([]);
  });

  it('finds the known headers in the upper row, and a blank row below the headers', async () => {
    const upper = ['Model', 'Control', 'Mode', '', 'Sensor'];
    const lower = ['', '', 'Cool', 'Dry', 'Room'];
    const wb = await readRows([['A title'], upper, lower, [], app, remote], ['A1:E1', 'C2:D2']);
    expect(names(wb)).toEqual(wanted);
    expect(wb.models.map((m) => m.code)).toEqual(['ACU**X']);
  });

  it('does not take a title for a group', async () => {
    const wb = await readRows([['Capability of all models'], functions, app, remote], ['A1:E1']);
    expect(names(wb)).toEqual(['/Cool', '/Dry', '/Room']);
  });

  it('reads known columns below a group of their own', async () => {
    const wb = await readRows(
      [
        ['Model', '', 'SW ID', '', 'Mode'],
        ['Code', 'Control', 'Indoor', 'Outdoor', 'Cool'],
        ['ACU**X', 'App', 'SW-4120', 'SW-5120', 'O'],
        ['', 'R/C', '', '', 'O'],
      ],
      ['A1:B1', 'C1:D1'],
    );
    expect(wb.models[0]).toMatchObject({ code: 'ACU**X', ids: { swIndoor: 'SW-4120' } });
    // The outdoor ID is no known column; the person ignores it.
    expect(names(wb)).toEqual(['SW ID/Outdoor', 'Mode/Cool']);
  });

  it('takes one header over both rows as group and name', async () => {
    const wb = await readRows(
      [['Model', 'Control', 'Mode', '', 'Display'], ['', '', 'Cool', 'Dry', ''], app, remote],
      ['A1:A2', 'B1:B2', 'C1:D1', 'E1:E2'],
    );
    expect(names(wb)).toEqual(['Mode/Cool', 'Mode/Dry', 'Display/Display']);
  });

  it('keeps a word like Remarks as a function where it has marks or stands in a group', async () => {
    const wb = await readRows(
      [
        ['Remarks', 'Model', 'Control', 'Sensor', '', 'Status'],
        ['', '', '', 'Status', 'Remarks', ''],
        ['Wall type', 'ACU**X', 'App', 'O', 'cool', 'NEW'],
        ['', '', 'R/C', 'X', '', ''],
      ],
      ['A1:A2', 'B1:B2', 'C1:C2', 'D1:E1', 'F1:F2'],
    );
    expect(names(wb)).toEqual(['Sensor/Status', 'Sensor/Remarks']);
    expect(wb.models[0]!.fields).toMatchObject({ remark: 'Wall type', marketStatus: 'new' });
  });

  it('reads Thai headers and words', async () => {
    const wb = await readRows([
      [
        'ลำดับ',
        'รหัสรุ่น',
        'รหัส SW',
        'เจน',
        'การติดตั้ง',
        'ประเทศ',
        'สถานะ',
        'รหัสรีโมท',
        'หมายเหตุ',
        '',
        'Cool',
      ],
      [
        1,
        'ACU**X',
        'ไม่พบ',
        'Gen 4',
        'อุปกรณ์เสริม',
        'TH',
        'ปัจจุบัน',
        'RC-01',
        'ติดผนัง',
        'ควบคุมด้วยแอป',
        'O',
      ],
      ['', '', '', '', '', '', '', '', '', 'รีโมทคอนโทรล', 'X'],
    ]);
    expect(names(wb)).toEqual(['/Cool']);
    expect(wb.models[0]).toMatchObject({
      ids: { swIndoor: '' },
      fields: {
        gen: 'Gen 4',
        fitment: 'option',
        markets: ['TH'],
        marketStatus: 'current',
        remoteCode: 'RC-01',
        remark: 'ติดผนัง',
      },
    });
    expect(wb.models[0]!.cells.map((c) => c.value)).toEqual(['read_write', 'not_supported']);
    expect(wb.warnings).toEqual([]);
  });

  it('tells a column with cells but without a header, and a header that is too long', async () => {
    const long = 'x'.repeat(501);
    const wb = await readRows([
      ['Model', 'Control', '', long, 'Cool'],
      ['ACU**X', 'App', 'O', 'O', 'O'],
      ['', 'R/C', '', '', ''],
    ]);
    expect(names(wb)).toEqual(['/Cool']);
    expect(wb.warnings).toEqual([
      { kind: 'header_unreadable', column: 'C', text: '' },
      { kind: 'header_unreadable', column: 'D', text: 'x'.repeat(200) },
    ]);
  });

  it('counts the first of two known columns and tells it', async () => {
    const wb = await readRows([
      ['SW ID', 'Model', 'SW ID', 'Control'],
      ['SW-4120', 'ACU**X', 'SW-4121', 'App'],
      ['', '', '', 'R/C'],
    ]);
    expect(wb.models[0]!.ids).toEqual({ swIndoor: 'SW-4120' });
    expect(wb.warnings).toEqual([
      { kind: 'duplicate_header', groupName: '', name: 'SW ID', columns: ['A', 'C'] },
    ]);
  });

  it('prefers the usual header, and shows the other column as an unknown one', async () => {
    const wb = await readRows([
      ['Model name', 'SW version', 'Model code', 'SW ID', 'Control'],
      ['Wall unit', '1.2', 'ACU**X', 'SW-4120', 'App'],
      ['', '', '', '', 'R/C'],
    ]);
    expect(wb.models[0]).toMatchObject({ code: 'ACU**X', ids: { swIndoor: 'SW-4120' } });
    expect(names(wb)).toEqual(['/Model name', '/SW version']);
  });

  it('never takes an outdoor ID for the indoor one', async () => {
    const wb = await readRows(
      [
        ['Model', 'Control', 'Outdoor unit', '', 'Indoor unit', ''],
        ['', '', 'SW ID', 'EEPROM ID', 'SW ID', 'EEPROM ID'],
        ['ACU**X', 'App', 'SW-5120', 'EE-3214', 'SW-4120', 'EE-2214'],
        ['', 'R/C', '', '', '', ''],
      ],
      ['A1:A2', 'B1:B2', 'C1:D1', 'E1:F1'],
    );
    expect(wb.models[0]!.ids).toEqual({ swIndoor: 'SW-4120', eepromIndoor: 'EE-2214' });
    expect(names(wb)).toEqual(['Outdoor unit/SW ID', 'Outdoor unit/EEPROM ID']);
  });

  it('reads a header merged over the code and the path', async () => {
    const wb = await readRows(
      [
        ['Model', '', 'Cool'],
        ['ACU**X', 'App', 'O'],
        ['', 'R/C', 'X'],
      ],
      ['A1:B1'],
    );
    expect(wb.models[0]!.cells.map((c) => c.value)).toEqual(['read_write', 'not_supported']);
    expect(wb.warnings).toEqual([]);
  });

  it('does not take the only column of the code for the path', async () => {
    const wb = await readRows([['Model'], ['App'], ['App']]);
    expect(wb.models).toEqual([]);
    expect(wb.warnings.map((w) => w.kind)).toEqual(['code_unreadable']);
  });

  it('leaves out what the file has no column for', async () => {
    const wb = await readRows([
      ['Model', 'Control', 'Cool'],
      ['ACU**X', 'App', 'O'],
    ]);
    expect(wb.models[0]).toMatchObject({ ids: {}, fields: { manualUrl: '' } });
    expect(Object.keys(wb.models[0]!.fields)).toEqual(['manualUrl']);
  });
});

describe('the rows of a model', () => {
  const header = ['Model', '', 'Cool'];

  it('reads the control path from the row, not from the order', async () => {
    const wb = await readRows([
      header,
      ['ACU**X', 'Control by Physical R/C', 'X'],
      ['', 'Control by App', 'O'],
    ]);
    expect(wb.models[0]!.cells.map((c) => [c.controlPath, c.value])).toEqual([
      ['remote', 'not_supported'],
      ['app', 'read_write'],
    ]);
  });

  it('finds the column of the path by its cells, not the one of the remote codes', async () => {
    const wb = await readRows([
      ['Model', 'R/C code', 'Cool', 'Row'],
      ['ACU**X', 'RC-01', 'O', 'App'],
      ['', '', 'X', 'Remote'],
    ]);
    expect(names(wb)).toEqual(['/Cool']);
    expect(wb.models[0]!.fields.remoteCode).toBe('RC-01');
    expect(wb.models[0]!.cells).toHaveLength(2);
  });

  it('does not read marks of a row that says neither, but counts them and reads links', async () => {
    const wb = await readRows([
      ['Model', 'Control', 'Cool'],
      ['ACU**X', 'Handset', 'O'],
      ['', '', 'https://manuals.example/a.pdf.'],
    ]);
    expect(wb.columns[0]!.markCount).toBe(1);
    expect(wb.models[0]).toMatchObject({
      cells: [],
      fields: { manualUrl: 'https://manuals.example/a.pdf' },
    });
    expect(wb.warnings).toEqual([
      { kind: 'path_unreadable', code: 'ACU**X', row: 2, text: 'Handset' },
      { kind: 'path_unreadable', code: 'ACU**X', row: 3, text: '' },
    ]);
  });

  it('tells a path that is there twice; the first row counts', async () => {
    const wb = await readOptions(one({ pathTexts: ['App', 'App'], remote: { Cool: 'X' } }));
    expect(wb.models[0]!.cells.find((c) => c.headerKey === 'mode\tcool')!.value).toBe('read_write');
    expect(wb.warnings).toEqual([
      { kind: 'path_unreadable', code: 'ACU**X', row: 6, text: 'App' },
      { kind: 'path_missing', code: 'ACU**X', row: 5, controlPath: 'remote' },
    ]);
  });

  it('reads the same without merged cells, also with the code in both rows', async () => {
    const merged = await readOptions({});
    expect(await readOptions({ mergeRows: false })).toEqual(merged);
    const wb = await readRows([
      header,
      ['ACU**X', 'App', 'O'],
      ['ACU**X', 'Remote', 'X'],
      ['ACK**D', 'App', 'O'],
      ['ACK**D', 'App', 'O'],
    ]);
    expect(wb.models.map((m) => [m.code, m.cells.length])).toEqual([
      ['ACU**X', 2],
      ['ACK**D', 1],
    ]);
    expect(wb.warnings).toEqual([
      { kind: 'path_missing', code: 'ACK**D', row: 4, controlPath: 'remote' },
      { kind: 'duplicate_model', code: 'ACK**D', rows: [4, 5] },
    ]);
  });

  it('never gives the rows of a model without a code to the model above', async () => {
    const wb = await readRows([
      header,
      ['ACU**X', 'App', 'O'],
      ['', 'Remote', 'O'],
      ['', 'App', 'X'],
      ['', 'Remote', 'X'],
      ['O means supported'],
    ]);
    expect(wb.models).toHaveLength(1);
    expect(wb.models[0]!.cells.map((c) => c.value)).toEqual(['read_write', 'read_write']);
    expect(wb.warnings).toEqual([
      { kind: 'code_unreadable', row: 4, text: '' },
      { kind: 'code_unreadable', row: 6, text: 'O means supported' },
    ]);
  });

  it('reads a mark that is merged over both rows for both', async () => {
    const wb = await readOptions(one({ mergedMarks: ['Cool'], app: { Cool: 'X' }, remote: {} }));
    const cool = wb.models[0]!.cells.filter((c) => c.headerKey === 'mode\tcool');
    expect(cool.map((c) => c.value)).toEqual(['not_supported', 'not_supported']);
  });

  it('keeps two remarks, joins markets, and leaves out other values that differ', async () => {
    const wb = await readRows([
      ['Model', 'Control', 'Gen', 'SW ID', 'Remark', 'Market', 'R/C code'],
      ['ACU**X', 'App', 'Gen 4', 'SW-4120', 'Wall', 'VN', ''],
      ['', 'R/C', 'Gen 5', 'SW-4121', 'New remote', 'TH', 'RC-01'],
    ]);
    expect(wb.models[0]).toMatchObject({
      ids: {},
      fields: { remark: 'Wall\nNew remote', markets: ['TH', 'VN'], remoteCode: 'RC-01' },
    });
    expect(wb.models[0]!.fields).not.toHaveProperty('gen');
    expect(wb.warnings.map((w) => ('text' in w ? [w.kind, w.text] : []))).toEqual([
      ['id_unreadable', 'SW-4121'],
      ['field_unreadable', 'Gen 5'],
    ]);
  });
});

describe('values', () => {
  const idOf = async (sw: CellValue, format?: string) => {
    const wb = await readOptions(one({ sw, ...(format && { formats: { sw: format } }) }));
    return wb.models[0]!.ids.swIndoor ?? wb.warnings.map((w) => w.kind);
  };

  it.each<[CellValue, string | undefined, unknown]>([
    [' sw-4120\u200b ', undefined, 'SW-4120'],
    [4120, undefined, '4120'],
    [4120, '000000', '004120'],
    [4120, '"SW-"00000', 'SW-04120'],
    [{ formula: 'A1', result: 4120 }, '000000', '004120'],
    [4120, 'SW\\-0', ['id_unreadable']],
    [4120, '0_);[Red]\\(0\\)', '4120'],
    [4120, '_-* #,##0_-', '4120'],
    [4120, '[$-409]000000_)', '004120'],
    // Excel takes an ID like 1-2 for a date.
    [new Date(Date.UTC(2026, 0, 2)), 'yyyy-mm-dd', ['id_unreadable']],
    [{ error: '#N/A' }, undefined, ['id_unreadable']],
    [true, undefined, ['id_unreadable']],
    ['N/A', undefined, ['id_unreadable']],
    ['-', undefined, ['id_unreadable']],
    ['SW-4120\nSW-4121', undefined, ['id_unreadable']],
    ['9'.repeat(41), undefined, ['id_unreadable']],
    ['not  FOUND', undefined, ''],
    [null, undefined, ''],
  ])('ID %j with the format %s is %j', async (value, format, wanted) => {
    expect(await idOf(value, format)).toEqual(wanted);
  });

  it.each([
    ['fitment', 'Ceiling'],
    ['status', 'Discontinued'],
    ['gen', 'x'.repeat(41)],
    ['remark', 'x'.repeat(1001)],
    ['remoteCode', 'x'.repeat(81)],
    ['market', 'T'],
  ])('leaves out %s when it cannot be read', async (column, text) => {
    const { models, warnings } = await readOptions(one({ [column]: text }));
    const field = { status: 'marketStatus', market: 'markets' }[column] ?? column;
    expect(warnings).toEqual([
      { kind: 'field_unreadable', code: 'ACU**X', row: 5, field, text: text.slice(0, 200) },
    ]);
    expect(models[0]!.fields).not.toHaveProperty(field);
  });

  it('reads a dash in a field as nothing, and a market that is there twice once', async () => {
    const { models, warnings } = await readOptions(
      one({ gen: '-', remark: '–', remoteCode: 'Not found', market: 'th / VN, TH' }),
    );
    expect(warnings).toEqual([]);
    expect(models[0]!.fields).toMatchObject({
      gen: '',
      remark: '',
      remoteCode: '',
      markets: ['TH', 'VN'],
    });
  });

  it('does not guess marks that may mean something else', async () => {
    const wb = await readOptions(
      one({ app: { Cool: 0, Dry: '◎', Fan: '-', Eco: '●', Turbo: 'OX' }, remote: {} }),
    );
    expect(wb.models[0]!.cells.filter((c) => c.controlPath === 'app')).toEqual([]);
    expect(wb.warnings.map((w) => ('text' in w ? w.text : ''))).toEqual(['0', '◎', '-', '●', 'OX']);
  });
});

describe('links in function cells', () => {
  const link = 'https://manuals.example/acu.pdf';
  const fieldsAnd = async (
    app: CatalogSheetModel['app'],
    more: Partial<CatalogSheetModel> = {},
  ) => {
    const { models, warnings } = await readOptions(one({ app, remote: {}, ...more }));
    return { ...models[0]!, warnings };
  };

  it('keeps a mark that has a link', async () => {
    const { cells, fields, warnings } = await fieldsAnd({ Cool: { text: 'O', hyperlink: link } });
    expect(cells[0]).toMatchObject({ controlPath: 'app', value: 'read_write' });
    expect(fields.manualUrl).toBe(link);
    expect(warnings).toEqual([]);
  });

  it('takes the first one and tells the others once', async () => {
    const { fields, warnings } = await fieldsAnd(
      { Cool: `See ${link}`, Dry: 'https://manuals.example/b.pdf' },
      { remote: { Cool: link, Dry: 'https://manuals.example/b.pdf' } },
    );
    expect(fields.manualUrl).toBe(link);
    expect(warnings).toEqual([
      {
        kind: 'field_unreadable',
        code: 'ACU**X',
        row: 5,
        field: 'manualUrl',
        text: 'https://manuals.example/b.pdf',
      },
    ]);
  });

  it.each([
    'javascript:alert(1)',
    'www.manuals.example/a',
    'ftp://manuals.example/a',
    `${link}?${'a'.repeat(1000)}`,
  ])('refuses %s', async (url) => {
    const { cells, fields, warnings } = await fieldsAnd({ Cool: url });
    expect(cells.some((c) => c.headerKey === 'mode\tcool' && c.controlPath === 'app')).toBe(false);
    expect(fields).not.toHaveProperty('manualUrl');
    expect(warnings).toMatchObject([{ kind: 'field_unreadable', field: 'manualUrl' }]);
  });

  it('refuses a link to a file behind another text', async () => {
    const { fields, warnings } = await fieldsAnd({
      Cool: { text: 'Manual', hyperlink: 'manuals/acu.pdf' },
    });
    expect(fields).not.toHaveProperty('manualUrl');
    expect(warnings).toMatchObject([{ kind: 'field_unreadable', text: 'manuals/acu.pdf' }]);
  });

  it('reads the link of a merged cell, written for its first cell or for the whole range', async () => {
    const buffer = await catalogWorkbook(
      one({
        app: { Cool: { text: 'Manual', hyperlink: `${link}?a=1&b=2` } },
        mergedMarks: ['Cool'],
      }),
    );
    const first = await read(buffer);
    expect(first.models[0]!.fields.manualUrl).toBe(`${link}?a=1&b=2`);
    expect(first.warnings).toEqual([]);
    const wb = await read(await replaceInSheet(buffer, 'ref="L5"', 'ref="L5:L6" location="p2"'));
    expect(wb.models[0]!.fields.manualUrl).toBe(`${link}?a=1&b=2#p2`);
    expect(wb.warnings).toEqual([]);
  });
});

async function replaceInSheet(buffer: Buffer, from: string, to: string): Promise<Buffer> {
  const { default: JSZip } = await import('jszip');
  const zip = await JSZip.loadAsync(buffer);
  const path = 'xl/worksheets/sheet1.xml';
  const xml = await zip.file(path)!.async('string');
  expect(xml).toContain(from);
  zip.file(path, xml.replace(from, to));
  return zip.generateAsync({ type: 'nodebuffer' });
}

describe('the file', () => {
  const code = async (promise: Promise<unknown>) => {
    const error = await promise.then(
      () => null,
      (e: unknown) => e,
    );
    expect(error).toBeInstanceOf(ImportFormatError);
    return (error as ImportFormatError).code;
  };

  it('names the headers when no column is the model code', async () => {
    const error = await readOptions({ headers: { code: 'Product' } }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(CatalogNoModelsError);
    expect(error).toMatchObject({
      code: 'CATALOG_IMPORT_NO_MODELS',
      details: { sheet: 'Models', headers: expect.arrayContaining(['Product', 'SW ID', 'Mode']) },
    });
  });

  it('refuses other files', async () => {
    const csv = Buffer.from('Model,Control,Cool\nACU**X,App,O');
    expect(await code(readCatalogWorkbook(csv, 'models.csv'))).toBe('UNSUPPORTED_FILE_TYPE');
    expect(await code(readCatalogWorkbook(csv, 'models.xls'))).toBe('UNSUPPORTED_FILE_TYPE');
    expect(await code(readCatalogWorkbook(csv, 'models.xlsx'))).toBe('CORRUPT_FILE');
  });

  it('reads the sheet with the most known headers, a hidden one only when it must', async () => {
    const wb = new ExcelJS.Workbook();
    const small = wb.addWorksheet('Sizes');
    small.addRow(['Model', 'Size']);
    small.addRow(['ACU**X', 25]);
    addCatalogSheet(wb.addWorksheet('Old', { state: 'hidden' }), {
      models: CATALOG_SHEET_MODELS.slice(0, 1),
    });
    const main = wb.addWorksheet('Main');
    addCatalogSheet(main);
    const toBuffer = async () => Buffer.from(await wb.xlsx.writeBuffer());
    expect(await read(await toBuffer())).toMatchObject({ sheet: 'Main' });
    wb.removeWorksheet(small.id);
    wb.removeWorksheet(main.id);
    wb.addWorksheet('Notes').addRow(['Nothing here']);
    expect(await read(await toBuffer())).toMatchObject({ sheet: 'Old' });
  });

  it('reads as many models as an import may have and tells where it stopped', async () => {
    const letters = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'];
    const suffixes = letters.flatMap((a) => letters.flatMap((b) => letters.map((c) => a + b + c)));
    const rows = suffixes.slice(0, 2001).map((s) => [`ACU**${s}`, 'App']);
    const wb = await readRows([['Model', 'Control'], ...rows]);
    expect(wb.models).toHaveLength(2000);
    expect(wb.warnings[0]).toEqual({ kind: 'sheet_cut', row: 2001 });
  });
});
