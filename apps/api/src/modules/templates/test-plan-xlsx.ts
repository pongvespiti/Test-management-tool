/**
 * Built-in test plan form (used when no template is chosen): the plan's topics and sub-topics,
 * as in the team's test plan — No., Topic, Sub No., Sub topic, Purpose, Test category, Device
 * under test, PIC, Result, Doc No., Remark, report status — with Approve / Check / Make boxes
 * and the review status of the test plan document.
 */
import { ExcelJS, type ReportData } from '@tmt/excel';
import type { Cell } from 'exceljs';

const HEADERS: { label: string; width: number }[] = [
  { label: 'No.', width: 6 },
  { label: 'Topic', width: 20 },
  { label: 'Sub No.', width: 8 },
  { label: 'Sub topic', width: 28 },
  { label: 'Purpose', width: 40 },
  { label: 'Test category', width: 34 },
  { label: 'Device under test', width: 52 },
  { label: 'PIC', width: 18 },
  { label: 'Result', width: 14 },
  { label: 'Doc No.', width: 20 },
  { label: 'Remark', width: 20 },
  { label: 'Report status', width: 12 },
];
const FIRST = 2; // column B, as in the team's form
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

export async function testPlanWorkbook(data: ReportData): Promise<Buffer> {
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
  ['Approve', 'Check', 'Make'].forEach((label, i) => {
    const col = last - 2 + i;
    boxed(ws.getCell(3, col), label, true);
    ws.getCell(3, col).alignment = { horizontal: 'center' };
    ws.mergeCells(4, col, 6, col);
    ws.getCell(4, col).border = BOX;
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
      t.devices,
      t.pic,
      t.result,
      t.docNo,
      t.remark,
      (t.status ?? 'Draft').toUpperCase(),
    ];
    values.forEach((v, j) => boxed(ws.getCell(row, FIRST + j), v, j === 1 || j === 3));
    const result = ws.getCell(row, FIRST + 8);
    result.font = { bold: true, color: { argb: RESULT_COLOR[t.result] ?? 'FF495057' } };
    ws.getRow(row).height = Math.min(
      409,
      Math.max(30, ...values.map((v, j) => lines(String(v), HEADERS[j]!.width) * 14 + 6)),
    );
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
