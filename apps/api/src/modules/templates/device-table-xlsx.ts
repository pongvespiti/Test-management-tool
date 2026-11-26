/**
 * Device under test as real Excel cells (merged like the screen), inside the built-in test plan
 * form. A table with fewer columns than the sheet's device block gets its last column stretched
 * over the rest, so every row of the plan keeps the same outer columns.
 *
 * Styles: `formal` (the controlled form: black lines, grey header), `A` (light grey header, soft
 * lines) and `C` (dark header with a row of library groups). Cards (B), tree (D) and matrix (F)
 * cannot be built from cells and fall back to `formal`.
 */
import {
  headerGroups,
  mergeSpans,
  type DeviceLibrary,
  type DeviceTable,
  type PrintSetup,
} from '@tmt/shared';
import type { Alignment, Borders, Cell, Fill, Font, Worksheet } from 'exceljs';

export type DeviceXlsxStyle = 'formal' | 'A' | 'C';

/** The Excel style a print setup's Device under test style turns into. */
export function xlsxStyleOf(deviceStyle: PrintSetup['deviceStyle']): DeviceXlsxStyle {
  return deviceStyle === 'A' || deviceStyle === 'C' ? deviceStyle : 'formal';
}

interface CellLook {
  font?: Partial<Font>;
  fill?: Fill;
  border: Partial<Borders>;
  alignment: Partial<Alignment>;
}

const solid = (argb: string): Fill => ({ type: 'pattern', pattern: 'solid', fgColor: { argb } });
const line = (argb: string) => {
  const side = { style: 'thin' as const, color: { argb } };
  return { top: side, left: side, bottom: side, right: side };
};

const LOOKS: Record<DeviceXlsxStyle, Record<'group' | 'head' | 'body' | 'merged', CellLook>> = {
  formal: {
    group: { border: line('FF000000'), alignment: { horizontal: 'center', vertical: 'middle' } },
    head: {
      font: { bold: true },
      fill: solid('FFE9ECEF'),
      border: line('FF000000'),
      alignment: { horizontal: 'center', vertical: 'middle', wrapText: true },
    },
    body: { border: line('FF000000'), alignment: { vertical: 'middle', wrapText: true } },
    merged: { border: line('FF000000'), alignment: { vertical: 'middle', wrapText: true } },
  },
  A: {
    group: { border: line('FFD0D5DB'), alignment: { horizontal: 'center', vertical: 'middle' } },
    head: {
      font: { bold: true, color: { argb: 'FF5C6670' } },
      fill: solid('FFF1F3F5'),
      border: line('FFD0D5DB'),
      alignment: { horizontal: 'left', vertical: 'middle', wrapText: true },
    },
    body: { border: line('FFD0D5DB'), alignment: { vertical: 'middle', wrapText: true } },
    merged: {
      fill: solid('FFF8F9FA'),
      border: line('FFD0D5DB'),
      alignment: { vertical: 'middle', wrapText: true },
    },
  },
  C: {
    group: {
      font: { bold: true, color: { argb: 'FFFFFFFF' } },
      fill: solid('FF2B4A7C'),
      border: line('FF2B4A7C'),
      alignment: { horizontal: 'center', vertical: 'middle' },
    },
    head: {
      font: { bold: true, color: { argb: 'FFFFFFFF' } },
      fill: solid('FF1B365D'),
      border: line('FF1B365D'),
      alignment: { horizontal: 'left', vertical: 'middle', wrapText: true },
    },
    body: { border: line('FFD0D5DB'), alignment: { vertical: 'middle', wrapText: true } },
    merged: {
      fill: solid('FFEAF0F9'),
      border: line('FFD0D5DB'),
      alignment: { vertical: 'middle', wrapText: true },
    },
  },
};

const SHORTEST = 8;
const LONGEST = 24;
/** Combined minimum width of the device block, so typed text and pictures have room. */
const BLOCK_MIN = 40;
const HEAD_HEIGHT = 18;
const ROW_HEIGHT = 16;
const LINE_HEIGHT = 14;

