import { z } from 'zod';
import { MAX_ID } from '../constants';

/** Topic key of the test plan document's own review (suite names cannot start with `@`). */
export const PLAN_REVIEW_TOPIC = '@plan';

/** Which report of a plan: a topic / sub-topic name, or `@plan` for the test plan document. */
export const reviewTopicSchema = z.object({ topic: z.string().trim().min(1).max(200) });
export type ReviewTopicInput = z.infer<typeof reviewTopicSchema>;

export const approveReviewSchema = reviewTopicSchema.extend({
  /** Admins approving for a manager who agreed outside TMT. */
  forUserId: z.number().int().positive().max(MAX_ID).optional(),
});
export type ApproveReviewInput = z.infer<typeof approveReviewSchema>;

/** A signature picture as a data URL (PNG or JPEG, at most 200 KB). */
export const signatureSchema = z.object({
  image: z
    .string()
    .max(280_000)
    .regex(/^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/, 'A PNG or JPEG picture is required'),
});
export type SignatureInput = z.infer<typeof signatureSchema>;

/** Own "reviewed" mark of a lead or manager on a test plan row. */
export const rowMarkSchema = z.object({ on: z.boolean() });
export type RowMarkInput = z.infer<typeof rowMarkSchema>;

export const SIGN_SLOTS = ['made', 'checked', 'approved'] as const;
export type SignSlot = (typeof SIGN_SLOTS)[number];
