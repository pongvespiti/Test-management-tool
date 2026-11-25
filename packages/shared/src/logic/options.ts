/**
 * Choice lists the backend hands the web in `OptionsDTO` (GET /options). The web shows them;
 * it never keeps its own copy.
 */
import { JUDGEMENT_LABELS } from '../labels';
import { TOPIC_JUDGEMENT_LABELS } from './topic-summary';

/** Results of a topic-summary report, in the order offered. */
export const TOPIC_SUMMARY_RESULTS: readonly string[] = [
  JUDGEMENT_LABELS.pass,
  JUDGEMENT_LABELS.pass_with_condition,
  JUDGEMENT_LABELS.not_pass,
  TOPIC_JUDGEMENT_LABELS.in_progress,
  TOPIC_JUDGEMENT_LABELS.not_started,
];

/** Results of a test-plan row: the report results plus "-" (not applicable). */
export const NOT_APPLICABLE_RESULT = '-';
export const TEST_PLAN_RESULTS: readonly string[] = [
  ...TOPIC_SUMMARY_RESULTS,
  NOT_APPLICABLE_RESULT,
];
