import {
  DEFAULT_DEVICE_TABLE_COLORS,
  readableText,
  shade,
  type DeviceLibrary,
  type DeviceTable,
  type DeviceTableColors,
} from '@tmt/shared';
import type { CSSProperties } from 'react';
import { useOptionalProject } from '@/providers/project-provider';

/** The project's colours for Device under test tables (the defaults outside a project). */
export function useDeviceColors(): DeviceTableColors {
  return useOptionalProject()?.project.deviceTableSettings.colors ?? DEFAULT_DEVICE_TABLE_COLORS;
}

/** The library type's own header colour for a column, if it has one. */
export function columnHeaderColor(
  table: DeviceTable,
  library: DeviceLibrary | undefined,
  col: number,
): string | null {
  const typeId = table.columns[col]?.typeId;
  return (typeId && library?.types.find((t) => t.id === typeId)?.headerColor) || null;
}

/** Fill and text of a header cell: the project's pair, or a type colour with readable text. */
export function headerStyle(
  colors: DeviceTableColors,
  own: string | null,
  dark = false,
): CSSProperties {
  if (own) return { backgroundColor: own, color: readableText(own) };
  return dark
    ? { backgroundColor: shade(colors.groupBg, -0.25), color: colors.groupText }
    : { backgroundColor: colors.headerBg, color: colors.headerText };
}

/** Background of a body cell: the merged fill, else the stripe colour on every second row. */
export function bodyFill(
  colors: DeviceTableColors,
  merged: boolean,
  row: number,
): CSSProperties | undefined {
  if (merged) return { backgroundColor: colors.mergedFill };
  return colors.stripe && row % 2 === 1 ? { backgroundColor: colors.stripe } : undefined;
}
