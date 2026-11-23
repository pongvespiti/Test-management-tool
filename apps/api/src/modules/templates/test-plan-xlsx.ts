/**
 * Built-in test plan form (used when no template is chosen): the plan's topics and sub-topics,
 * as in the team's test plan — No., Topic, Sub No., Sub topic, Purpose, Test category, Device
 * under test, PIC, Result, Doc No., Remark, report status — with Approve / Check / Make boxes
 * and the review status of the test plan document.
 */
import { ExcelJS, type ReportData } from '@tmt/excel';
import type { Cell } from 'exceljs';
import { NO_SIGNATURES, placeSignature, type SignBoxes } from './sign-boxes.js';

const HEADERS: { label: string; width: number }[] = [
  { label: 'No.', width: 6 },
  { label: 'Topic', width: 20 },
  { label: 'Sub No.', width: 8 },
  { label: 'Sub topic', width: 28 },
  { label: 'Purpose', width: 40 },
  { label: 'Test category', width: 34 },
  { label: 'Test environment', width: 40 },
  { label: 'Device under test', width: 52 },
  { label: 'PIC', width: 18 },
  { label: 'Result', width: 14 },
  { label: 'Doc No.', width: 20 },
  { label: 'Remark', width: 20 },
  { label: 'Report status', width: 12 },
];
const FIRST = 2; // column B, as in the team's form
const ENV_COL = 6;
const DEVICE_COL = 7;
const RESULT_COL = 9;
const GREY = 'FFD9D9D9';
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

export async function testPlanWorkbook(
  data: ReportData,
  signs: SignBoxes = NO_SIGNATURES,
): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'TMT';
  const ws = wb.addWorksheet('TestPlan');
  ws.views = [{ showGridLines: false }];
  ws.getColumn(1).width = 2;
  HEADERS.forEach((h, i) => (ws.getColumn(FIRST + i).width = h.width));
  const last = FIRST + HEADERS.length - 1;

  const title = ws.getCell(1, FIRST);
  title.value = `Test plan for ${data.project.name}${data.release ? ` ${data.release.name}` : ''}`;
  title.font = { bold: true, size: 14, underline: true };
  const sub = ws.getCell(2, FIRST);
  sub.value = `${data.plan.docNo ? `${data.plan.docNo} · ` : ''}${data.plan.title}`;
  sub.font = { color: { argb: 'FF5C6670' } };
  const approved = data.plan.reviewStatus === 'Approved';
  const status = ws.getCell(3, FIRST);
  status.value = approved
    ? `Status: APPROVED · ${data.plan.approvedBy ?? ''}${data.plan.approvedAt ? ` · ${data.plan.approvedAt}` : ''}`
    : 'Status: DRAFT';
  status.font = { bold: true, color: { argb: approved ? 'FF2B8A3E' : 'FF868E96' } };

  // Approve / Check / Make, right-aligned like the controlled form.
  // Signature picture in rows 4–5, "name · date" in row 6.
  ws.getRow(4).height = 24;
  ws.getRow(5).height = 24;
  (['approve', 'check', 'make'] as const).forEach((key, i) => {
    const col = last - 2 + i;
    boxed(ws.getCell(3, col), ['Approve', 'Check', 'Make'][i]!, true);
    ws.getCell(3, col).alignment = { horizontal: 'center' };
    ws.mergeCells(4, col, 5, col);
    ws.getCell(4, col).border = BOX;
    ws.getCell(6, col).border = BOX;
    placeSignature(wb, ws, signs[key], {
      row: 4,
      col,
      dateRow: 6,
      widthPx: HEADERS[col - FIRST]!.width * 7,
      heightPx: 64,
    });
  });

  const head = 8;
  HEADERS.forEach((h, i) => {
    const c = ws.getCell(head, FIRST + i);
    boxed(c, h.label, true);
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD9D9D9' } };
    c.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
  });
  ws.getRow(head).height = 22;

  let row = head + 1;
  let topicStart = row;
  const topics = data.topics ?? [];
  topics.forEach((t, i) => {
    const values: (string | number)[] = [
      t.no,
      t.topic,
      t.subNo,
      t.subTopic,
      t.purpose,
      t.category,
      t.environment ?? '',
      t.devices,
      t.pic,
      t.result,
      t.docNo,
      t.remark,
      (t.status ?? 'Draft').toUpperCase(),
    ];
    values.forEach((v, j) => boxed(ws.getCell(row, FIRST + j), v, j === 1 || j === 3));
    const result = ws.getCell(row, FIRST + RESULT_COL);
    result.font = { bold: true, color: { argb: RESULT_COLOR[t.result] ?? 'FF495057' } };
    // Not tested in this step: grey, as on the team's form (No. and Topic keep their look).
    if (t.notTested) {
      for (let j = 2; j < values.length; j++) {
        ws.getCell(row, FIRST + j).fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: GREY },
        };
      }
    }
    const textHeight = Math.max(
      30,
      ...values.map((v, j) => lines(String(v), HEADERS[j]!.width) * 14 + 6),
    );
    // Pictures go under the text of their cell (offsets in EMU: 9525 per pixel).
    let pictureBottom = 0;
    for (const [slot, col] of [
      ['environment', ENV_COL],
      ['device', DEVICE_COL],
    ] as const) {
      const maxWidth = HEADERS[col]!.width * 7 - 10;
      let top = String(values[col]).trim()
        ? lines(String(values[col]), HEADERS[col]!.width) * 18 + 4
        : 4;
      for (const p of t.pictures?.[slot] ?? []) {
        const size = imageSize(p.buffer) ?? { width: maxWidth, height: 120 };
        const scale = Math.min(1, maxWidth / size.width, 220 / size.height);
        const width = Math.max(1, Math.round(size.width * scale));
        const height = Math.max(1, Math.round(size.height * scale));
        const id = wb.addImage({ buffer: p.buffer as never, extension: p.extension as 'png' });
        ws.addImage(id, {
          tl: {
            nativeCol: FIRST + col - 1,
            nativeColOff: 4 * EMU,
            nativeRow: row - 1,
            nativeRowOff: top * EMU,
          } as never,
          ext: { width, height },
          editAs: 'oneCell',
        });
        top += height + 6;
        pictureBottom = Math.max(pictureBottom, top);
      }
    }
    // Row heights are in points (0.75 per pixel), at most 409.
    ws.getRow(row).height = Math.min(409, Math.max(textHeight, pictureBottom * 0.75));
    // No. and Topic span the rows of their topic.
    const next = topics[i + 1];
    if (!next || next.no !== '') {
      if (row > topicStart) {
        ws.mergeCells(topicStart, FIRST, row, FIRST);
        ws.mergeCells(topicStart, FIRST + 1, row, FIRST + 1);
      }
      topicStart = row + 1;
    }
    row += 1;
  });
  if (topics.length === 0) {
    ws.getCell(row, FIRST).value = 'The plan has no test runs yet.';
  }
  ws.pageSetup = {
    ...ws.pageSetup,
    paperSize: 9,
    orientation: 'landscape',
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: 0,
    printTitlesRow: `${head}:${head}`,
  };
  return Buffer.from(await wb.xlsx.writeBuffer());
}
