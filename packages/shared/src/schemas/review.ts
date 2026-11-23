import { z } from 'zod';

/** Topic key of the test plan document's own review (suite names cannot start with `@`). */
export const PLAN_REVIEW_TOPIC = '@plan';

/** Which report of a plan: a topic / sub-topic name, or `@plan` for the test plan document. */
export const reviewTopicSchema = z.object({ topic: z.string().trim().min(1).max(200) });
export type ReviewTopicInput = z.infer<typeof reviewTopicSchema>;
