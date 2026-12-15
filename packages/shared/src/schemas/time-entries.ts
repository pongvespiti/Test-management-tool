import { z } from 'zod';
import { optionalText } from './common';

/** What time logged outside the cases was spent on, in display order. */
export const TIME_ENTRY_KINDS = ['setup', 'other'] as const;
export type TimeEntryKind = (typeof TIME_ENTRY_KINDS)[number];

/** Names of the kinds (the web shows them, in Thai too). */
export const TIME_ENTRY_LABELS: Record<TimeEntryKind, string> = {
  setup: 'Setup',
  other: 'Other',
};

/** Longest time one entry can hold (a whole day). */
export const MAX_TIME_ENTRY_MINUTES = 1440;
export const MAX_TIME_ENTRY_NOTE = 500;

export const createTimeEntrySchema = z.object({
  kind: z.enum(TIME_ENTRY_KINDS),
  minutes: z.number().int().min(1).max(MAX_TIME_ENTRY_MINUTES),
  note: optionalText(MAX_TIME_ENTRY_NOTE),
  /** Day the work was done (`YYYY-MM-DD`); omitted = today in the report time zone. */
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
});
export type CreateTimeEntryInput = z.infer<typeof createTimeEntrySchema>;
