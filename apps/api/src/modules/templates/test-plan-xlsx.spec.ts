import { describe, expect, it } from '@jest/globals';
import JSZip from 'jszip';
import { ExcelJS, type Cell, type ReportData, type ReportTopic, type Worksheet } from '@tmt/excel';
import {
  DEFAULT_DEVICE_TABLE_COLORS,
  DEFAULT_PRINT_SETUP,
  type DeviceLibrary,
  type DeviceTable,
  type PrintSetup,
} from '@tmt/shared';
import { testPlanWorkbook } from './test-plan-xlsx.js';

const topic = (over: Partial<ReportTopic> = {}): ReportTopic =>
  ({
    no: '1',
    topic: 'Unit operation test',
    topicAll: 'Unit operation test',
    subNo: '1.1',
    subTopic: 'Start and stop',
    purpose: 'Check start',
    category: 'Function',
    method: '',
    criteria: '',
    devices: 'typed text',
    pic: 'TEAM',
    result: 'PASS',
    docNo: 'DOC-1',
    remark: '',
    runs: 1,
    environment: 'Lab',
    ...over,
  }) as ReportTopic;

const data = (topics: ReportTopic[]): ReportData =>
  ({
    today: '2026-11-26',
    project: { name: 'Demo', key: 'DEMO' },
    release: { name: 'R1' },
    plan: { docNo: 'PLAN-1', title: 'Step 1', reviewStatus: 'Draft' },
    topics,
  }) as unknown as ReportData;

const table: DeviceTable = {
  columns: [
    { label: 'Unit', typeId: null },
    { label: 'Model', typeId: null },
    { label: 'Version', typeId: null },
  ],
  rows: [
    ['ACU-01', 'Model A', 'v1.0'],
    ['ACU-01', 'Model A', 'v1.1'],
    ['ACU-02', 'Model B', 'v1.0'],
  ],
};

async function load(buffer: Buffer): Promise<Worksheet> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buffer as never);
  return wb.getWorksheet('TestPlan')!;
}

const find = (ws: Worksheet, text: string) => {
  let hit: Cell | undefined;
  ws.eachRow((row) => row.eachCell((c) => (c.value === text ? (hit ??= c) : undefined)));
  return hit;
};

