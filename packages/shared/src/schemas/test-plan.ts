import { z } from 'zod';
import { idSchema, requiredLine } from './common';
import { MAX_DEVICE_TABLE_COLUMNS, MAX_DEVICE_TABLE_ROWS } from '../logic/device-table';
import { DEVICE_TABLE_VIEWS } from '../enums';
import { RUN_LIST_PERCENT } from '../constants';
import { HEX_COLOR } from '../logic/colors';
import {
  DEFAULT_DEVICE_TABLE_COLORS,
  DEFAULT_DEVICE_TABLE_SETTINGS,
  type DeviceTableSettings,
} from '../logic/device-table-views';

/** Device under test table of a row: every row has one value per column. */
export const deviceTableSchema = z
  .object({
    columns: z
      .array(
        z.object({
          label: z.string().trim().max(100),
          typeId: z.string().trim().min(1).max(40).nullable(),
        }),
      )
      .max(MAX_DEVICE_TABLE_COLUMNS),
    rows: z.array(z.array(z.string().trim().max(200))).max(MAX_DEVICE_TABLE_ROWS),
  })
  .refine((t) => t.rows.every((r) => r.length === t.columns.length), {
    message: 'Every row needs one value per column',
    path: ['rows'],
  });

/** Text cell of the test plan table: '' clears it (for device / PIC / result / Doc No. = generated). */
const cell = (max: number) =>
  z
    .string()
    .max(max)
    .transform((v) => v.trim());

export const testPlanTopicSchema = z.object({ name: requiredLine(200) });
export type TestPlanTopicInput = z.infer<typeof testPlanTopicSchema>;

export const createTestPlanRowSchema = z.object({
  topicId: idSchema,
  subTopic: requiredLine(300).optional(),
});
export type CreateTestPlanRowInput = z.infer<typeof createTestPlanRowSchema>;

/** Fields left out keep their value. */
export const updateTestPlanRowSchema = z.object({
  subTopic: requiredLine(300).optional(),
  purpose: cell(4000).optional(),
  category: cell(4000).optional(),
  environment: cell(4000).optional(),
  device: cell(4000).optional(),
  pic: cell(300).optional(),
  result: cell(60).optional(),
  docNo: cell(200).optional(),
  remark: cell(4000).optional(),
  /** Not tested in this step: shown grey, data kept. */
  notTested: z.boolean().optional(),
  /** Device under test table; null = back to the values from the runs. Saving one clears `device`. */
  deviceTable: deviceTableSchema.nullable().optional(),
  /** Suites of TMT whose runs in this plan fill the empty device / PIC / result / Doc No. */
  suiteIds: z.array(idSchema).max(50).optional(),
});
export type UpdateTestPlanRowInput = z.infer<typeof updateTestPlanRowSchema>;

export const moveSchema = z.object({ direction: z.enum(['up', 'down']) });
export type MoveInput = z.infer<typeof moveSchema>;

export const copyTestPlanSchema = z.object({ fromPlanId: idSchema });
export type CopyTestPlanInput = z.infer<typeof copyTestPlanSchema>;

/** What a cell shows: the typed value, else the generated one. */
export function shownValue(typed: string, generated: string): string {
  return typed.trim() ? typed : generated;
}

const viewLimit = z.number().int().min(1).max(200);
const hexColor = z.string().regex(HEX_COLOR);
/** Project settings of the Device under test views (lead). */
export const deviceTableSettingsSchema = z.object({
  defaultView: z.enum(DEVICE_TABLE_VIEWS),
  colors: z
    .object({
      headerBg: hexColor,
      headerText: hexColor,
      groupBg: hexColor,
      groupText: hexColor,
      mergedFill: hexColor,
      stripe: hexColor.nullable(),
    })
    .default(DEFAULT_DEVICE_TABLE_COLORS),
  limits: z.object({
    A: viewLimit,
    B: viewLimit,
    C: viewLimit,
    D: viewLimit,
    fRows: viewLimit,
    fCols: viewLimit,
  }),
});

/** Stored settings, or the defaults when missing or out of date. */
export function resolveDeviceTableSettings(raw: unknown): DeviceTableSettings {
  const parsed = deviceTableSettingsSchema.safeParse(raw);
  return parsed.success ? parsed.data : DEFAULT_DEVICE_TABLE_SETTINGS;
}

/** The caller's own preferences. null = use the project default. */
export const preferencesSchema = z.object({
  deviceTableView: z.enum(DEVICE_TABLE_VIEWS).nullable().optional(),
  /** Share of the Test run page the case list takes; the range is the one the options publish. */
  runListPercent: z
    .number()
    .int()
    .min(RUN_LIST_PERCENT.min)
    .max(RUN_LIST_PERCENT.max)
    .nullable()
    .optional(),
});
export type PreferencesInput = z.infer<typeof preferencesSchema>;

/** Page setup of a printed test plan (and its Excel export), saved per plan. */
export const printSetupSchema = z.object({
  paper: z.enum(['A4', 'A3']),
  orientation: z.enum(['portrait', 'landscape']),
  margins: z.enum(['narrow', 'normal', 'wide']),
  /** Shrink the table to the page width, or print at 100 %. */
  fit: z.enum(['width', 'actual']),
  /** Title and Doc No. on every page or on the first page only. */
  pageHeader: z.enum(['every', 'first']),
  signBoxes: z.enum(['first', 'every', 'last']),
  repeatTableHeader: z.boolean(),
  pageNumbers: z.boolean(),
  /** A row longer than the rest of a page: continue on the next page, or start it on a new page. */
  longRows: z.enum(['continue', 'move']),
  /** Rows that start a new page (row ids). */
  breaks: z.array(idSchema).max(500),
  breakPerTopic: z.boolean(),
  /** How Device under test tables print: the controlled form, or one of the screen views. */
  deviceStyle: z.enum(['formal', ...DEVICE_TABLE_VIEWS]),
});
export type PrintSetup = z.infer<typeof printSetupSchema>;

export const DEFAULT_PRINT_SETUP: PrintSetup = {
  paper: 'A4',
  orientation: 'landscape',
  margins: 'normal',
  fit: 'width',
  pageHeader: 'every',
  signBoxes: 'first',
  repeatTableHeader: true,
  pageNumbers: true,
  longRows: 'continue',
  breaks: [],
  breakPerTopic: false,
  deviceStyle: 'formal',
};

/** Stored page setup, or the defaults when missing or out of date. */
export function resolvePrintSetup(raw: unknown): PrintSetup {
  const parsed = printSetupSchema.safeParse(raw);
  return parsed.success ? parsed.data : DEFAULT_PRINT_SETUP;
}
