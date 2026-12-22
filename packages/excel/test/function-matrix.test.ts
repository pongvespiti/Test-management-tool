import { describe, expect, it } from '@jest/globals';
import type { CatalogFunctionRefDTO } from '@tmt/shared';
import { ExcelJS } from '../src/cjs';
import { functionMatrixWorkbook, type FunctionMatrixSheetData } from '../src/export';

const fn = (id: number, name: string, groupName: string, groupOrder: number) =>
  ({ id, name, nameTh: null, groupName, groupOrder, sortOrder: id }) as CatalogFunctionRefDTO;

const ECO = fn(1, 'Eco', 'Comfort', 1);
const SLEEP = fn(2, 'Sleep', 'Comfort', 1);
const SWING = fn(3, 'Swing', 'Air flow', 2);
const NO_FILTERS: FunctionMatrixSheetData['filters'] = {
  q: '',
  markets: [],
  ids: '',
  groupName: null,
  functionQ: '',
  values: [],
  sort: null,
};
const DATA: FunctionMatrixSheetData = {
  models: [
    {
      code: 'ACU**X',
      markets: ['TH', 'VN'],
      marketStatus: 'current',
      specs: [
        { functionId: 1, controlPath: 'app', value: 'read_write' },
        { functionId: 1, controlPath: 'remote', value: 'read_only' },
        { functionId: 3, controlPath: 'app', value: 'not_supported' },
      ],
    },
    { code: 'ACK**D', markets: [], marketStatus: 'new', specs: [] },
  ],
  // Not in their order: the workbook puts them in groups.
  functions: [SWING, ECO, SLEEP],
  allFunctions: [ECO, SLEEP, SWING],
  modelTotal: 5,
  filters: NO_FILTERS,
  path: 'app',
  exportedAt: '2026-12-22 15:00',
};

async function open(data: Partial<FunctionMatrixSheetData> = {}) {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load((await functionMatrixWorkbook({ ...DATA, ...data })) as never);
  const rows = (sheet: string) => {
    const out: string[][] = [];
    wb.getWorksheet(sheet)!.eachRow((r) => out.push((r.values as string[]).slice(1)));
    return out;
  };
  return { wb, rows };
}

describe('functionMatrixWorkbook', () => {
  it('has a sheet per control path with the values in words', async () => {
    const { wb, rows } = await open();
    expect(wb.worksheets.map((w) => w.name)).toEqual(['Via app', 'Via remote', 'Filters']);
    expect(rows('Via app')).toEqual([
      ['Model', 'Markets', 'Market status', 'Comfort', 'Comfort', 'Air flow'],
      ['Model', 'Markets', 'Market status', 'Eco', 'Sleep', 'Swing'],
      ['ACU**X', 'TH, VN', 'Current', 'Read/Write', 'Not known', 'Not supported'],
      ['ACK**D', '', 'New', 'Not known', 'Not known', 'Not known'],
    ]);
    expect(rows('Via remote')[2]!.slice(3)).toEqual(['Read only', 'Not known', 'Not known']);
  });

  it('freezes the header and the first column and joins the cells of a group', async () => {
    const { wb } = await open({ path: 'remote' });
    const ws = wb.getWorksheet('Via app')!;
    expect(ws.views[0]).toMatchObject({ state: 'frozen', xSplit: 1, ySplit: 2 });
    expect(ws.getCell('E1').master.address).toBe('D1');
    expect(ws.getCell('F1').isMerged).toBe(false);
    expect(ws.getCell('A2').master.address).toBe('A1');
    expect(ws.getCell('B3').alignment).toMatchObject({ wrapText: true });
    expect(wb.views[0]).toMatchObject({ activeTab: 1 });
  });

  it('writes text that looks like a formula as text', async () => {
    const formula = '=HYPERLINK("http://x","y")';
    const { wb } = await open({
      functions: [fn(1, formula, '=1+1', 1)],
      models: [{ ...DATA.models[0]!, code: '+ACU**X' }],
      filters: { ...NO_FILTERS, q: '@SUM(A1)' },
    });
    const app = wb.getWorksheet('Via app')!;
    for (const [cell, text] of [
      [app.getCell('D1'), '=1+1'],
      [app.getCell('D2'), formula],
      [app.getCell('A3'), '+ACU**X'],
      [wb.getWorksheet('Filters')!.getCell('B2'), '@SUM(A1)'],
    ] as const)
      expect([cell.type, cell.value]).toEqual([ExcelJS.ValueType.String, text]);
  });

  it('says which filters were used', async () => {
    const none = await open();
    expect(none.rows('Filters')).toEqual([
      ['Filter', 'Used'],
      ['Model or class code', 'All'],
      ['Market', 'All'],
      ['SW/EEPROM ID', 'All'],
      ['Function group', 'All'],
      ['Function name', 'All'],
      ['Value', 'All'],
      ['Order of models', 'Model code'],
      ['Models', '2 of 5'],
      ['Functions', '3 of 3'],
      ['Exported', '2026-12-22 15:00'],
    ]);
    const { rows } = await open({
      functions: [SWING],
      filters: {
        q: 'acu',
        markets: ['TH', 'VN'],
        ids: 'SW-4120',
        groupName: 'Air flow',
        functionQ: 'sw',
        values: [
          { functionId: 1, controlPath: 'remote', values: ['read_only', 'unknown'] },
          { functionId: 9, controlPath: 'app', values: ['unknown'] },
        ],
        sort: { functionId: 2, controlPath: 'app', dir: 'desc' },
      },
    });
    expect(rows('Filters').slice(1)).toEqual([
      ['Model or class code', 'acu'],
      ['Market', 'TH or VN'],
      ['SW/EEPROM ID', 'SW-4120'],
      ['Function group', 'Air flow'],
      ['Function name', 'sw'],
      ['Value', 'Comfort › Eco, via remote: Read only or Not known'],
      ['Value', 'A function no longer in use, via app: Not known'],
      ['Order of models', 'Comfort › Sleep, via app: Not known first'],
      ['Models', '2 of 5'],
      ['Functions', '1 of 3'],
      ['Exported', '2026-12-22 15:00'],
      ['Note', 'Each value is about all classes of the model.'],
    ]);
  });

  it('is a valid file when nothing matches', async () => {
    const { rows } = await open({ models: [], functions: [] });
    const titles = ['Model', 'Markets', 'Market status'];
    expect(rows('Via app')).toEqual([titles, titles]);
    expect(rows('Filters')).toContainEqual(['Models', '0 of 5']);
  });
});
