import { z } from 'zod';
import { idSchema, requiredLine } from './common';
import { MAX_DEVICE_TABLE_COLUMNS, MAX_DEVICE_TABLE_ROWS } from '../logic/device-table';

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
