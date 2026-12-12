/**
 * Excel version of the topic summary report, laid out like the team's "Test Summary Report"
 * sheet: title and sign-off boxes, project block, 1. Test overview, 2. Overall result (live
 * formulas over the tables below), one table per group (A, B, C …) and 3. Remarks. A reference
 * sheet repeats the tables for the plan of an earlier step when one is chosen.
 */
import { NO_SIGNATURES, placeSignature, type SignBoxes } from '../templates/sign-boxes.js';
import { ExcelJS } from '@tmt/excel';
import {
  TOPIC_JUDGEMENT_LABELS,
  type MatrixCell,
  type TopicSummaryDTO,
  type TopicSummaryPartDTO,
} from '@tmt/shared';
import type { Cell, CellFormulaValue, CellValue, Worksheet } from 'exceljs';
import { dateInZone } from './report-time.js';

/** Wording of a function cell; the overall formulas count these words. */
export const TOPIC_CELL_WORDS: Record<MatrixCell, string> = {
  pass: 'Pass',
  pass_cond: 'Pass with condition',
  ng: 'NG',
  blocked: 'Blocked',
  in_progress: 'In progress',
  untested: 'Untested',
  na: 'N/A',
  nt: 'N/T',
};

const CELL_FILL: Record<MatrixCell, string> = {
  pass: 'FFC6EFCE',
  pass_cond: 'FFFFF2CC',
  ng: 'FFFFC7CE',
  blocked: 'FFF8CBAD',
  in_progress: 'FFFFEB9C',
  untested: 'FFFFEB9C',
  na: 'FFEDEDED',
  nt: 'FFE7E6E6',
};

const LEGEND: [MatrixCell, string][] = [
  ['pass', 'Function works as expected'],
  ['ng', 'Function does not work as expected (defect)'],
  ['na', 'Function not available on this product / mode'],
  ['nt', 'Not tested (out of scope)'],
  ['blocked', 'Could not be tested (blocked)'],
  ['in_progress', 'Testing not finished'],
];

const TITLE_FILL = 'FF1F4E79';
const BAR_FILL = 'FF2F5597';
const HEADER_FILL = 'FFDDEBF7';
const LABEL_FILL = 'FFF2F2F2';
const BORDER = { style: 'thin' as const, color: { argb: 'FFBFBFBF' } };
const BOX = { top: BORDER, left: BORDER, bottom: BORDER, right: BORDER };
const FIRST = 2; // column B, as in the team's sheet
/** Columns of the overall result table, from column B. */
const OVERALL_HEADERS = [
  'Configs',
  'Checkpoints',
  'Pass',
  'NG',
  'N/A',
  'N/T',
  'Pass rate',
  'Judgement',
];
const GROUP_SPAN = 4; // "Test group" spans B:E
const MIN_WIDTH = GROUP_SPAN + OVERALL_HEADERS.length + 3;

function fill(cell: Cell, argb: string): void {
  cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb } };
}

