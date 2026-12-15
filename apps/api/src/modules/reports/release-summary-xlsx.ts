/**
 * Excel version of Reports › Release summary: tables only (Excel cannot hold the native charts).
 * Sheets: "Summary" (quality gate and key figures), "Per build" (with the total row and notes) and
 * "By suite › section".
 */
import { ExcelJS } from '@tmt/excel';
import {
  DEFECT_SEVERITIES,
  DEFECT_SEVERITY_LABELS,
  DEFECT_STATUS_LABELS,
  formatPercent,
  type ReleaseGateKey,
  type ReleaseSummaryDTO,
} from '@tmt/shared';
import type { Cell, PageSetup, Row, Worksheet } from 'exceljs';

const HEADER_FILL = 'FFDDEBF7';
const PASS_FILL = 'FFC6EFCE';
const FAIL_FILL = 'FFFFC7CE';
const BORDER = { style: 'thin' as const, color: { argb: 'FFBFBFBF' } };
const BOX = { top: BORDER, left: BORDER, bottom: BORDER, right: BORDER };

const TABLE_PAGE: Partial<PageSetup> = {
  orientation: 'landscape',
  fitToPage: true,
  fitToWidth: 1,
  fitToHeight: 0,
};

const GATE_LABELS: Record<ReleaseGateKey, (t: number) => string> = {
  openCritical: (t) => `Open Critical ≤ ${t}`,
  openMajor: (t) => `Open Major ≤ ${t}`,
  executedPct: (t) => `Cases executed ≥ ${t}%`,
  passRatePct: (t) => `Pass rate ≥ ${t}%`,
};

function fill(cell: Cell, argb: string): void {
  cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb } };
}

function header(row: Row): void {
  row.eachCell((cell) => {
    cell.font = { bold: true };
    cell.border = BOX;
    fill(cell, HEADER_FILL);
  });
}

function boxed(row: Row): void {
  row.eachCell({ includeEmpty: true }, (cell) => {
    cell.border = BOX;
  });
}

function title(ws: Worksheet, text: string): void {
  const row = ws.addRow([text]);
  row.getCell(1).font = { bold: true, size: 12, color: { argb: 'FF1F4E79' } };
}

function fillSummary(ws: Worksheet, r: ReleaseSummaryDTO): void {
  ws.columns = [{ width: 28 }, { width: 18 }, { width: 14 }];
  title(ws, `Release summary · ${r.release.name}`);
  ws.addRow(['Last build', r.lastBuild?.name ?? '—']);
  ws.addRow(['Not counted', r.notCounted.map((s) => DEFECT_STATUS_LABELS[s]).join(', ') || '—']);
  ws.addRow([]);
  title(ws, `Quality gate: ${r.gate.ready ? 'READY to release' : 'NOT READY'}`);
  header(ws.addRow(['Criterion', 'Actual', 'Result']));
  for (const c of r.gate.criteria) {
    const pct = c.key === 'executedPct' || c.key === 'passRatePct';
    const actual = c.actual === null ? '—' : pct ? `${c.actual}%` : c.actual;
    const row = ws.addRow([
      GATE_LABELS[c.key](c.threshold),
      actual,
      c.passed ? 'Passed' : 'Failed',
    ]);
    boxed(row);
    fill(row.getCell(3), c.passed ? PASS_FILL : FAIL_FILL);
  }
  ws.addRow([]);
  title(ws, 'Key figures');
  const d = r.defects;
  for (const [label, value] of [
    ['Cases', r.progress.total],
    ['Executed', r.progress.executed],
    ['Pass rate', formatPercent(r.progress.passRate)],
    ['Defects found', d.found],
    ['Open Critical', d.openCritical],
    ['Open Major', d.openMajor],
    ['Closed', d.closed],
    ['Closure rate', formatPercent(d.closureRate)],
    ['Not linked to a case', d.notLinked],
    ['Not found in a build of this release', d.noBuild],
    ['Not counted', d.excluded],
  ] as const) {
    boxed(ws.addRow([label, value]));
  }
}

function fillPerBuild(ws: Worksheet, r: ReleaseSummaryDTO): void {
  const sev = DEFECT_SEVERITIES.map((s) => DEFECT_SEVERITY_LABELS[s]);
  ws.columns = [
    { width: 22 },
    { width: 13 },
    ...sev.map(() => ({ width: 10 })),
    { width: 9 },
    { width: 9 },
    { width: 11 },
    { width: 13 },
    { width: 11 },
  ];
  const head = ['Build', 'Tested from', ...sev, 'New', 'Closed', 'Still open', 'Closure rate'];
  header(ws.addRow([...head, 'Pass rate']));
  for (const b of r.perBuild) {
    boxed(
      ws.addRow([
        b.name,
        b.builtDate ?? '',
        ...DEFECT_SEVERITIES.map((s) => b.bySeverity[s]),
        b.found,
        b.closed,
        b.stillOpen,
        formatPercent(b.closureRate),
        formatPercent(b.passRate),
      ]),
    );
  }
  const t = r.totals;
  const total = ws.addRow([
    'Total',
    '',
    ...DEFECT_SEVERITIES.map((s) => t.bySeverity[s]),
    t.found,
    t.closed,
    t.stillOpen,
    formatPercent(t.closureRate),
    '',
  ]);
  total.font = { bold: true };
  boxed(total);
  if (r.defects.noBuild > 0) {
    ws.addRow([]);
    ws.addRow([
      'Defects not found in a build of this release (not in the rows)',
      r.defects.noBuild,
    ]);
  }
}

function fillBySource(ws: Worksheet, r: ReleaseSummaryDTO): void {
  ws.columns = [{ width: 28 }, { width: 28 }, { width: 10 }, { width: 11 }, { width: 9 }];
  header(ws.addRow(['Suite', 'Section', 'Closed', 'Still open', 'Total']));
  for (const s of r.bySource) {
    boxed(ws.addRow([s.suite, s.section, s.closed, s.open, s.closed + s.open]));
  }
  if (r.defects.notLinked > 0) {
    ws.addRow([]);
    ws.addRow(['Defects not linked to a case', r.defects.notLinked]);
  }
}

/** Builds the release summary workbook. */
export async function releaseSummaryWorkbook(r: ReleaseSummaryDTO): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.created = new Date();
  fillSummary(wb.addWorksheet('Summary', { pageSetup: TABLE_PAGE }), r);
  const frozen = { views: [{ state: 'frozen' as const, ySplit: 1 }], pageSetup: TABLE_PAGE };
  fillPerBuild(wb.addWorksheet('Per build', frozen), r);
  fillBySource(wb.addWorksheet('By suite › section', frozen), r);
  return Buffer.from(await wb.xlsx.writeBuffer());
}
