/**
 * Built-in test plan form (used when no template is chosen): the plan's topics and sub-topics,
 * as in the team's test plan — No., Topic, Sub No., Sub topic, Purpose, Test category, Device
 * under test, PIC, Result, Doc No., Remark, report status — with Approve / Check / Make boxes
 * and the review status of the test plan document.
 */
import { ExcelJS, type ReportData } from '@tmt/excel';
import {
  DEFAULT_PRINT_SETUP,
  EMPTY_LIBRARY,
  PRINT_MARGIN_MM,
  type DeviceLibrary,
  type DeviceTable,
  type DeviceTableColors,
  type PrintSetup,
} from '@tmt/shared';
import type { Cell, Worksheet } from 'exceljs';
import { deviceColumnWidths, writeDeviceTable, xlsxStyleOf } from './device-table-xlsx.js';
import { NO_SIGNATURES, placeSignature, type SignBoxes } from './sign-boxes.js';

type Header = { label: string; width: number };
/** Columns left of the Device under test block, then the block (one or more sub-columns), then the rest. */
const BEFORE: Header[] = [
  { label: 'No.', width: 6 },
  { label: 'Topic', width: 20 },
  { label: 'Sub No.', width: 8 },
  { label: 'Sub topic', width: 28 },
  { label: 'Purpose', width: 40 },
  { label: 'Test category', width: 34 },
  { label: 'Test environment', width: 40 },
];
const DEVICE_LABEL = 'Device under test';
const AFTER: Header[] = [
  { label: 'PIC', width: 18 },
  { label: 'Result', width: 14 },
  { label: 'Doc No.', width: 20 },
  { label: 'Remark', width: 20 },
  { label: 'Report status', width: 12 },
];
const FIRST = 2; // column B, as in the team's form
const ENV_COL = BEFORE.length - 1;
const DEVICE_COL = BEFORE.length;
const PAPER_SIZE = { A4: 9, A3: 8 } as const;
const MM_PER_INCH = 25.4;
const GREY = 'FFD9D9D9';
/** Row heights (points) of a row marked "Not tested in this step": as short as on the team's form. */
const NOT_TESTED_ROW_HEIGHT = 48;
const NOT_TESTED_SUB_ROW_HEIGHT = 20;
const EMU = 9525;

/** Pixel size of a PNG or JPEG (null when unknown), to place pictures without stretching them. */
export function imageSize(buf: Buffer): { width: number; height: number } | null {
  if (buf.length > 24 && buf.readUInt32BE(0) === 0x89504e47) {
    return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
  }
  if (buf.length > 4 && buf[0] === 0xff && buf[1] === 0xd8) {
    let i = 2;
    while (i + 9 < buf.length) {
      if (buf[i] !== 0xff) return null;
      const marker = buf[i + 1]!;
      const len = buf.readUInt16BE(i + 2);
      if (
        marker >= 0xc0 &&
        marker <= 0xcf &&
        marker !== 0xc4 &&
        marker !== 0xc8 &&
        marker !== 0xcc
      ) {
        return { height: buf.readUInt16BE(i + 5), width: buf.readUInt16BE(i + 7) };
      }
      i += 2 + len;
    }
  }
  return null;
}
const BORDER = { style: 'thin' as const, color: { argb: 'FF8C8C8C' } };
const BOX = { top: BORDER, left: BORDER, bottom: BORDER, right: BORDER };
const RESULT_COLOR: Record<string, string> = {
  PASS: 'FF2B8A3E',
  'NOT PASS': 'FFC92A2A',
  'IN PROGRESS': 'FFE67700',
};

function boxed(cell: Cell, value: string | number, bold = false): void {
  cell.value = value;
  cell.border = BOX;
  cell.alignment = { vertical: 'top', wrapText: true };
  if (bold) cell.font = { bold: true };
}

function lines(text: string, width: number): number {
  return text
    .split('\n')
    .reduce((n, l) => n + Math.max(1, Math.ceil(l.length / Math.max(8, width * 1.1))), 0);
}

