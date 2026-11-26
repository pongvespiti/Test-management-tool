/**
 * Device under test as real Excel cells (merged like the screen), inside the built-in test plan
 * form. A table with fewer columns than the sheet's device block gets its last column stretched
 * over the rest, so every row of the plan keeps the same outer columns.
 *
 * Styles: `formal` (the controlled form: black lines, grey header), `A` (the project's header
 * colours, soft lines) and `C` (dark header with a row of library groups; group names from the
 * library types). A and C use the project's table colours and a type's own header colour; stripes
 * apply to rows that are not merged. Cards (B), tree (D) and matrix (F) cannot be built from
 * cells and fall back to `formal`.
 */
import {
  DEFAULT_DEVICE_TABLE_COLORS,
  headerGroups,
  mergeSpans,
  readableText,
  shade,
  type DeviceLibrary,
  type DeviceTable,
  type DeviceTableColors,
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

type Looks = Record<'group' | 'head' | 'body' | 'merged', CellLook>;

const argb = (hex: string) => `FF${hex.slice(1).toUpperCase()}`;

/** Cell looks of a style; A and C take the project's colours, formal is black and white. */
function looksOf(style: DeviceXlsxStyle, colors: DeviceTableColors): Looks {
  const soft = line('FFD0D5DB');
  const wrap = { vertical: 'middle', wrapText: true } as const;
  if (style === 'A')
    return {
      group: { border: soft, alignment: { horizontal: 'center', vertical: 'middle' } },
      head: {
        font: { bold: true, color: { argb: argb(colors.headerText) } },
        fill: solid(argb(colors.headerBg)),
        border: soft,
        alignment: { horizontal: 'left', ...wrap },
      },
      body: { border: soft, alignment: wrap },
      merged: { fill: solid(argb(colors.mergedFill)), border: soft, alignment: wrap },
    };
  if (style === 'C') {
    const dark = shade(colors.groupBg, -0.25);
    return {
      group: {
        font: { bold: true, color: { argb: argb(colors.groupText) } },
        fill: solid(argb(colors.groupBg)),
        border: line(argb(colors.groupBg)),
        alignment: { horizontal: 'center', vertical: 'middle' },
      },
      head: {
        font: { bold: true, color: { argb: argb(colors.groupText) } },
        fill: solid(argb(dark)),
        border: line(argb(dark)),
        alignment: { horizontal: 'left', ...wrap },
      },
      body: { border: soft, alignment: wrap },
      merged: { fill: solid(argb(colors.mergedFill)), border: soft, alignment: wrap },
    };
  }
  const black = line('FF000000');
  return {
    group: { border: black, alignment: { horizontal: 'center', vertical: 'middle' } },
    head: {
      font: { bold: true },
      fill: solid('FFE9ECEF'),
      border: black,
      alignment: { horizontal: 'center', ...wrap },
    },
    body: { border: black, alignment: wrap },
    merged: { border: black, alignment: wrap },
  };
}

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
  colors: DeviceTableColors = DEFAULT_DEVICE_TABLE_COLORS,
): DeviceTableBlock {
  const looks = looksOf(style, colors);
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

  table.columns.forEach((c, ci) => {
    // A library type may have its own header colour (not in the formal style).
    const own =
      style === 'formal' ? undefined : library.types.find((t) => t.id === c.typeId)?.headerColor;
    const look: CellLook = own
      ? {
          ...looks.head,
          font: { ...looks.head.font, color: { argb: argb(readableText(own)) } },
          fill: solid(argb(own)),
        }
      : looks.head;
    put(ws, row, left + ci, 1, stretch(ci), c.label, look);
  });
  heights.push(HEAD_HEIGHT);
  row += 1;

  const spans = mergeSpans(table);
  table.rows.forEach((r, ri) => {
    r.forEach((value, ci) => {
      const span = spans[ri]![ci]!;
      if (span === 0) return;
      const striped = style !== 'formal' && colors.stripe && span === 1 && ri % 2 === 1;
      const look: CellLook = span > 1 ? looks.merged : looks.body;
      put(
        ws,
        row + ri,
        left + ci,
        span,
        stretch(ci),
        value,
        striped ? { ...look, fill: solid(argb(colors.stripe!)) } : look,
      );
    });
    const lines = Math.max(1, ...r.map((v, ci) => textLines(v, widths[ci] ?? SHORTEST)));
    heights.push(Math.max(ROW_HEIGHT, lines * LINE_HEIGHT + 4));
  });
  return { rows: heights.length, heights };
}
