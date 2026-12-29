/** Project roles, lowest to highest privilege. Admins (system flag) pass every project check. */
export const PROJECT_ROLES = ['viewer', 'manager', 'developer', 'tester', 'lead'] as const;
export type ProjectRole = (typeof PROJECT_ROLES)[number];

export const ROLE_RANK: Record<ProjectRole, number> = {
  viewer: 1,
  manager: 2,
  /** Same rank as manager: what a developer may do is listed in `ROLE_SETS`, never by rank. */
  developer: 2,
  tester: 3,
  lead: 4,
};

/** Result of one run case. Vocabulary follows the team's Excel: OK / NG / OK with condition / N/T / N/A. */
export const RESULT_STATUSES = ['untested', 'ok', 'ng', 'ok_cond', 'blocked', 'nt', 'na'] as const;
export type ResultStatus = (typeof RESULT_STATUSES)[number];

export const EXECUTED_STATUSES = ['ok', 'ng', 'ok_cond', 'blocked', 'nt', 'na'] as const;
export type ExecutedStatus = (typeof EXECUTED_STATUSES)[number];

export const CASE_TYPES = ['Normal', 'Abnormal', 'Boundary'] as const;
export type CaseType = (typeof CASE_TYPES)[number];

/** Review workflow: draft → in_review → ready (approved); "request changes" sends it back to draft. */
export const CASE_STATUSES = ['draft', 'in_review', 'ready', 'deprecated'] as const;
export type CaseStatus = (typeof CASE_STATUSES)[number];

export const CASE_PRIORITIES = ['critical', 'high', 'medium', 'low'] as const;
export type CasePriority = (typeof CASE_PRIORITIES)[number];

/** `text` = procedure/expected as free text (the team's Excel style); `steps` = step-by-step. */
/** Review statuses a new run may take cases from, in the order offered (deprecated never). */
export const RUN_CASE_STATUSES = ['ready', 'in_review', 'draft'] as const;
export type RunCaseStatus = (typeof RUN_CASE_STATUSES)[number];

export const CASE_TEMPLATES = ['text', 'steps'] as const;
export type CaseTemplate = (typeof CASE_TEMPLATES)[number];

export const REVIEW_DECISIONS = ['approve', 'request_changes'] as const;
export type ReviewDecision = (typeof REVIEW_DECISIONS)[number];

export const PLAN_STATUSES = ['draft', 'in_progress', 'completed'] as const;
export type PlanStatus = (typeof PLAN_STATUSES)[number];

/** How the test reports of a plan are cut: one per run (sub-topic × configuration) or one per suite
 * (sub-topic) with a sheet per run. */
export const REPORT_MODES = ['per_run', 'per_suite'] as const;
export type ReportMode = (typeof REPORT_MODES)[number];

export const JUDGEMENTS = ['pass', 'pass_with_condition', 'not_pass'] as const;
export type Judgement = (typeof JUDGEMENTS)[number];

export const RELEASE_STATUSES = ['planned', 'active', 'completed'] as const;
export type ReleaseStatus = (typeof RELEASE_STATUSES)[number];

export const SESSION_STATUSES = ['planned', 'in_progress', 'completed'] as const;
export type SessionStatus = (typeof SESSION_STATUSES)[number];

/** What a timeline note of an exploratory session is. */
export const SESSION_NOTE_KINDS = ['note', 'bug', 'question', 'idea'] as const;
export type SessionNoteKind = (typeof SESSION_NOTE_KINDS)[number];

/** Where a requirement came from: typed in TMT, an Excel/CSV import, or read from Jira. */
export const REQUIREMENT_SOURCES = ['manual', 'excel', 'jira'] as const;
export type RequirementSource = (typeof REQUIREMENT_SOURCES)[number];

export const DEFECT_STATUSES = [
  'new',
  'open',
  'assigned',
  'in_progress',
  'resolved',
  'ready_for_verification',
  'closed',
  'reopened',
  'rejected',
] as const;
export type DefectStatus = (typeof DEFECT_STATUSES)[number];