describe('test plan workbook, Device under test', () => {
  it('writes the table as real cells with sub-columns and vertical merges', async () => {
    const ws = await load(await testPlanWorkbook(data([topic()]), undefined, { tables: [table] }));
    const unit = find(ws, 'Unit')!;
    expect(unit).toBeDefined();
    const first = find(ws, 'ACU-01')!;
    expect(first.row).toBe(Number(unit.row) + 1);
    expect(first.col).toBe(unit.col);
    // The repeated unit is one merged cell over two rows; the model too.
    expect(first.isMerged).toBe(true);
    expect(ws.getCell(Number(first.row) + 1, Number(first.col)).master.address).toBe(first.address);
    expect(find(ws, 'v1.1')!.isMerged).toBe(false);
    expect(find(ws, 'ACU-02')!.isMerged).toBe(false);
    // The Device under test header covers every sub-column.
    const head = find(ws, 'Device under test')!;
    expect(ws.getCell(Number(head.row), Number(head.col) + 2).master.address).toBe(head.address);
  });

  it('keeps the other columns merged over every row of the table', async () => {
    const ws = await load(await testPlanWorkbook(data([topic()]), undefined, { tables: [table] }));
    const pic = find(ws, 'TEAM')!;
    expect(ws.getCell(Number(pic.row) + 2, Number(pic.col)).master.address).toBe(pic.address);
  });

  it('writes the typed text in one merged cell when a row has no table', async () => {
    const ws = await load(
      await testPlanWorkbook(
        data([topic(), topic({ no: '', subNo: '1.2', devices: 'plain' })]),
        undefined,
        {
          tables: [table, null],
        },
      ),
    );
    const plain = find(ws, 'plain')!;
    expect(plain.isMerged).toBe(true);
    const head = find(ws, 'Device under test')!;
    expect(plain.col).toBe(head.col);
  });

  it('stretches a narrower table over the sub-columns of a wider one', async () => {
    const narrow: DeviceTable = {
      columns: [{ label: 'Unit', typeId: null }],
      rows: [['ACU-09']],
    };
    const ws = await load(
      await testPlanWorkbook(data([topic(), topic({ no: '', subNo: '1.2' })]), undefined, {
        tables: [table, narrow],
      }),
    );
    const cell = find(ws, 'ACU-09')!;
    expect(cell.isMerged).toBe(true);
    expect(ws.getCell(Number(cell.row), Number(cell.col) + 2).master.address).toBe(cell.address);
  });

  it('uses the style: formal grey header, C dark header with a group row, B falls back', async () => {
    const fill = (c: Cell) => (c.fill as { fgColor?: { argb?: string } }).fgColor?.argb;
    const build = async (deviceStyle: PrintSetup['deviceStyle']) =>
      load(
        await testPlanWorkbook(data([topic()]), undefined, {
          tables: [table],
          setup: { ...DEFAULT_PRINT_SETUP, deviceStyle },
        }),
      );
    expect(fill(find(await build('formal'), 'Model')!)).toBe('FFE9ECEF');
    expect(fill(find(await build('C'), 'Model')!)).toBe('FF20385D');
    expect(fill(find(await build('B'), 'Model')!)).toBe('FFE9ECEF');
    expect(fill(find(await build('A'), 'Model')!)).toBe('FFF1F3F5');
  });

  it('maps the page setup: paper, orientation, margins, fit, repeat header, page numbers', async () => {
    const setup: PrintSetup = {
      ...DEFAULT_PRINT_SETUP,
      paper: 'A3',
      orientation: 'portrait',
      margins: 'wide',
      fit: 'width',
    };
    const ws = await load(await testPlanWorkbook(data([topic()]), undefined, { setup }));
    expect(ws.pageSetup.paperSize).toBe(8);
    expect(ws.pageSetup.orientation).toBe('portrait');
    expect(ws.pageSetup.fitToWidth).toBe(1);
    expect(ws.pageSetup.margins?.left).toBeCloseTo(18 / 25.4, 3);
    expect(ws.pageSetup.printTitlesRow).toMatch(/^\d+:\d+$/);
    expect(ws.headerFooter.oddFooter).toContain('&P');
    const off = await load(
      await testPlanWorkbook(data([topic()]), undefined, {
        setup: { ...DEFAULT_PRINT_SETUP, repeatTableHeader: false, pageNumbers: false },
      }),
    );
    expect(off.pageSetup.printTitlesRow).toBeUndefined();
    expect(off.headerFooter.oddFooter).toBeUndefined();
  });

  it('puts page breaks above the chosen rows and each topic', async () => {
    const topics = [
      topic(),
      topic({ no: '', subNo: '1.2' }),
      topic({ no: '2', topic: 'Second', subNo: '2.1' }),
    ];
    const buffer = await testPlanWorkbook(data(topics), undefined, {
      rowIds: [10, 11, 12],
      setup: { ...DEFAULT_PRINT_SETUP, breaks: [11], breakPerTopic: true },
    });
    // ExcelJS does not read page breaks back, so look at the sheet's XML.
    const xml = await (
      await JSZip.loadAsync(buffer)
    )
      .file('xl/worksheets/sheet1.xml')!
      .async('string');
    const ids = [...xml.matchAll(/<rowBreaks[^>]*>(.*?)<\/rowBreaks>/gs)][0]?.[1] ?? '';
    expect([...ids.matchAll(/<brk id="(\d+)"/g)].length).toBe(2);
  });

  it('puts the sign boxes under the table when they are set to last', async () => {
    const first = await load(await testPlanWorkbook(data([topic()])));
    const last = await load(
      await testPlanWorkbook(data([topic()]), undefined, {
        setup: { ...DEFAULT_PRINT_SETUP, signBoxes: 'last' },
      }),
    );
    expect(Number(find(first, 'Approve')!.row)).toBeLessThan(Number(find(first, 'No.')!.row));
    expect(Number(find(last, 'Approve')!.row)).toBeGreaterThan(Number(find(last, 'No.')!.row));
  });

  it('keeps a row that is not tested in this step short, with no pictures', async () => {
    const long = 'A long purpose text. '.repeat(60);
    const tested = await load(await testPlanWorkbook(data([topic({ purpose: long })])));
    const skipped = await load(
      await testPlanWorkbook(data([topic({ purpose: long, notTested: 'Not tested' })])),
    );
    const heightOf = (ws: Worksheet) => ws.getRow(Number(find(ws, 'Start and stop')!.row)).height!;
    expect(heightOf(tested)).toBeGreaterThan(100);
    expect(heightOf(skipped)).toBeLessThanOrEqual(48);
  });

  it('says so when the plan has no rows', async () => {
    const ws = await load(await testPlanWorkbook(data([])));
    expect(find(ws, 'The plan has no test runs yet.')).toBeDefined();
  });

  it("uses the project colours in styles A and C, and a type's own header colour", async () => {
    const colors = {
      ...DEFAULT_DEVICE_TABLE_COLORS,
      headerBg: '#112233',
      groupBg: '#334455',
      mergedFill: '#AABBCC',
      stripe: '#EEEEEE',
    };
    const library: DeviceLibrary = {
      types: [{ id: 'm', label: 'Model', color: null, headerColor: '#CC0000' }],
      items: [],
    };
    const typed: DeviceTable = {
      ...table,
      columns: table.columns.map((c) => (c.label === 'Model' ? { ...c, typeId: 'm' } : c)),
    };
    const fill = (c: Cell) => (c.fill as { fgColor?: { argb?: string } }).fgColor?.argb;
    const build = async (deviceStyle: PrintSetup['deviceStyle']) =>
      load(
        await testPlanWorkbook(data([topic()]), undefined, {
          tables: [typed],
          setup: { ...DEFAULT_PRINT_SETUP, deviceStyle },
          colors,
          library,
        }),
      );
    const a = await build('A');
    expect(fill(find(a, 'Unit')!)).toBe('FF112233');
    expect(fill(find(a, 'Model')!)).toBe('FFCC0000'); // the type's own colour wins
    expect(fill(find(a, 'ACU-01')!)).toBe('FFAABBCC'); // merged cell
    expect(fill(find(a, 'v1.1')!)).toBe('FFEEEEEE'); // second row is striped
    expect(fill(find(a, 'v1.0')!)).toBeUndefined();
    const c = await build('C');
    expect(fill(find(c, 'Unit')!)).not.toBe('FF334455'); // column header is a darker shade
    expect(find(c, 'Unit')!.font?.color?.argb).toBe('FFFFFFFF');
    // The formal style ignores every colour.
    const formal = await build('formal');
    expect(fill(find(formal, 'Unit')!)).toBe('FFE9ECEF');
    expect(fill(find(formal, 'ACU-01')!)).toBeUndefined();
  });

  it("shows the type's group name in the group row of style C", async () => {
    const library: DeviceLibrary = {
      types: [{ id: 'u', label: 'Type RA', color: null, group: 'UNIT' }],
      items: [{ id: 'i', typeId: 'u', value: 'ACU-01', parentId: null, note: '' }],
    };
    const grouped: DeviceTable = {
      columns: [{ label: 'Type RA', typeId: 'u' }],
      rows: [['ACU-01']],
    };
    const ws = await load(
      await testPlanWorkbook(data([topic()]), undefined, {
        tables: [grouped],
        setup: { ...DEFAULT_PRINT_SETUP, deviceStyle: 'C' },
        library,
      }),
    );
    expect(find(ws, 'UNIT')).toBeDefined();
  });
});