/** Widths of the device block's sub-columns: the widest content of each, within limits. */
export function deviceColumnWidths(tables: readonly (DeviceTable | null)[]): number[] {
  const shown = tables.filter((t): t is DeviceTable => !!t);
  const count = Math.max(1, ...shown.map((t) => t.columns.length));
  const widths = Array.from({ length: count }, (_, i) =>
    Math.min(
      LONGEST,
      Math.max(
        SHORTEST,
        ...shown.map((t) =>
          Math.max(
            (t.columns[i]?.label.length ?? 0) + 2,
            ...t.rows.map((r) => Math.max(0, ...(r[i] ?? '').split('\n').map((l) => l.length)) + 2),
          ),
        ),
      ),
    ),
  );
  if (shown.length === 0) return [BLOCK_MIN + 12];
  const total = widths.reduce((a, b) => a + b, 0);
  if (total < BLOCK_MIN) widths[widths.length - 1]! += BLOCK_MIN - total;
  return widths;
}

function look(cell: Cell, l: CellLook): void {
  if (l.font) cell.font = l.font;
  if (l.fill) cell.fill = l.fill;
  cell.border = l.border;
  cell.alignment = l.alignment;
}

/** Writes a value in a rectangle: merged when it spans more than one cell, every cell styled. */
function put(
  ws: Worksheet,
  top: number,
  left: number,
  height: number,
  width: number,
  value: string,
  l: CellLook,
): void {
  if (height > 1 || width > 1) ws.mergeCells(top, left, top + height - 1, left + width - 1);
  ws.getCell(top, left).value = value;
  for (let r = top; r < top + height; r++)
    for (let c = left; c < left + width; c++) look(ws.getCell(r, c), l);
}

const textLines = (text: string, width: number) =>
  text
    .split('\n')
    .reduce((n, l) => n + Math.max(1, Math.ceil(l.length / Math.max(6, width * 1.1))), 0);

export interface DeviceTableBlock {
  /** Excel rows the table uses (group row, header row, one per table row). */
  rows: number;
  /** Row heights in points, top to bottom. */
  heights: number[];
}

/**
 * Writes `table` at (`top`, `left`) over the sub-columns of `widths`; returns what it used.
 * The last table column is stretched over any sub-columns the table does not have.
 */
export function writeDeviceTable(
  ws: Worksheet,
  table: DeviceTable,
  style: DeviceXlsxStyle,
  library: DeviceLibrary,
  top: number,
  left: number,
  widths: readonly number[],
): DeviceTableBlock {
  const looks = LOOKS[style];
  const cols = table.columns.length;
  const stretch = (ci: number) => (ci === cols - 1 ? widths.length - ci : 1);
  const heights: number[] = [];
  let row = top;

  const groups = style === 'C' ? headerGroups(table, library) : [];
  if (groups.some((g) => g.label)) {
    let col = 0;
    groups.forEach((g, gi) => {
      const span = g.span + (gi === groups.length - 1 ? widths.length - cols : 0);
      put(ws, row, left + col, 1, span, g.label, looks.group);
      col += g.span;
    });
    heights.push(HEAD_HEIGHT);
    row += 1;
  }

  table.columns.forEach((c, ci) => put(ws, row, left + ci, 1, stretch(ci), c.label, looks.head));
  heights.push(HEAD_HEIGHT);
  row += 1;

  const spans = mergeSpans(table);
  table.rows.forEach((r, ri) => {
    r.forEach((value, ci) => {
      const span = spans[ri]![ci]!;
      if (span === 0) return;
      put(ws, row + ri, left + ci, span, stretch(ci), value, span > 1 ? looks.merged : looks.body);
    });
    const lines = Math.max(1, ...r.map((v, ci) => textLines(v, widths[ci] ?? SHORTEST)));
    heights.push(Math.max(ROW_HEIGHT, lines * LINE_HEIGHT + 4));
  });
  return { rows: heights.length, heights };
}