/**
 * Orders of the defects list ("Sort by"); the first is the default. `severity` and `priority`
 * list the most urgent first, then the most recently changed; `oldest` lists the longest open
 * first (created earliest).
 */
export const DEFECT_SORTS = ['updated', 'created', 'severity', 'priority', 'oldest'] as const;

/** Columns the test case list can be sorted by (omitted = library order: sections, then order). */
export const CASE_SORTS = ['id', 'title', 'owner', 'updated'] as const;
export type CaseSort = (typeof CASE_SORTS)[number];
export const SORT_DIRECTIONS = ['asc', 'desc'] as const;
export type SortDirection = (typeof SORT_DIRECTIONS)[number];
export type DefectSort = (typeof DEFECT_SORTS)[number];

/**
 * Statuses that never count as "stuck" on the defects list (the Stuck view keeps the others that
 * are open longer than the project's `defectStuckDays`).
 */
export const NOT_STUCK_DEFECT_STATUSES = [
  'closed',
  'rejected',
] as const satisfies readonly DefectStatus[];

/**
 * Statuses that count as "open" on every page: all but Closed and Rejected, because nobody has
 * confirmed the fix of a Resolved or Ready for Verification defect yet (owner's choice 2026-12-22).
 */
export const OPEN_DEFECT_STATUSES = [
  'new',
  'open',
  'assigned',
  'in_progress',
  'resolved',
  'ready_for_verification',
  'reopened',
] as const satisfies readonly DefectStatus[];

/**
 * Quick views of the defects list (status pills in front of the filter bar): the statuses each
 * one shows. "All" is the empty filter and is not listed. Assigned and Reopened count as open,
 * Resolved and Ready for Verification as "to verify", Rejected as closed (owner's choice 2026-12-07:
 * five pills on one line; single statuses stay in + Filter › Status).
 */
export const DEFECT_QUICK_VIEWS = [
  { id: 'open', statuses: ['new', 'open', 'assigned', 'reopened'] },
  { id: 'in_progress', statuses: ['in_progress'] },
  { id: 'verify', statuses: ['resolved', 'ready_for_verification'] },
  { id: 'closed', statuses: ['closed', 'rejected'] },
] as const satisfies readonly { id: string; statuses: readonly DefectStatus[] }[];
export type DefectQuickViewId = (typeof DEFECT_QUICK_VIEWS)[number]['id'];

/**
 * Workflow of a defect: New → Open → Assigned → In progress → Resolved → Ready for Verification →
 * Closed. Resolved = fixed in the code; Ready for Verification = a build with the fix is there to
 * retest (needs a "fixed in" build). Closing is only possible from Ready for Verification.
 * Reported with an assignee, a defect starts as Assigned; setting or clearing the assignee moves
 * it between Open and Assigned by itself (`statusAfterAssignee` in the API).
 */
export const DEFECT_TRANSITIONS: Record<DefectStatus, readonly DefectStatus[]> = {
  new: ['open', 'assigned', 'rejected'],
  open: ['assigned', 'in_progress', 'resolved', 'rejected'],
  assigned: ['in_progress', 'resolved', 'open', 'rejected'],
  in_progress: ['resolved', 'assigned', 'open'],
  resolved: ['ready_for_verification', 'reopened'],
  ready_for_verification: ['closed', 'reopened'],
  closed: ['reopened'],
  reopened: ['assigned', 'in_progress', 'resolved'],
  rejected: ['reopened'],
};

export const DEFECT_SEVERITIES = ['critical', 'major', 'minor', 'trivial'] as const;
export type DefectSeverity = (typeof DEFECT_SEVERITIES)[number];

export const DEFECT_PRIORITIES = ['high', 'medium', 'low'] as const;
export type DefectPriority = (typeof DEFECT_PRIORITIES)[number];

export const FIELD_TYPES = ['text', 'longtext', 'select'] as const;
export type FieldType = (typeof FIELD_TYPES)[number];