export interface PlanWorkbookOptions {
  /** Device under test table of every topic row (same order as `data.topics`); null = text. */
  tables?: (DeviceTable | null)[];
  /** Test plan row id of every topic row, to place the manual page breaks. */
  rowIds?: number[];
  setup?: PrintSetup;
  library?: DeviceLibrary;
  /** Project table colours for the styles A and C. */
  colors?: DeviceTableColors;
}

export async function testPlanWorkbook(
  data: ReportData,
  signs: SignBoxes = NO_SIGNATURES,
  options: PlanWorkbookOptions = {},
): Promise<Buffer> {
  const setup = options.setup ?? DEFAULT_PRINT_SETUP;
  const library = options.library ?? EMPTY_LIBRARY;
  const topics = data.topics ?? [];
  const tables = topics.map((_, i) => options.tables?.[i] ?? null);
  const deviceWidths = deviceColumnWidths(tables);
  const sub = deviceWidths.length;
  const style = xlsxStyleOf(setup.deviceStyle);
  const deviceTotal = deviceWidths.reduce((a, b) => a + b, 0);
  const AFTER_COL = DEVICE_COL + sub; // offset of the first column after the device block
  const RESULT_COL = AFTER_COL + 1;
  const headers: Header[] = [
    ...BEFORE,
    ...deviceWidths.map((width, i) => ({ label: i === 0 ? DEVICE_LABEL : '', width })),
    ...AFTER,
  ];
  const colAt = (offset: number) => FIRST + offset;

  const wb = new ExcelJS.Workbook();
  wb.creator = 'TMT';
  const ws = wb.addWorksheet('TestPlan');
  ws.views = [{ showGridLines: false }];
  ws.getColumn(1).width = 2;
  headers.forEach((h, i) => (ws.getColumn(colAt(i)).width = h.width));
  const last = colAt(headers.length - 1);

  const title = ws.getCell(1, FIRST);
  title.value = `Test plan for ${data.project.name}${data.release ? ` ${data.release.name}` : ''}`;
  title.font = { bold: true, size: 14, underline: true };
  const subtitle = ws.getCell(2, FIRST);
  subtitle.value = `${data.plan.docNo ? `${data.plan.docNo} · ` : ''}${data.plan.title}`;
  subtitle.font = { color: { argb: 'FF5C6670' } };
  const approved = data.plan.reviewStatus === 'Approved';
  const status = ws.getCell(3, FIRST);
  status.value = approved
    ? `Status: APPROVED · ${data.plan.approvedBy ?? ''}${data.plan.approvedAt ? ` · ${data.plan.approvedAt}` : ''}`
    : 'Status: DRAFT';
  status.font = { bold: true, color: { argb: approved ? 'FF2B8A3E' : 'FF868E96' } };

  // Approve / Check / Make, right-aligned like the controlled form: the label on row `top`, the
  // signature picture on the two rows below it, "name · date" under that.
  const placeBoxes = (top: number) => {
    ws.getRow(top + 1).height = 24;
    ws.getRow(top + 2).height = 24;
    (['approve', 'check', 'make'] as const).forEach((key, i) => {
      const col = last - 2 + i;
      boxed(ws.getCell(top, col), ['Approve', 'Check', 'Make'][i]!, true);
      ws.getCell(top, col).alignment = { horizontal: 'center' };
      ws.mergeCells(top + 1, col, top + 2, col);
      ws.getCell(top + 1, col).border = BOX;
      ws.getCell(top + 3, col).border = BOX;
      placeSignature(wb, ws, signs[key], {
        row: top + 1,
        col,
        dateRow: top + 3,
        widthPx: headers[col - FIRST]!.width * 7,
        heightPx: 64,
      });
    });
  };
  if (setup.signBoxes !== 'last') placeBoxes(3);

  const head = setup.signBoxes === 'last' ? 5 : 8;
  const headerCell = (offset: number, value: string) => {
    const c = ws.getCell(head, colAt(offset));
    boxed(c, value, true);
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD9D9D9' } };
    c.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
  };
  headers.forEach((h, i) => headerCell(i, h.label));
  if (sub > 1) ws.mergeCells(head, colAt(DEVICE_COL), head, colAt(DEVICE_COL + sub - 1));
  ws.getRow(head).height = 22;

  /** Puts the pictures under a cell's text (offsets in EMU: 9525 per pixel); returns the bottom in px. */
  const addPictures = (
    list: NonNullable<NonNullable<(typeof topics)[number]['pictures']>['device']>,
    offset: number,
    row: number,
    from: number,
    cellWidth: number,
  ): number => {
    const maxWidth = cellWidth * 7 - 10;
    let top = from;
    for (const p of list) {
      const size = imageSize(p.buffer) ?? { width: maxWidth, height: 120 };
      const scale = Math.min(1, maxWidth / size.width, 220 / size.height);
      const width = Math.max(1, Math.round(size.width * scale));
      const height = Math.max(1, Math.round(size.height * scale));
      const id = wb.addImage({ buffer: p.buffer as never, extension: p.extension as 'png' });
      ws.addImage(id, {
        tl: {
          nativeCol: colAt(offset) - 1,
          nativeColOff: 4 * EMU,
          nativeRow: row - 1,
          nativeRowOff: top * EMU,
        } as never,
        ext: { width, height },
        editAs: 'oneCell',
      });
      top += height + 6;
    }
    return top;
  };
  const textBelow = (value: string, width: number) =>
    value.trim() ? lines(value, width) * 18 + 4 : 4;

  let row = head + 1;
  let topicStart = row;
  const starts: number[] = [];
  topics.forEach((t, i) => {
    const table = tables[i];
    const before: (string | number)[] = [
      t.no,
      t.topic,
      t.subNo,
      t.subTopic,
      t.purpose,
      t.category,
      t.environment ?? '',
    ];
    const after: (string | number)[] = [
      t.pic,
      t.result,
      t.docNo,
      t.remark,
      (t.status ?? 'Draft').toUpperCase(),
    ];
    const sideHeight = Math.max(
      30,
      ...before.map((v, j) => lines(String(v), BEFORE[j]!.width) * 14 + 6),
      ...after.map((v, j) => lines(String(v), AFTER[j]!.width) * 14 + 6),
    );
    // Not tested in this step: a short grey row, no pictures (as on the team's form).
    const notTested = !!t.notTested;
    const envBottom = addPictures(
      notTested ? [] : (t.pictures?.environment ?? []),
      ENV_COL,
      row,
      textBelow(String(before[ENV_COL]), BEFORE[ENV_COL]!.width),
      BEFORE[ENV_COL]!.width,
    );
    const envHeight =
      !notTested && (t.pictures?.environment?.length ?? 0) > 0 ? envBottom * 0.75 : 0;
    const devicePictures = notTested ? [] : (t.pictures?.device ?? []);

    let used: number;
    let heights: number[];
    if (table) {
      const block = writeDeviceTable(
        ws,
        table,
        style,
        library,
        row,
        colAt(DEVICE_COL),
        deviceWidths,
        options.colors,
      );
      heights = [...block.heights];
      used = block.rows;
      if (devicePictures.length > 0) {
        const bottom = addPictures(devicePictures, DEVICE_COL, row + used, 4, deviceTotal);
        if (sub > 1)
          ws.mergeCells(row + used, colAt(DEVICE_COL), row + used, colAt(DEVICE_COL + sub - 1));
        for (let j = 0; j < sub; j++) ws.getCell(row + used, colAt(DEVICE_COL + j)).border = BOX;
        heights.push(Math.max(24, bottom * 0.75));
        used += 1;
      }
      const need = Math.max(sideHeight, envHeight);
      const have = heights.reduce((a, b) => a + b, 0);
      if (have < need) heights = heights.map((h) => h + (need - have) / heights.length);
    } else {
      const text = String(t.devices ?? '');
      const cell = ws.getCell(row, colAt(DEVICE_COL));
      if (sub > 1) ws.mergeCells(row, colAt(DEVICE_COL), row, colAt(DEVICE_COL + sub - 1));
      boxed(cell, text);
      for (let j = 0; j < sub; j++) ws.getCell(row, colAt(DEVICE_COL + j)).border = BOX;
      const bottom = addPictures(
        devicePictures,
        DEVICE_COL,
        row,
        textBelow(text, deviceTotal),
        deviceTotal,
      );
      heights = [
        Math.max(
          sideHeight,
          lines(text, deviceTotal) * 14 + 6,
          envHeight,
          devicePictures.length > 0 ? bottom * 0.75 : 0,
        ),
      ];
      used = 1;
    }
    const rowCap = notTested
      ? used === 1
        ? NOT_TESTED_ROW_HEIGHT
        : NOT_TESTED_SUB_ROW_HEIGHT
      : 409;
    heights.forEach((h, j) => (ws.getRow(row + j).height = Math.min(rowCap, h)));

    const side = (offset: number, value: string | number, bold: boolean) => {
      const col = colAt(offset);
      // No. and Topic are merged over the whole topic below, not per row.
      if (used > 1 && offset > 1) ws.mergeCells(row, col, row + used - 1, col);
      boxed(ws.getCell(row, col), value, bold);
      for (let r = row; r < row + used; r++) {
        ws.getCell(r, col).border = BOX;
        // Not tested in this step: grey, as on the team's form (No. and Topic keep their look).
        if (notTested && offset >= 2)
          ws.getCell(r, col).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: GREY } };
      }
    };
    before.forEach((v, j) => side(j, v, j === 1 || j === 3));
    after.forEach((v, j) => side(AFTER_COL + j, v, false));
    ws.getCell(row, colAt(RESULT_COL)).font = {
      bold: true,
      color: { argb: RESULT_COLOR[t.result] ?? 'FF495057' },
    };
    if (notTested)
      for (let j = 0; j < sub; j++)
        for (let r = row; r < row + used; r++)
          if (!table || r === row + used - 1 || !ws.getCell(r, colAt(DEVICE_COL + j)).fill)
            ws.getCell(r, colAt(DEVICE_COL + j)).fill = {
              type: 'pattern',
              pattern: 'solid',
              fgColor: { argb: GREY },
            };

    starts.push(row);
    const rowEnd = row + used - 1;
    // No. and Topic span the rows of their topic.
    const next = topics[i + 1];
    if (!next || next.no !== '') {
      if (rowEnd > topicStart) {
        ws.mergeCells(topicStart, FIRST, rowEnd, FIRST);
        ws.mergeCells(topicStart, FIRST + 1, rowEnd, FIRST + 1);
        for (let r = topicStart; r <= rowEnd; r++) {
          ws.getCell(r, FIRST).border = BOX;
          ws.getCell(r, FIRST + 1).border = BOX;
        }
      }
      topicStart = rowEnd + 1;
    }
    row += used;
  });
  if (topics.length === 0) {
    ws.getCell(row, FIRST).value = 'The plan has no test runs yet.';
  }
  if (setup.signBoxes === 'last') placeBoxes(row + 1);

  // Manual page breaks (a row of the plan, or each topic) go above the row they start.
  topics.forEach((t, i) => {
    const id = options.rowIds?.[i];
    const manual = id !== undefined && setup.breaks.includes(id);
    const perTopic = setup.breakPerTopic && t.no !== '' && i > 0;
    if ((manual || perTopic) && starts[i]! > head + 1) ws.getRow(starts[i]! - 1).addPageBreak();
  });

  const margin = PRINT_MARGIN_MM[setup.margins] / MM_PER_INCH;
  ws.pageSetup = {
    ...ws.pageSetup,
    paperSize: PAPER_SIZE[setup.paper] as Worksheet['pageSetup']['paperSize'],
    orientation: setup.orientation,
    margins: {
      left: margin,
      right: margin,
      top: margin,
      bottom: margin,
      header: 0.15,
      footer: 0.15,
    },
    fitToPage: setup.fit === 'width',
    fitToWidth: 1,
    fitToHeight: 0,
    scale: 100,
    ...(setup.repeatTableHeader ? { printTitlesRow: `${head}:${head}` } : {}),
  };
  const everyPage = `${data.plan.docNo ? `${data.plan.docNo} · ` : ''}${data.plan.title}`;
  ws.headerFooter = {
    ...(setup.pageHeader === 'every' ? { oddHeader: `&L&8${everyPage.replace(/&/g, '&&')}` } : {}),
    ...(setup.pageNumbers ? { oddFooter: '&R&8Page &P / &N' } : {}),
  };
  return Buffer.from(await wb.xlsx.writeBuffer());
}