function colName(col: number): string {
  let n = col;
  let s = '';
  while (n > 0) {
    const r = (n - 1) % 26;
    s = String.fromCharCode(65 + r) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

function addr(col: number, row: number): string {
  return `${colName(col)}${row}`;
}

/** Number of columns (from B) the widest table needs. */
function widthOf(parts: readonly TopicSummaryPartDTO[]): number {
  let w = MIN_WIDTH;
  for (const p of parts) {
    const hasBuild = p.builds.length > 0;
    for (const g of p.groups) {
      w = Math.max(w, 1 + g.envLabels.length + (hasBuild ? 1 : 0) + g.columns.length + 1);
    }
  }
  return w;
}

/** Rough height of wrapped text in a merged area (Excel does not grow merged rows itself). */
function textHeight(text: string, charsPerLine: number): number {
  const lines = text
    .split('\n')
    .reduce((n, line) => n + Math.max(1, Math.ceil(line.length / Math.max(20, charsPerLine))), 0);
  return Math.max(18, lines * 15 + 4);
}

function bar(ws: Worksheet, row: number, width: number, text: string): void {
  ws.mergeCells(row, FIRST, row, FIRST + width - 1);
  const c = ws.getCell(row, FIRST);
  c.value = text;
  c.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  fill(c, BAR_FILL);
  ws.getRow(row).height = 20;
}

function boxed(
  cell: Cell,
  value: CellValue,
  opts: { bold?: boolean; fillArgb?: string } = {},
): void {
  cell.value = value;
  cell.border = BOX;
  cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
  if (opts.bold) cell.font = { bold: true };
  if (opts.fillArgb) fill(cell, opts.fillArgb);
}

function mergeBoxed(
  ws: Worksheet,
  row: number,
  from: number,
  to: number,
  value: CellValue,
  bold = false,
  argb?: string,
): void {
  if (to > from) ws.mergeCells(row, from, row, to);
  for (let c = from; c <= to; c++) ws.getCell(row, c).border = BOX;
  const cell = ws.getCell(row, from);
  cell.value = value;
  cell.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true };
  if (bold) cell.font = { bold: true };
  if (argb) fill(cell, argb);
}

interface GroupRange {
  label: string;
  firstRow: number;
  lastRow: number;
  firstCol: number;
  lastCol: number;
}

/** Writes one row of the overall table: formulas over a group's function cells, with results. */
function overallRow(
  ws: Worksheet,
  row: number,
  label: string,
  range: GroupRange | null,
  totals: TopicSummaryPartDTO['totals'],
  sumRows?: [number, number],
): void {
  mergeBoxed(ws, row, FIRST, FIRST + GROUP_SPAN - 1, label, !range, range ? undefined : LABEL_FILL);
  const col = (i: number) => FIRST + GROUP_SPAN + i;
  const at = (i: number) => addr(col(i), row);
  const cells = range
    ? `${addr(range.firstCol, range.firstRow)}:${addr(range.lastCol, range.lastRow)}`
    : null;
  const count = (word: string) => `COUNTIF(${cells},"${word}")`;
  const sum = (i: number) => `SUM(${addr(col(i), sumRows![0])}:${addr(col(i), sumRows![1])})`;
  const f = (i: number, formula: string, result: number | string | null) => {
    boxed(ws.getCell(row, col(i)), { formula, result: result ?? undefined } as CellFormulaValue, {
      bold: !range,
      fillArgb: range ? undefined : LABEL_FILL,
    });
  };
  if (cells && range) {
    f(0, `COUNTA(${addr(FIRST, range.firstRow)}:${addr(FIRST, range.lastRow)})`, totals.configs);
    f(1, `COUNTA(${cells})`, totals.checkpoints);
    f(2, `${count(TOPIC_CELL_WORDS.pass)}+${count(TOPIC_CELL_WORDS.pass_cond)}`, totals.pass);
    f(3, count('NG'), totals.ng);
    f(4, count('N/A'), totals.na);
    f(5, count('N/T'), totals.nt);
  } else if (sumRows) {
    [totals.configs, totals.checkpoints, totals.pass, totals.ng, totals.na, totals.nt].forEach(
      (v, i) => f(i, sum(i), v),
    );
  } else {
    [totals.configs, totals.checkpoints, totals.pass, totals.ng, totals.na, totals.nt].forEach(
      (v, i) => boxed(ws.getCell(row, col(i)), v, { bold: true, fillArgb: LABEL_FILL }),
    );
  }
  f(6, `IF(${at(2)}+${at(3)}=0,"-",${at(2)}/(${at(2)}+${at(3)}))`, totals.passRate ?? '-');
  ws.getCell(row, col(6)).numFmt = '0.0%';
  f(
    7,
    `IF(${at(3)}>0,"NOT PASS",IF(${at(2)}+${at(4)}+${at(5)}=0,"NOT STARTED",IF(${at(1)}-${at(2)}-${at(3)}-${at(4)}-${at(5)}>0,"IN PROGRESS","PASS")))`,
    TOPIC_JUDGEMENT_LABELS[totals.judgement],
  );
  const j = ws.getCell(row, col(7));
  j.font = {
    bold: true,
    color: {
      argb:
        totals.judgement === 'pass'
          ? 'FF006100'
          : totals.judgement === 'not_pass'
            ? 'FF9C0006'
            : 'FF7F6000',
    },
  };
}

/** Overall table + legend + one table per group; returns the next free row. */
function writePart(
  ws: Worksheet,
  start: number,
  width: number,
  part: TopicSummaryPartDTO,
  heading: string,
): number {
  let row = start;
  bar(ws, row, width, heading);
  row += 2;
  if (part.groups.length === 0) {
    ws.getCell(row, FIRST).value = 'No test runs of this topic in the plan.';
    return row + 2;
  }
  // header of the overall table
  mergeBoxed(ws, row, FIRST, FIRST + GROUP_SPAN - 1, 'Test group', true, HEADER_FILL);
  OVERALL_HEADERS.forEach((h, i) =>
    boxed(ws.getCell(row, FIRST + GROUP_SPAN + i), h, { bold: true, fillArgb: HEADER_FILL }),
  );
  const overallStart = row + 1;
  const totalRow = overallStart + part.groups.length;
  // legend to the right of the table when it fits, else below
  const legendCol = FIRST + GROUP_SPAN + OVERALL_HEADERS.length + 1;
  const legendRight = legendCol + 1 <= FIRST + width - 1;
  const legendStart = legendRight ? row : totalRow + 2;
  const lc = legendRight ? legendCol : FIRST;
  boxed(ws.getCell(legendStart, lc), 'Legend', { bold: true, fillArgb: HEADER_FILL });
  LEGEND.forEach(([cell, text], i) => {
    const r = legendStart + 1 + i;
    boxed(ws.getCell(r, lc), TOPIC_CELL_WORDS[cell], { fillArgb: CELL_FILL[cell] });
    const t = ws.getCell(r, lc + 1);
    t.value = text;
    t.alignment = { vertical: 'middle' };
  });

  // group tables below; remember their ranges for the overall formulas
  row = Math.max(totalRow + 2, legendRight ? row : legendStart + LEGEND.length + 1) + 1;
  const hasBuild = part.builds.length > 0;
  const ranges: GroupRange[] = [];
  for (const g of part.groups) {
    const label = `${g.letter}.  ${g.title}`;
    ws.mergeCells(row, FIRST, row, FIRST + width - 1);
    const t = ws.getCell(row, FIRST);
    t.value = label;
    t.font = { bold: true, size: 12 };
    row += 1;
    const headers = [
      'Ref Test ID',
      ...g.envLabels,
      ...(hasBuild ? ['Build'] : []),
      ...g.columns,
      'Result',
    ];
    headers.forEach((h, i) =>
      boxed(ws.getCell(row, FIRST + i), h, { bold: true, fillArgb: HEADER_FILL }),
    );
    ws.getRow(row).height = 45;
    const firstFn = FIRST + 1 + g.envLabels.length + (hasBuild ? 1 : 0);
    const firstRow = row + 1;
    for (const r of g.rows) {
      row += 1;
      const values: (string | null)[] = [r.run.code, ...r.env, ...(hasBuild ? [r.build] : [])];
      values.forEach((v, i) => boxed(ws.getCell(row, FIRST + i), v ?? '', { bold: i === 0 }));
      r.cells.forEach((cell, i) => {
        const c = ws.getCell(row, firstFn + i);
        boxed(c, cell ? TOPIC_CELL_WORDS[cell] : '', {
          fillArgb: cell ? CELL_FILL[cell] : undefined,
        });
      });
      const o = ws.getCell(row, firstFn + g.columns.length);
      boxed(o, r.overall ? TOPIC_CELL_WORDS[r.overall] : '', {
        bold: true,
        fillArgb: r.overall ? CELL_FILL[r.overall] : undefined,
      });
    }
    ranges.push({
      label,
      firstRow,
      lastRow: Math.max(firstRow, row),
      firstCol: firstFn,
      lastCol: Math.max(firstFn, firstFn + g.columns.length - 1),
    });
    row += 2;
  }
  part.groups.forEach((g, i) =>
    overallRow(ws, overallStart + i, ranges[i]!.label, ranges[i]!, g.totals),
  );
  overallRow(ws, totalRow, 'TOTAL', null, part.totals, [overallStart, totalRow - 1]);
  return row;
}

function setupSheet(ws: Worksheet, width: number): void {
  ws.getColumn(1).width = 2;
  ws.getColumn(FIRST).width = 16;
  for (let c = FIRST + 1; c <= FIRST + width - 1; c++) ws.getColumn(c).width = 13;
  ws.pageSetup = {
    ...ws.pageSetup,
    paperSize: 9,
    orientation: 'landscape',
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: 0,
  };
  ws.views = [{ showGridLines: false }];
}

export async function topicSummaryWorkbook(
  data: TopicSummaryDTO,
  timezone: string,
  signs: SignBoxes = NO_SIGNATURES,
): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'TMT';
  const parts = data.reference ? [data.current, data.reference] : [data.current];
  const width = widthOf(parts);
  const last = FIRST + width - 1;
  const ws = wb.addWorksheet('Summary');
  setupSheet(ws, width);
  const plan = data.current.plan;
  const step = plan.release ? ` – ${plan.release.name}` : '';

  // title + sign-off boxes (Approved / Checked / Made), as on the team's controlled form
  const signFirst = last - 2;
  ws.mergeCells(2, FIRST, 3, signFirst - 2);
  const title = ws.getCell(2, FIRST);
  title.value = `${data.project.name}${step}  ${data.topic}  |  Test Summary Report`;
  title.font = { bold: true, size: 14, color: { argb: 'FFFFFFFF' } };
  title.alignment = { vertical: 'middle' };
  fill(title, TITLE_FILL);
  // Signature picture in rows 3–4, "name · date" in row 5.
  (['approve', 'check', 'make'] as const).forEach((key, i) => {
    const col = signFirst + i;
    boxed(ws.getCell(2, col), ['Approved', 'Checked', 'Made'][i]!, {
      bold: true,
      fillArgb: LABEL_FILL,
    });
    ws.mergeCells(3, col, 4, col);
    ws.getCell(3, col).border = BOX;
    ws.getCell(5, col).border = BOX;
    placeSignature(wb, ws, signs[key], {
      row: 3,
      col,
      dateRow: 5,
      widthPx: (ws.getColumn(col).width ?? 12) * 7,
      heightPx: 40,
    });
  });

  // project block
  const valueTo = signFirst - 2;
  let row = 5;
  const info: [string, string][] = [
    ...(data.notes.docNo ? ([['Document No.', data.notes.docNo]] as [string, string][]) : []),
    ['Project', data.project.name],
    ['Test plan', `${plan.docNo} · ${plan.title}`],
    ...(plan.release ? ([['Release / step', plan.release.name]] as [string, string][]) : []),
    ...(data.current.builds.length
      ? ([['Build', data.current.builds.join(', ')]] as [string, string][])
      : []),
    ['Report date', dateInZone(new Date(data.generatedAt), timezone)],
    [
      'Status',
      data.review.status === 'approved'
        ? `APPROVED · ${data.review.approvedBy?.displayName ?? ''}${
            data.review.approvedAt
              ? ` · ${dateInZone(new Date(data.review.approvedAt), timezone)}`
              : ''
          }`
        : 'DRAFT',
    ],
    ...data.current.commonEnvironment.map((e): [string, string] => [e.label, e.value]),
  ];
  for (const [label, value] of info) {
    boxed(ws.getCell(row, FIRST), label, { bold: true, fillArgb: LABEL_FILL });
    ws.getCell(row, FIRST).alignment = { vertical: 'middle', horizontal: 'left' };
    mergeBoxed(ws, row, FIRST + 1, valueTo, value);
    row += 1;
  }

  // 1. overview texts
  row += 1;
  bar(ws, row, width, '1.  TEST OVERVIEW');
  row += 1;
  const n = data.notes;
  const overview: [string, string][] = [
    ['Purpose', n.purpose],
    ['Test method', n.method],
    ['Judgement criteria', n.criteria],
    ['Test scope', n.scope],
  ];
  for (const [label, text] of overview) {
    row += 1;
    const l = ws.getCell(row, FIRST);
    l.value = label;
    l.font = { bold: true };
    row += 1;
    ws.mergeCells(row, FIRST, row, last);
    const v = ws.getCell(row, FIRST);
    v.value = text || '—';
    v.alignment = { vertical: 'top', wrapText: true };
    ws.getRow(row).height = textHeight(text || '—', width * 12);
  }

  // 2. overall result + tables
  row += 2;
  row = writePart(ws, row, width, data.current, '2.  OVERALL RESULT');

  // 3. remarks
  bar(ws, row, width, '3.  REMARKS');
  row += 1;
  ws.mergeCells(row, FIRST, row, last);
  const remarks = ws.getCell(row, FIRST);
  remarks.value = n.remarks || '—';
  remarks.alignment = { vertical: 'top', wrapText: true };
  ws.getRow(row).height = textHeight(n.remarks || '—', width * 12);

  if (data.reference) {
    const ref = data.reference;
    const name = `Ref ${ref.plan.release?.name ?? ref.plan.docNo}`
      .replace(/[\\/?*[\]:]/g, ' ')
      .slice(0, 31);
    const rs = wb.addWorksheet(name);
    setupSheet(rs, width);
    rs.mergeCells(2, FIRST, 2, last);
    const t = rs.getCell(2, FIRST);
    t.value = `Reference – ${ref.plan.release ? `${ref.plan.release.name} ` : ''}${data.topic} (${ref.plan.docNo} · ${ref.plan.title})`;
    t.font = { bold: true, size: 13, color: { argb: 'FFFFFFFF' } };
    fill(t, TITLE_FILL);
    rs.mergeCells(4, FIRST, 4, last);
    rs.getCell(4, FIRST).value =
      'Results carried over from an earlier test plan for reference only. Not part of the overall result of this report.';
    rs.getCell(4, FIRST).font = { italic: true };
    writePart(rs, 6, width, ref, 'RESULT OF THE REFERENCE PLAN');
  }

  return Buffer.from(await wb.xlsx.writeBuffer());
}