export const ATTACHMENT_ENTITY_TYPES = [
  'run_case',
  'defect',
  'test_case',
  'plan',
  'comment',
  'template',
  'plan_row_env',
  'plan_row_device',
] as const;
export type AttachmentEntityType = (typeof ATTACHMENT_ENTITY_TYPES)[number];

/** What a file on a defect shows: the expected screen or the actual (failing) screen; null = plain file. */
export const ATTACHMENT_ROLES = ['expected_screen', 'actual_screen'] as const;
export type AttachmentRole = (typeof ATTACHMENT_ROLES)[number];

export const COMMENT_ENTITY_TYPES = [
  'defect',
  'run_case',
  'test_case',
  'plan',
  'topic_report',
] as const;
export type CommentEntityType = (typeof COMMENT_ENTITY_TYPES)[number];

/** Review status of a test report (one topic of a plan) or of the test plan document. */
/** draft → submitted (Make) → checked (Check) → approved (Approve; may come before Check). */
export const REVIEW_STATUSES = ['draft', 'submitted', 'checked', 'approved'] as const;
export type ReviewStatus = (typeof REVIEW_STATUSES)[number];

export const MATRIX_GROUP_BY = ['summary', 'section', 'type'] as const;
export type MatrixGroupBy = (typeof MATRIX_GROUP_BY)[number];

/** Import column mapping targets (see spec §7). */
export const IMPORT_TARGETS = [
  'ignore',
  'section',
  'section_code',
  'code',
  'title',
  'type',
  'precondition',
  'procedure',
  'expected',
  'remark',
  'summary_group',
  // v1.1
  'priority',
  'tags',
  'estimate',
  'references',
  'custom',
  'new_custom',
] as const;
export type ImportTarget = (typeof IMPORT_TARGETS)[number];

/** Where a recorded result came from (stored on each result history row). */
export const RESULT_SOURCES = ['ui', 'bulk', 'junit', 'api'] as const;
export type ResultSource = (typeof RESULT_SOURCES)[number];

/** `pat` = Jira Server/Data Center personal access token (Bearer); `basic` = user + API token (Jira Cloud). */
export const JIRA_AUTH_TYPES = ['pat', 'basic'] as const;
export type JiraAuthType = (typeof JIRA_AUTH_TYPES)[number];

/** How JUnit test cases are matched to run cases. */
export const JUNIT_MATCH_MODES = ['auto', 'code', 'display_id', 'title'] as const;
export type JunitMatchMode = (typeof JUNIT_MATCH_MODES)[number];

/** Result used for a JUnit `<skipped/>` test case. */
export const JUNIT_SKIPPED_AS = ['nt', 'na', 'blocked'] as const;
export type JunitSkippedAs = (typeof JUNIT_SKIPPED_AS)[number];

/** Statuses a re-run can carry over from its source run. */
/** Which of the selected cases a bulk result replaces (see `bulkResultSchema.scope`). */
export const BULK_SCOPES = ['untested', 'all'] as const;
export type BulkScope = (typeof BULK_SCOPES)[number];

export const RERUN_STATUSES = ['ng', 'blocked', 'ok_cond', 'nt', 'untested'] as const;
export type RerunStatus = (typeof RERUN_STATUSES)[number];

export const IMPORT_KINDS = ['cases', 'junit'] as const;
export type ImportKind = (typeof IMPORT_KINDS)[number];

export const IMPORT_LAYOUTS = [
  'unit_operation',
  'adapter',
  'modbus_system',
  'modbus_function',
  'generic',
] as const;
export type ImportLayout = (typeof IMPORT_LAYOUTS)[number];

/** Why a notification was created. */
export const NOTIFICATION_KINDS = [
  'assigned',
  'due_soon',
  'overdue',
  'retest',
  'requirement_changed',
  'stand_request',
  'stand_request_update',
  'stand_issue',
  'report_comment',
  'report_approved',
  'report_changed',
  'booking_soon',
  'device_held',
  'catalog_proposal',
  'catalog_proposal_decided',
] as const;
export type NotificationKind = (typeof NOTIFICATION_KINDS)[number];

/** What a test device is. */
export const DEVICE_KINDS = ['unit', 'phone', 'router', 'other'] as const;
export type DeviceKind = (typeof DEVICE_KINDS)[number];

