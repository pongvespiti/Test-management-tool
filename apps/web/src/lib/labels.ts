import * as shared from '@tmt/shared';
import { translateNow } from '@/lib/i18n';

/**
 * The name lists of `@tmt/shared` (`RESULT_LABELS`, `CASE_STATUS_LABELS` …) read in the language in
 * use. The shared package keeps the English words (the API and the exports use them); the pages
 * import them from here to show them in Thai too. Export labels (`*_EXPORT_LABELS`) stay English.
 */
function localised<T extends Readonly<Record<string, string>>>(names: T): T {
  return new Proxy(names, {
    get: (target, key) => {
      const value = Reflect.get(target, key) as unknown;
      return typeof key === 'string' && typeof value === 'string' ? translateNow(value) : value;
    },
  });
}

export const CASE_PRIORITY_LABELS = localised(shared.CASE_PRIORITY_LABELS);
export const CASE_STATUS_LABELS = localised(shared.CASE_STATUS_LABELS);
export const DEFECT_PRIORITY_LABELS = localised(shared.DEFECT_PRIORITY_LABELS);
export const DEFECT_SORT_LABELS = localised(shared.DEFECT_SORT_LABELS);
export const DEFECT_SEVERITY_LABELS = localised(shared.DEFECT_SEVERITY_LABELS);
export const DEFECT_STATUS_LABELS = localised(shared.DEFECT_STATUS_LABELS);
export const DEVICE_KIND_LABELS = localised(shared.DEVICE_KIND_LABELS);
export const DEVICE_STATUS_LABELS = localised(shared.DEVICE_STATUS_LABELS);
export const JUDGEMENT_LABELS = localised(shared.JUDGEMENT_LABELS);
export const MATRIX_CELL_LABELS = localised(shared.MATRIX_CELL_LABELS);
export const NOTIFICATION_KIND_LABELS = localised(shared.NOTIFICATION_KIND_LABELS);
export const PLAN_STATUS_LABELS = localised(shared.PLAN_STATUS_LABELS);
export const RELEASE_STATUS_LABELS = localised(shared.RELEASE_STATUS_LABELS);
export const REPORT_MODE_LABELS = localised(shared.REPORT_MODE_LABELS);
export const REQUIREMENT_FIELD_LABELS = localised(shared.REQUIREMENT_FIELD_LABELS);
export const REQUIREMENT_SOURCE_LABELS = localised(shared.REQUIREMENT_SOURCE_LABELS);
export const RESULT_LABELS = localised(shared.RESULT_LABELS);
export const RESULT_SOURCE_LABELS = localised(shared.RESULT_SOURCE_LABELS);
export const ROLE_LABELS = localised(shared.ROLE_LABELS);
export const TIME_ENTRY_LABELS = localised(shared.TIME_ENTRY_LABELS);
export const SESSION_NOTE_KIND_LABELS = localised(shared.SESSION_NOTE_KIND_LABELS);
export const SESSION_STATUS_LABELS = localised(shared.SESSION_STATUS_LABELS);
export const STAND_REQUEST_KIND_LABELS = localised(shared.STAND_REQUEST_KIND_LABELS);
// Not localised here: only the Test stands page shows these, with its own Thai wording (the
// global 'Requested' is the case review column).
export const STAND_REQUEST_STATUS_LABELS = shared.STAND_REQUEST_STATUS_LABELS;
export const TOPIC_JUDGEMENT_LABELS = localised(shared.TOPIC_JUDGEMENT_LABELS);

/** How each case template reads (the web owns the words; the templates come from GET /options). */
export const CASE_TEMPLATE_LABELS = localised({
  text: 'Text|template',
  steps: 'Steps|template',
} satisfies Record<shared.CaseTemplate, string>);

/** Where an AC model stands in the market (the statuses come from GET /options). */
export const CATALOG_MARKET_STATUS_LABELS = localised({
  new: 'New|market',
  current: 'Current|market',
  discontinued: 'Discontinued|market',
} satisfies Record<shared.CatalogMarketStatus, string>);

/** Built in or an option, as the workbook says it of a model. */
export const CATALOG_FITMENT_LABELS = localised({
  built_in: 'Built in',
  option: 'Option|fitment',
  unknown: 'Not known',
} satisfies Record<shared.CatalogFitment, string>);

/** Label of an SW/EEPROM set; the team says these two words in English in Thai too. */
export const CATALOG_SET_LABELS = {
  develop: 'Develop',
  final: 'Final',
} as const satisfies Record<shared.CatalogSetLabel, string>;

/** What a request asks for (the kinds come from GET /options). */
export const CATALOG_PROPOSAL_KIND_LABELS = localised({
  id_correction: 'Correct an ID',
  new_configuration: 'New SW/EEPROM set',
} satisfies Record<shared.CatalogProposalKind, string>);

export const CATALOG_PROPOSAL_STATUS_LABELS = localised({
  waiting: 'Waiting for approval',
  approved: 'Approved',
  rejected: 'Rejected',
  withdrawn: 'Withdrawn|request',
} satisfies Record<shared.CatalogProposalStatus, string>);

/** Decision of a change point (the decisions come from GET /options). */
export const CATALOG_CHANGE_DECISION_LABELS = localised({
  test_again: 'Test again',
  no_new_test: 'No new test',
} satisfies Record<shared.CatalogChangeDecision, string>);

/** What a defect picture shows (the roles come from the API; the words are the web's). */
export function attachmentRoleLabel(role: shared.AttachmentRole): string {
  return role === 'expected_screen'
    ? translateNow('Expected screen')
    : translateNow('Actual screen');
}