/** `in_use` means someone holds the device (it has a holder). */
export const DEVICE_STATUSES = ['available', 'in_use', 'repair'] as const;
export type DeviceStatus = (typeof DEVICE_STATUSES)[number];

/** What a technician is asked to do on a test stand. */
export const STAND_REQUEST_KINDS = ['install', 'uninstall', 'replace', 'other'] as const;
export type StandRequestKind = (typeof STAND_REQUEST_KINDS)[number];

/** requested → accepted → done; or rejected by the technician / cancelled by the requester. */
export const STAND_REQUEST_STATUSES = [
  'requested',
  'accepted',
  'rejected',
  'done',
  'cancelled',
] as const;
export type StandRequestStatus = (typeof STAND_REQUEST_STATUSES)[number];

/** Requests a technician still has to act on. */
export const OPEN_STAND_REQUEST_STATUSES: readonly StandRequestStatus[] = ['requested', 'accepted'];

/** Ways to show a Device under test table on screen: clean table, cards, dark header with groups, tree, matrix. */
export const DEVICE_TABLE_VIEWS = ['A', 'B', 'C', 'D', 'F'] as const;
export type DeviceTableView = (typeof DEVICE_TABLE_VIEWS)[number];

/** Is a product on sale? Set on the AC model; one class may differ from its model. */
export const CATALOG_MARKET_STATUSES = ['new', 'current', 'discontinued'] as const;
export type CatalogMarketStatus = (typeof CATALOG_MARKET_STATUSES)[number];

/** Built in or an option, as the workbook says it of a model. `unknown` = nobody said. */
export const CATALOG_FITMENTS = ['built_in', 'option', 'unknown'] as const;
export type CatalogFitment = (typeof CATALOG_FITMENTS)[number];

/** What a history row of the product catalog is about. */
export const CATALOG_ENTITY_TYPES = [
  'model',
  'class',
  'size',
  'function',
  'spec',
  'configuration',
  'app_version',
  'app_support',
  'server_feature',
  'server_value',
  'proposal',
] as const;
export type CatalogEntityType = (typeof CATALOG_ENTITY_TYPES)[number];

/** Whether the app supports a model. No record = Not set, which is not one of these. */
export const CATALOG_APP_STATUSES = ['supported', 'planned', 'not_planned'] as const;
export type CatalogAppStatus = (typeof CATALOG_APP_STATUSES)[number];

/** Four IDs make an SW/EEPROM set; always in this order. */
export const CATALOG_ID_PLACES = [
  'swIndoor',
  'swOutdoor',
  'eepromIndoor',
  'eepromOutdoor',
] as const;
export type CatalogIdPlace = (typeof CATALOG_ID_PLACES)[number];

export const CATALOG_SET_LABEL_VALUES = ['develop', 'final'] as const;
export type CatalogSetLabel = (typeof CATALOG_SET_LABEL_VALUES)[number];

/** Decision of a change point: what changed in the unit is tested again, or needs no new test. */
export const CATALOG_CHANGE_DECISIONS = ['test_again', 'no_new_test'] as const;
export type CatalogChangeDecision = (typeof CATALOG_CHANGE_DECISIONS)[number];

/** Where the record that a class uses a set came from. `run`: read in a run, saved by an approval. */
export const CATALOG_PERIOD_SOURCES = ['manual', 'workbook', 'run'] as const;
export type CatalogPeriodSource = (typeof CATALOG_PERIOD_SOURCES)[number];

/**
 * What happened to it. `recorded`: a class got a set. `corrected`: a wrong ID or start was put right.
 * `merged`: a duplicate function was put into another one. Of a set: `finalised` = changed from Develop
 * to Final, `points_changed` = its change points were edited, `reopened` = back to Develop, `recorded`
 * and `corrected` = it had been corrected away and is used again, without its old label and points.
 * `confirmed`: a model planned for an app version is supported since it. Of a request to change model
 * data: `proposed`, `withdrawn`, `rejected`, and `approved` only when nothing in the catalog changed.
 */
export const CATALOG_ACTIONS = [
  'created',
  'updated',
  'retired',
  'restored',
  'deleted',
  'recorded',
  'corrected',
  'merged',
  'finalised',
  'points_changed',
  'reopened',
  'confirmed',
  'proposed',
  'approved',
  'rejected',
  'withdrawn',
] as const;
export type CatalogAction = (typeof CATALOG_ACTIONS)[number];

/** Where a change of the product catalog came from. */
export const CATALOG_CHANGE_SOURCES = ['manual', 'workbook', 'proposal'] as const;
export type CatalogChangeSource = (typeof CATALOG_CHANGE_SOURCES)[number];

/** What a request asks for: the unit has a new set, or a recorded ID is wrong. In display order. */
export const CATALOG_PROPOSAL_KINDS = ['id_correction', 'new_configuration'] as const;
export type CatalogProposalKind = (typeof CATALOG_PROPOSAL_KINDS)[number];

/** `run`: a reading typed in a run. `classes`: sent from the Classes tab; its run is only evidence. */
export const CATALOG_PROPOSAL_ORIGINS = ['run', 'classes'] as const;
export type CatalogProposalOrigin = (typeof CATALOG_PROPOSAL_ORIGINS)[number];

export const CATALOG_PROPOSAL_STATUSES = ['waiting', 'approved', 'rejected', 'withdrawn'] as const;
export type CatalogProposalStatus = (typeof CATALOG_PROPOSAL_STATUSES)[number];

/** `at_test`: the IDs were read. `copied`: only the class came along with a copied run. */
export const RUN_CONFIGURATION_SOURCES = ['at_test', 'copied'] as const;
export type RunConfigurationSource = (typeof RUN_CONFIGURATION_SOURCES)[number];

/** State of the unit of a run, in the order in which `runUnitState` looks for it. */
export const RUN_UNIT_STATES = [
  'not_recorded',
  'unconfirmed',
  'waiting',
  'rejected',
  'withdrawn',
  'corrected_later',
  'approved_other',
  'approved',
  'known',
] as const;
export type RunUnitState = (typeof RUN_UNIT_STATES)[number];

/** What the cases of an earlier test say, in the order in which `earlierTestState` looks for it. */
export const CATALOG_TEST_STATES = [
  'ng',
  'in_progress',
  'no_result',
  'nt',
  'ok_cond',
  'done',
] as const;
export type CatalogTestState = (typeof CATALOG_TEST_STATES)[number];

/** What a reading still needs: which set fits, what happened, Develop or Final. */
export const RUN_UNIT_ASKS = ['set', 'kind', 'label'] as const;
export type RunUnitAsk = (typeof RUN_UNIT_ASKS)[number];

/** Why the question before a plan is completed names a run; `label` = Develop or Final is open. */
export const RUN_UNIT_CHECK_REASONS = [
  'unconfirmed',
  'waiting',
  'rejected',
  'withdrawn',
  'label',
  'not_recorded',
] as const;
export type RunUnitCheckReason = (typeof RUN_UNIT_CHECK_REASONS)[number];

/** How a unit function is used. Always kept apart. */
export const CATALOG_CONTROL_PATHS = ['app', 'remote'] as const;
export type CatalogControlPath = (typeof CATALOG_CONTROL_PATHS)[number];

/** Declared spec of a function. No stored value means the same as `unknown`. */
export const CATALOG_SPEC_VALUES = ['read_write', 'read_only', 'not_supported', 'unknown'] as const;
export type CatalogSpecValue = (typeof CATALOG_SPEC_VALUES)[number];

/** Where a spec value came from. */
export const CATALOG_SPEC_SOURCES = ['workbook', 'manual'] as const;
export type CatalogSpecSource = (typeof CATALOG_SPEC_SOURCES)[number];

/** Order of a function inside its group. */
export const CATALOG_FUNCTION_MOVES = ['up', 'down'] as const;
export type CatalogFunctionMove = (typeof CATALOG_FUNCTION_MOVES)[number];
