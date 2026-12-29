/**
 * Response shapes of the REST API (`/api/v1`). Plain types only — the server maps DB rows to these,
 * the web app consumes them. Dates are ISO-8601 strings; date-only values are `YYYY-MM-DD`.
 */
import type { DeviceLibrary } from './logic/device-library';
import type { DeviceTable } from './logic/device-table';
import type { MyWorkRange } from './schemas/execution';
import type { TimeEntryKind } from './schemas/time-entries';
import type { PrintSetup } from './schemas/test-plan';
import type { DeviceRun, DeviceTableSettings } from './logic/device-table-views';
import type { ReleaseGate, ReleaseGateResult } from './logic/release-gate';
import type { EnvDimension } from './logic/env-dimensions';
import type { NotificationMessage } from './logic/messages';
import type {
  AttachmentEntityType,
  AttachmentRole,
  CatalogAction,
  CatalogAppStatus,
  CatalogChangeDecision,
  CatalogChangeSource,
  CatalogControlPath,
  CatalogEntityType,
  CatalogFitment,
  CatalogIdPlace,
  CatalogMarketStatus,
  CatalogPeriodSource,
  CatalogProposalKind,
  CatalogProposalStatus,
  CatalogSetLabel,
  CatalogSpecValue,
  CasePriority,
  CaseStatus,
  CaseTemplate,
  CaseSort,
  CaseType,
  CommentEntityType,
  DefectPriority,
  DefectQuickViewId,
  DefectSeverity,
  DefectSort,
  DefectStatus,
  FieldType,
  ImportKind,
  ImportLayout,
  ImportTarget,
  JiraAuthType,
  Judgement,
  MatrixGroupBy,
  DeviceKind,
  DeviceStatus,
  NotificationKind,
  StandRequestKind,
  StandRequestStatus,
  PlanStatus,
  ReportMode,
  ProjectRole,
  ReleaseStatus,
  ResultSource,
  ResultStatus,
  RequirementSource,
  SessionNoteKind,
  SessionStatus,
  ReviewStatus,
  RunCaseStatus,
  DeviceTableView,
} from './enums';
import type { MatrixCell } from './logic/matrix';
import type {
  CatalogAppSupportDTO,
  CatalogHistoryAppVersion,
  CatalogStaleAppSupportDTO,
} from './dto-catalog-app';
import type { CatalogStaleServerValueDTO } from './dto-catalog-server';
import type { CatalogImportRefDTO } from './dto-catalog-import';
import type { CatalogEarlierTestDTO } from './dto-catalog-tests';
import type { CatalogProposalDTO, CatalogProposalRefDTO } from './dto-catalog-proposals';
import type { CatalogRunRefDTO, CatalogUsedSetDTO } from './dto-run-unit';
import type { CatalogRights } from './logic/catalog/rights';
import type { TopicScope, TopicSummaryPart } from './logic/topic-summary';

export interface Paged<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export type StatusCounts = Record<ResultStatus, number>;

export interface ApiErrorBody {
  error: { code: string; message: string; details?: unknown };
}

// ---------------------------------------------------------------- users & projects

export interface UserRef {
  id: number;
  username: string;
  displayName: string;
}

export interface UserDTO extends UserRef {
  email: string | null;
  isAdmin: boolean;
  /** Lab technician: sees only the test stands. */
  isTechnician: boolean;
  /** Member of the server team, set by an administrator: edits the server features of the product catalog. */
  isServerTeam: boolean;
  isActive: boolean;
  mustChangePassword: boolean;
  lastLoginAt: string | null;
  createdAt: string;
}

export interface MembershipDTO {
  projectId: number;
  projectKey: string;
  projectName: string;
  role: ProjectRole;
}

export interface MeDTO {
  user: UserDTO;
  memberships: MembershipDTO[];
  /** A signature picture is saved (needed to sign test plans and reports). */
  hasSignature: boolean;
  /** The caller's own choices (null = the project default). */
  preferences: { deviceTableView: DeviceTableView | null; runListPercent: number | null };
  /** What the caller may do in the product catalog (it belongs to no project). */
  catalog: CatalogRights;
}

export interface ProjectDTO {
  id: number;
  key: string;
  name: string;
  description: string | null;
  docNoPattern: string;
  isArchived: boolean;
  /** Only leads can make cases `ready` (see review workflow). */
  requireCaseReview: boolean;
  /** Default view and row limits of the Device under test tables (defaults filled in). */
  deviceTableSettings: DeviceTableSettings;
  /** A defect open longer than this many days counts as "stuck" on the defects list. */
  defectStuckDays: number;
  /** Criteria of the release quality gate (defaults filled in). */
  releaseGate: ReleaseGate;
  /** Effective role of the caller (admins act as lead). */
  myRole: ProjectRole;
  createdAt: string;
  updatedAt: string;
}

export interface MemberDTO {
  user: UserRef;
  role: ProjectRole;
}

export interface ReleaseDTO {
  id: number;
  projectId: number;
  name: string;
  description: string | null;
  startDate: string | null;
  endDate: string | null;
  status: ReleaseStatus;
  /** The app version the release tests (`GET /app-versions`); null = none chosen. */
  appVersionId: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface BuildDTO {
  id: number;
  releaseId: number;
  name: string;
  notes: string | null;
  builtDate: string | null;
  /** Test runs and defects (found in or fixed in) that point at the build. */
  runCount: number;
  defectCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface NamedRef {
  id: number;
  name: string;
}

// ---------------------------------------------------------------- library

export interface FieldDef {
  key: string;
  label: string;
  type: FieldType;
  options?: string[];
  showInTable: boolean;
}

export interface SuiteDTO {
  id: number;
  projectId: number;
  name: string;
  prefix: string;
  description: string | null;
  /** Topic the suite belongs to (null = none; the suite name stands for it). */
  topic: string | null;
  fieldDefs: FieldDef[];
  envTemplate: string[];
  /** Labels of `envTemplate` shown on the run page (empty = the first ones). */
  envPins: string[];
  /** Template new cases of the suite start with (each case can still change it). */
  defaultTemplate: CaseTemplate;
  /** GUI-test suite: the Test run page keeps the older case panel for it. */
  isGuiTest: boolean;
  caseCount: number;
  sortOrder: number;
  isArchived: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SectionNode {
  id: number;
  suiteId: number;
  parentId: number | null;
  name: string;
  code: string | null;
  sortOrder: number;
  /** Cases directly in this section. */
  caseCount: number;
  /** Cases in this section and all descendants. */
  totalCount: number;
  children: SectionNode[];
}

export interface SectionTreeDTO {
  suiteId: number;
  /** Cases not in any section. */
  unsectionedCount: number;
  total: number;
  sections: SectionNode[];
}

/** One step: what to do and what should happen. */
export interface PlainStepDTO {
  action: string;
  expected: string;
}

/**
 * Step of a library case: written inline, or a reference to a shared step set — expanded here for
 * display (`missing: true` when the shared step was deleted; it then contributes no steps).
 */
export type CaseStepDTO =
  | ({ kind: 'step' } & PlainStepDTO)
  | {
      kind: 'shared';
      sharedStepId: number;
      name: string;
      steps: PlainStepDTO[];
      missing?: boolean;
    };

export interface CaseReviewDTO {
  /** Reviewer asked for (null = any lead). */
  reviewer: UserRef | null;
  requestedBy: UserRef | null;
  requestedAt: string | null;
  reviewedBy: UserRef | null;
  reviewedAt: string | null;
  /** Latest submit or decision note. */
  note: string | null;
}

export interface CaseRefDTO {
  id: number;
  suiteId: number;
  displayId: string;
  code: string | null;
  title: string;
}

/** One hit of the project-wide case search. */
export interface CaseSearchHit {
  id: number;
  displayId: string;
  code: string | null;
  title: string;
  status: CaseStatus;
  priority: CasePriority;
  suiteId: number;
  suiteName: string;
}

/** Best matches (title/code matches first) and the number of matching cases in the project. */
export interface CaseSearchResultDTO {
  items: CaseSearchHit[];
  total: number;
}

export interface TestCaseDTO {
  id: number;
  suiteId: number;
  sectionId: number | null;
  sectionPath: string[];
  seq: number;
  /** System id, e.g. `MBS-036`. */
  displayId: string;
  /** Team's own case code (Excel "No." / "Case ID"). */
  code: string | null;
  title: string;
  caseType: CaseType;
  /** Who answers for the case (default: the creator). */
  owner: UserRef | null;
  status: CaseStatus;
  priority: CasePriority;
  tags: string[];
  estimateMinutes: number | null;
  /** Requirement ids / Jira keys / spec references (free text). */
  references: string | null;
  /** `text`: procedure/expected are free text; `steps`: use `steps`. */
  template: CaseTemplate;
  steps: CaseStepDTO[];
  review: CaseReviewDTO;
  precondition: string | null;
  procedure: string | null;
  expected: string | null;
  remark: string | null;
  summaryGroup: string | null;
  custom: Record<string, string>;
  version: number;
  sortOrder: number;
  source: { fileName?: string; sheet?: string; row?: number } | null;
  createdBy: UserRef | null;
  updatedBy: UserRef | null;
  createdAt: string;
  updatedAt: string;
}

export interface SharedStepDTO {
  id: number;
  projectId: number;
  name: string;
  description: string | null;
  steps: PlainStepDTO[];
  version: number;
  /** Library cases (not deleted) that reference this shared step. */
  usageCount: number;
  createdBy: UserRef | null;
  updatedBy: UserRef | null;
  createdAt: string;
  updatedAt: string;
}

export interface SharedStepDetailDTO extends SharedStepDTO {
  usedBy: CaseRefDTO[];
}

/** Named, reusable selection of cases of one suite. */
export interface CaseSetDTO {
  id: number;
  suiteId: number;
  suiteName: string;
  name: string;
  description: string | null;
  /** Cases of the set that are still live (not deleted). */
  caseCount: number;
  createdBy: UserRef | null;
  updatedBy: UserRef | null;
  createdAt: string;
  updatedAt: string;
}

export interface CaseSetCaseDTO extends CaseRefDTO {
  status: CaseStatus;
  /** Deleted from the library: kept in the list, never added to a run. */
  deleted: boolean;
}

export interface CaseSetDetailDTO extends CaseSetDTO {
  /** In library tree order. */
  cases: CaseSetCaseDTO[];
}

export interface TagCountDTO {
  tag: string;
  count: number;
}

export interface CaseVersionDTO {
  version: number;
  data: Record<string, unknown>;
  changedBy: UserRef | null;
  changedAt: string;
}

export interface CaseRunHistoryItem {
  runCaseId: number;
  runId: number;
  runCode: string;
  planId: number;
  planDocNo: string;
  planTitle: string;
  releaseName: string | null;
  status: ResultStatus;
  actualResult: string | null;
  executedBy: UserRef | null;
  executedAt: string | null;
}

// ---------------------------------------------------------------- plans & runs

export interface EnvEntryDTO {
  label: string;
  value: string;
}

export interface AttachmentDTO {
  id: string;
  entityType: AttachmentEntityType;
  entityId: number | null;
  /** Run-case files only: 0-based step the file belongs to; null = the whole case. */
  stepIndex: number | null;
  /** Defect files only: which screen the picture shows; null = plain file. */
  role: AttachmentRole | null;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  /** Who added the file here, and may delete it. */
  createdBy: UserRef | null;
  /** Files copied into a defect only: who attached the original; null = not a copy, or not known. */
  originalBy: UserRef | null;
  createdAt: string;
  /** Relative download URL. */
  url: string;
}

export interface RunRef {
  id: number;
  code: string;
}

export interface RunSummaryDTO {
  id: number;
  code: string;
  scenario: string | null;
  suiteName: string;
  environment: EnvEntryDTO[];
  counts: StatusCounts;
  judgement: Judgement | null;
  /** Set when this run is a re-run of another run. */
  sourceRun: RunRef | null;
  time: RunTimeDTO;
}

export interface PlanDTO {
  id: number;
  projectId: number;
  release: NamedRef | null;
  docNo: string;
  title: string;
  purpose: string | null;
  testMethod: string | null;
  judgementCriteria: string | null;
  rawDataPath: string | null;
  reportMode: ReportMode;
  /** Planned first and last day of testing (YYYY-MM-DD). */
  startDate: string | null;
  dueDate: string | null;
  overallJudgement: Judgement | null;
  judgementNote: string | null;
  suggestedJudgement: Judgement | null;
  status: PlanStatus;
  completedAt: string | null;
  completedBy: UserRef | null;
  templateId: number | null;
  signedCopy: AttachmentDTO | null;
  counts: StatusCounts;
  /** Sum of the time of its runs. */
  time: RunTimeDTO;
  runs: RunSummaryDTO[];
  createdBy: UserRef | null;
  createdAt: string;
  updatedAt: string;
}

/** Time recorded on a run (seconds): hands-on time of the cases, counted waiting, logged outside cases. */
export interface RunTimeDTO {
  elapsedSec: number;
  waitingSec: number;
  loggedSec: number;
}

export interface TimeEntryDTO {
  id: number;
  runId: number;
  user: UserRef | null;
  kind: TimeEntryKind;
  seconds: number;
  note: string | null;
  /** Day the work was done (`YYYY-MM-DD`). */
  date: string;
  createdAt: string;
}

export interface RunDTO {
  id: number;
  planId: number;
  planDocNo: string;
  planTitle: string;
  planStatus: PlanStatus;
  /** Release of the plan: the run's build is chosen among its builds. */
  planReleaseId: number | null;
  suite: {
    id: number;
    name: string;
    prefix: string;
    fieldDefs: FieldDef[];
    /** Topic of the suite (heading in the test plan); null = none. */
    topic: string | null;
    /** Position of the suite in the library (orders the topics and suites of a plan). */
    sortOrder: number;
    /** GUI-test suite: the Test run page shows the older case panel. */
    isGuiTest: boolean;
    /** The suite's pinned environment labels. */
    envPins: string[];
  };
  code: string;
  scenario: string | null;
  environment: EnvEntryDTO[];
  tester: UserRef | null;
  testedDate: string | null;
  /** Date the run should be finished; null = no deadline. */
  dueDate: string | null;
  judgement: Judgement | null;
  judgementNote: string | null;
  remark: string | null;
  /** Document number of the run's test report ('' = not set). */
  reportDocNo: string;
  sortOrder: number;
  counts: StatusCounts;
  suggestedJudgement: Judgement | null;
  sourceRun: RunRef | null;
  build: NamedRef | null;
  /** Sum of case estimates; remaining = untested run cases only. */
  estimate: { totalMinutes: number; remainingMinutes: number };
  time: RunTimeDTO;
  createdAt: string;
  updatedAt: string;
}

/** Runs of one sub topic (suite) that match the list filters of `GET …/runs/groups`. */
export interface RunSuiteGroupDTO {
  suiteId: number;
  name: string;
  /** Number of matching runs. */
  count: number;
  /** Result counts summed over those runs. */
  counts: StatusCounts;
}

/** Runs of one topic (the suite's topic, or the suite's own name when it has none). */
export interface RunTopicGroupDTO {
  topic: string;
  count: number;
  counts: StatusCounts;
  suites: RunSuiteGroupDTO[];
}

/** `GET …/runs/groups`: every matching run counted once, by Topic → Sub topic. */
export interface RunGroupsDTO {
  total: number;
  topics: RunTopicGroupDTO[];
}

/** Step of a run case snapshot (shared steps flattened in place). */
export interface RunStepDTO {
  action: string;
  expected: string;
  /** Name of the shared step this step came from. */
  sharedStepName: string | null;
}

export interface StepResultDTO {
  status: ResultStatus;
  actual: string;
}

export interface RunCaseDTO {
  id: number;
  runId: number;
  testCaseId: number | null;
  displayId: string;
  code: string | null;
  title: string;
  caseType: CaseType;
  sectionPath: string[];
  priority: CasePriority;
  tags: string[];
  estimateMinutes: number | null;
  references: string | null;
  template: CaseTemplate;
  precondition: string | null;
  procedure: string | null;
  expected: string | null;
  /** Snapshot steps (empty for `text` cases). */
  steps: RunStepDTO[];
  caseRemark: string | null;
  summaryGroup: string | null;
  custom: Record<string, string>;
  sortOrder: number;
  /** Explicit assignee; null = the run's tester. */
  assignee: UserRef | null;
  status: ResultStatus;
  actualResult: string | null;
  resultRemark: string | null;
  executedBy: UserRef | null;
  executedAt: string | null;
  elapsedSec: number | null;
  /** Counted time away from the keyboard, kept apart from `elapsedSec`. */
  waitingSec: number | null;
  /** Index-aligned with `steps`; null when no step results were recorded. */
  stepResults: StepResultDTO[] | null;
  defectCount: number;
  attachmentCount: number;
  /** Id of the newest history entry (null = nothing was ever recorded). Sent back when saving. */
  lastResultId: number | null;
  /** When the row last changed (an undo leaves a newer row with an older `lastResultId`). */
  updatedAt: string;
}

/** Answer of a save: the run case as it is now and the history entry this save made. */
export interface SavedRunCaseDTO extends RunCaseDTO {
  savedResultId: number;
}

/** `details` of 409 RESULT_CHANGED: the newest result, which the sender had not seen. */
export interface ResultConflictDetails {
  result: (ResultHistoryDTO & { clientKey: string | null }) | null;
}

/** A case a bulk update left alone because somebody recorded it since it was seen. */
export interface BulkChangedCase {
  runCaseId: number;
  displayId: string;
  status: ResultStatus;
  lastResultId: number | null;
  executedBy: UserRef | null;
}

export interface BulkResultDTO {
  affected: number;
  changed: BulkChangedCase[];
  /** Cases left alone under scope `untested` because they are not untested any more. */
  skipped: number;
  /** The history entries made (also of an earlier try of the same save): what Undo takes back. */
  resultIds: number[];
}

export interface UndoResultsDTO {
  /** Cases whose result is taken back; `lastResultId` = the newest one left (null = none). */
  undone: { runCaseId: number; lastResultId: number | null }[];
  /** Cases left as they are: something was recorded on top, or the result is not the caller's. */
  skipped: { runCaseId: number; displayId: string }[];
}

export interface ResultHistoryDTO {
  id: number;
  status: ResultStatus;
  actualResult: string | null;
  remark: string | null;
  elapsedSec: number | null;
  waitingSec: number | null;
  stepResults: StepResultDTO[] | null;
  source: ResultSource;
  executedBy: UserRef | null;
  executedAt: string;
  /** Set when the person took the result back; it counts nowhere. */
  undoneAt: string | null;
}

export interface DefectRef {
  id: number;
  key: string;
  title: string;
  status: DefectStatus;
  severity: DefectSeverity;
}

export interface RunCaseDetailDTO extends RunCaseDTO {
  history: ResultHistoryDTO[];
  attachments: AttachmentDTO[];
  defects: DefectRef[];
  /** The same library case in other runs (newest first). */
  otherRuns: CaseRunHistoryItem[];
  /** Who wrote the library case (null when unknown or the case was deleted). */
  caseCreatedBy: UserRef | null;
  /** Who answers for the library case; testers ask this person about it. */
  caseOwner: UserRef | null;
}

export interface MatrixRowDTO {
  run: { id: number; code: string; scenario: string | null; environment: EnvEntryDTO[] };
  cells: (MatrixCell | null)[];
}

export interface MatrixDTO {
  groupBy: MatrixGroupBy;
  groups: string[];
  rows: MatrixRowDTO[];
}

// ---------------------------------------------------------------- defects & collaboration

export interface DefectLinkDTO {
  id: number;
  runCaseId: number | null;
  testCaseId: number | null;
  runId: number | null;
  runCode: string | null;
  planId: number | null;
  planDocNo: string | null;
  caseDisplayId: string | null;
  caseCode: string | null;
  caseTitle: string | null;
  resultStatus: ResultStatus | null;
  /** 0-based step of the run case the defect was logged from; null = the whole case. */
  sourceStepIndex: number | null;
}

export interface DefectListItem {
  id: number;
  key: string;
  title: string;
  severity: DefectSeverity;
  priority: DefectPriority;
  status: DefectStatus;
  assignee: UserRef | null;
  /** Team asked to fix it; choosing a team assigns the team's lead. */
  fixingTeam: NamedRef | null;
  release: NamedRef | null;
  foundInBuild: NamedRef | null;
  fixedInBuild: NamedRef | null;
  linkSummary: string | null;
  /** Linked Jira issue key and its last synced status. */
  externalKey: string | null;
  externalStatus: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DefectDTO extends DefectListItem {
  projectId: number;
  description: string | null;
  steps: string | null;
  expected: string | null;
  actual: string | null;
  reporter: UserRef | null;
  foundIn: string | null;
  fixedIn: string | null;
  environment: string | null;
  externalUrl: string | null;
  externalSyncedAt: string | null;
  resolvedAt: string | null;
  closedAt: string | null;
  links: DefectLinkDTO[];
  /** Step (0-based) of the first linked run case the defect was logged from; null = none. */
  sourceStepIndex: number | null;
  attachments: AttachmentDTO[];
  allowedTransitions: DefectStatus[];
}

/** A team that fixes defects (e.g. App, Firmware); its lead gets the defects sent to the team. */
export interface DefectTeamDTO {
  id: number;
  name: string;
  lead: UserRef | null;
  /** The people of the team, the lead first (a lead is always a member), then by name. */
  members: UserRef[];
  /** Defects sent to this team that are not closed yet. */
  openDefects: number;
}

export interface CommentDTO {
  id: number;
  entityType: CommentEntityType;
  entityId: number;
  body: string;
  author: UserRef | null;
  createdAt: string;
  updatedAt: string;
  /** Top-level comment this one replies to (test report comments only). */
  parentId: number | null;
  /** Cell of the test plan table it points at (`row:<id>:<field>`, `topic:<id>`). */
  anchor: string | null;
  /** When a test report comment was marked fixed; null = open. */
  resolvedAt: string | null;
  resolvedBy: UserRef | null;
}

/** One signed box of a document (Make / Check / Approve). */
export interface SignSlotDTO {
  by: UserRef | null;
  at: string;
  /** Approve signed by an admin for this manager. */
  for: UserRef | null;
}

/** Review of one test report (topic of a plan) or of the test plan document (`topic = '@plan'`). */
export interface ReportReviewDTO {
  /** Null until someone approves or comments. */
  id: number | null;
  topic: string;
  status: ReviewStatus;
  approvedBy: UserRef | null;
  approvedAt: string | null;
  /** Set when a change sent an approved report back to review. */
  changedAfterApprovalAt: string | null;
  changedBy: UserRef | null;
  changeNote: string;
  /** Open (not fixed) comment threads. */
  openComments: number;
  made: SignSlotDTO | null;
  checked: SignSlotDTO | null;
  approved: SignSlotDTO | null;
  /** All three boxes signed. */
  complete: boolean;
}

export interface ActivityDTO {
  id: number;
  entityType: string;
  entityId: number | null;
  action: string;
  summary: string;
  user: UserRef | null;
  createdAt: string;
}

// ---------------------------------------------------------------- dashboard

export interface AttentionItemDTO {
  runCaseId: number;
  status: 'ng' | 'ok_cond';
  displayId: string;
  code: string | null;
  title: string;
  actualResult: string | null;
  resultRemark: string | null;
  runId: number;
  runCode: string;
  planId: number;
  planDocNo: string;
  executedBy: UserRef | null;
  executedAt: string | null;
  defect: DefectRef | null;
}

/** Results of the runs tested on one build of the dashboard's release. */
export interface BuildSummaryDTO {
  build: NamedRef;
  runCount: number;
  counts: StatusCounts;
  /** Open defects found in the build. */
  openDefects: number;
}

export type ReadinessState =
  'no_cases' | 'done' | 'no_deadline' | 'on_track' | 'at_risk' | 'overdue';

/** Whether the untested cases of the open plans can be finished by the release end date. */
export interface ReadinessDTO {
  state: ReadinessState;
  /** Run cases of the plans in scope that are not completed. */
  total: number;
  /** Of those, not tested yet. */
  remaining: number;
  /** Estimated minutes of the remaining cases (cases without an estimate count as 0). */
  remainingMinutes: number;
  /** Cases with a result in the last 7 days (REPORT_TIMEZONE days, today included). */
  executedLast7Days: number;
  /** Average per calendar day over those 7 days. */
  perDay: number;
  /** Release end date (`YYYY-MM-DD`) or null. */
  endDate: string | null;
  /** Calendar days from today to the end date; negative once it has passed; null without one. */
  daysLeft: number | null;
  /** Day the remaining cases are done at the current pace; null when nothing was tested lately. */
  projectedDate: string | null;
}

/** A failed case of a resolved defect that is not yet tested on the build with the fix. */
export interface RetestCaseDTO {
  runCaseId: number;
  displayId: string;
  title: string;
  runId: number;
  runCode: string;
  planId: number;
  planDocNo: string;
  planStatus: PlanStatus;
  /** A run on the fix build that holds this case but has no result yet. */
  scheduledRun: { id: number; code: string } | null;
}

/** A resolved defect whose fix build has not been tested on its failed cases. */
export interface RetestItemDTO {
  defect: DefectRef & { externalKey: string | null };
  fixedInBuild: NamedRef;
  cases: RetestCaseDTO[];
}

export interface DashboardDTO {
  release: ReleaseDTO | null;
  releases: ReleaseDTO[];
  /** Builds of the release with their results, newest first (empty without a release). */
  builds: BuildSummaryDTO[];
  readiness: ReadinessDTO;
  /** Resolved defects with a fix build in this release that still await a retest there. */
  retest: { total: number; items: RetestItemDTO[] };
  kpis: {
    planCount: number;
    plansByStatus: Record<PlanStatus, number>;
    counts: StatusCounts;
    openDefects: number;
    openDefectsBySeverity: Record<DefectSeverity, number>;
  };
  plans: PlanDTO[];
  attention: AttentionItemDTO[];
  openDefects: DefectListItem[];
  /** Progress per test topic (`Suite.topic`, else the suite name) of the plans in scope. */
  topics: DashboardTopicDTO[];
  /** Runs of open plans that are past their due date or due within `DUE_SOON_DAYS`, not done. */
  dueRuns: { total: number; items: DashboardDueRunDTO[] };
  /** Requirements of the table with their latest results in scope (release or project). */
  requirements: DashboardRequirementsDTO;
}

export interface DashboardTopicDTO {
  topic: string;
  suites: number;
  runs: number;
  counts: StatusCounts;
  state: TopicState;
  /** Earliest due date of its open runs (`isRunOpen`, `YYYY-MM-DD`). */
  dueDate: string | null;
  overdue: boolean;
}

export interface DashboardDueRunDTO {
  id: number;
  code: string;
  scenario: string | null;
  planId: number;
  planDocNo: string;
  topic: string;
  tester: UserRef | null;
  dueDate: string;
  /** Calendar days from today to the due date; negative = overdue. */
  daysLeft: number;
  counts: StatusCounts;
}

/**
 * Status of each requirement from the latest results of its cases: not covered (no case), failing
 * (a case NG or blocked), in progress (a case untested or never run), else passing.
 */
export interface DashboardRequirementsDTO {
  total: number;
  passing: number;
  failing: number;
  inProgress: number;
  notCovered: number;
  needsReview: number;
}

// ---------------------------------------------------------------- my work

/** A run case waiting for me (open plans only). */
export interface MyWorkItemDTO {
  runCaseId: number;
  displayId: string;
  code: string | null;
  title: string;
  status: Extract<ResultStatus, 'untested' | 'ng' | 'blocked'>;
  priority: CasePriority;
  estimateMinutes: number | null;
  runId: number;
  runCode: string;
  planId: number;
  planDocNo: string;
  release: NamedRef | null;
  build: NamedRef | null;
  /** Due date of the run (`YYYY-MM-DD`). */
  dueDate: string | null;
  /** Who created the run (who handed the work over). */
  from: UserRef | null;
}

/** Results I recorded in the period for one release / build. */
export interface MyWorkGroupDTO {
  release: NamedRef | null;
  build: NamedRef | null;
  /** Run cases with a result in the period (each counted once, by its latest result). */
  executed: number;
  counts: StatusCounts;
  elapsedSec: number;
}

export interface MyWorkDayDTO {
  /** `YYYY-MM-DD` in the report timezone. */
  date: string;
  executed: number;
  elapsedSec: number;
}

export interface MyWorkDTO {
  user: UserRef;
  timezone: string;
  range: MyWorkRange;
  /** First and last day of the period (inclusive, `YYYY-MM-DD`). */
  from: string;
  to: string;
  assigned: {
    untested: number;
    ng: number;
    blocked: number;
    total: number;
    remainingEstimateMinutes: number;
    /** NG first, then blocked, then untested; by priority inside each. */
    items: MyWorkItemDTO[];
    truncated: boolean;
  };
  summary: {
    executed: number;
    counts: StatusCounts;
    elapsedSec: number;
    /** Counted waiting time of the results in the period. */
    waitingSec: number;
    /** Time I logged outside the cases in the period. */
    loggedSec: number;
    days: MyWorkDayDTO[];
    groups: MyWorkGroupDTO[];
    /** Defects I reported in the period. */
    defects: DefectRef[];
  };
}

// ---------------------------------------------------------------- import

export interface ImportSheetInfo {
  name: string;
  state: 'visible' | 'hidden' | 'veryHidden';
  rowCount: number;
  columnCount: number;
}

export interface ImportColumnInfo {
  col: number;
  letter: string;
  header: string;
  /** Number of sheet columns covered by a merged header cell. */
  span: number;
  samples: string[];
  suggested: { target: ImportTarget; customKey?: string; newFieldLabel?: string };
}

export interface ImportEnvBlock {
  labels: string[];
  /** One entry per value column found next to the labels (several devices side by side). */
  columns: string[][];
}

export interface ImportAnalysisDTO {
  uploadId: string;
  fileName: string;
  sheets: ImportSheetInfo[];
  sheet: string;
  headerRow: number;
  headerCandidates: number[];
  layout: ImportLayout;
  columns: ImportColumnInfo[];
  envBlock: ImportEnvBlock | null;
  dataRowCount: number;
}

export interface ImportWarningDTO {
  kind:
    | 'section_filled_down'
    | 'type_defaulted'
    | 'unknown_type'
    | 'unknown_priority'
    | 'unknown_estimate'
    | 'continuation_row'
    | 'duplicate_code_in_file'
    | 'existing_code'
    | 'empty_title'
    | 'truncated';
  message: string;
  count: number;
  rows: number[];
}

export interface ImportPreviewCaseDTO {
  row: number;
  sectionPath: string[];
  code: string | null;
  title: string;
  caseType: CaseType;
  priority: CasePriority;
  tags: string[];
  estimateMinutes: number | null;
  references: string | null;
  precondition: string | null;
  procedure: string | null;
  expected: string | null;
  remark: string | null;
  summaryGroup: string | null;
  custom: Record<string, string>;
  action: 'create' | 'update' | 'skip';
}

export interface ImportPreviewDTO {
  counts: {
    cases: number;
    create: number;
    update: number;
    skip: number;
    sections: number;
    newSections: number;
    newFields: number;
  };
  newFields: { key: string; label: string }[];
  warnings: ImportWarningDTO[];
  sample: ImportPreviewCaseDTO[];
}

export interface ImportResultDTO {
  importId: number;
  suiteId: number;
  created: number;
  updated: number;
  skipped: number;
  sectionsCreated: number;
  fieldsCreated: number;
  warnings: ImportWarningDTO[];
}

export interface ImportRecordDTO {
  id: number;
  kind: ImportKind;
  suite: NamedRef | null;
  /** Target run of a JUnit import. */
  run: RunRef | null;
  fileName: string;
  sheet: string;
  /** null for JUnit imports. */
  layout: ImportLayout | null;
  stats: Record<string, number>;
  createdBy: UserRef | null;
  createdAt: string;
}

// ---------------------------------------------------------------- report templates

export interface TemplateDTO {
  id: number;
  projectId: number;
  suiteId: number | null;
  name: string;
  description: string | null;
  fileName: string;
  runSheet: string | null;
  isDefault: boolean;
  builtIn: boolean;
  createdBy: UserRef | null;
  createdAt: string;
  updatedAt: string;
}

export interface TemplateCheckDTO {
  placeholders: string[];
  unknown: string[];
  sheets: string[];
  runSheetFound: boolean;
}

// ---------------------------------------------------------------- run report (PractiTest-style)

export interface RunReportCaseDTO {
  runCaseId: number;
  displayId: string;
  code: string | null;
  title: string;
  sectionPath: string[];
  caseType: CaseType;
  priority: CasePriority;
  status: ResultStatus;
  assignee: UserRef | null;
  executedBy: UserRef | null;
  executedAt: string | null;
  elapsedSec: number | null;
  actualResult: string | null;
  resultRemark: string | null;
  /** Steps with their results (step-by-step cases only). */
  steps: (RunStepDTO & { status: ResultStatus; actual: string })[];
  defects: (DefectRef & { externalKey: string | null })[];
}

export interface RunReportDTO {
  generatedAt: string;
  generatedBy: UserRef;
  timezone: string;
  project: { id: number; key: string; name: string };
  plan: { id: number; docNo: string; title: string; status: PlanStatus; release: NamedRef | null };
  run: {
    id: number;
    code: string;
    scenario: string | null;
    build: NamedRef | null;
    suite: { id: number; name: string; prefix: string };
    environment: EnvEntryDTO[];
    tester: UserRef | null;
    testedDate: string | null;
    judgement: Judgement | null;
    judgementNote: string | null;
    suggestedJudgement: Judgement | null;
    remark: string | null;
    sourceRun: RunRef | null;
    createdAt: string;
  };
  firstExecutedAt: string | null;
  lastExecutedAt: string | null;
  estimate: { totalMinutes: number; remainingMinutes: number };
  /** Sum of recorded elapsed seconds. */
  actualDurationSec: number;
  counts: StatusCounts;
  passRate: number | null;
  progress: number;
  /** Counts per top-level section path (in tree order). */
  sections: { path: string[]; counts: StatusCounts }[];
  cases: RunReportCaseDTO[];
  /** Distinct defects linked to this run's cases. */
  defects: (DefectRef & { externalKey: string | null; externalStatus: string | null })[];
}

// ---------------------------------------------------------------- automation (JUnit)

export interface JunitImportItemDTO {
  runCaseId: number;
  displayId: string;
  title: string;
  previous: ResultStatus;
  status: ResultStatus;
  /** Number of JUnit test cases mapped onto this run case (worst status wins). */
  tests: number;
  /** The library case was created by this import (`createMissing`). */
  created: boolean;
}

export interface JunitUnmatchedDTO {
  name: string;
  classname: string | null;
  status: ResultStatus;
  reason: 'no_match' | 'ambiguous';
}

export interface JunitImportResultDTO {
  dryRun: boolean;
  /** Import record id (null on dry runs). */
  importId: number | null;
  fileName: string;
  totals: {
    tests: number;
    matched: number;
    unmatched: number;
    updatedRunCases: number;
    createdCases: number;
  };
  /** Statuses applied, counted per run case. */
  counts: StatusCounts;
  /** First 2000 affected run cases. */
  items: JunitImportItemDTO[];
  /** First 500 unmatched tests. */
  unmatched: JunitUnmatchedDTO[];
}

// ---------------------------------------------------------------- reports

export interface TrendPointDTO {
  /** `YYYY-MM-DD` in the report timezone. */
  date: string;
  /** Results recorded that day (untested excluded). */
  executed: number;
  byStatus: StatusCounts;
  /** Untested run cases in scope at the end of the day. */
  remaining: number;
  /** Pass rate of the latest result per run case at the end of the day. */
  passRate: number | null;
}

export interface ReportTrendDTO {
  from: string;
  to: string;
  timezone: string;
  /** Run cases in scope now. */
  total: number;
  points: TrendPointDTO[];
}

export interface WorkloadRowDTO {
  /** null = unassigned (no assignee and no run tester). */
  user: UserRef | null;
  runCases: number;
  untested: number;
  executed: number;
  ng: number;
  remainingEstimateMinutes: number;
  executedLast7Days: number;
  /**
   * Runs of open plans the person holds: they are its tester or a case in it is assigned to them. A
   * run of two people counts for both (each once: `TopicsDTO.openRuns`). On the row without a user:
   * the runs without a tester.
   */
  runs: number;
  /** Those of `runs` that still have an untested case (or no case yet), no matter whose it is. */
  unfinishedRuns: number;
}

/** Runs of the plans that are not completed, each counted once. */
export interface OpenRunsDTO {
  runs: number;
  /** With an untested case, or without cases. */
  unfinishedRuns: number;
  /** Not finished and without a tester (`runNeedsTester`). */
  toHandOut: number;
}

/** Progress of a run, a suite or a topic, from its results (no one sets it by hand). */
export type TopicState = 'not_started' | 'in_progress' | 'done';

export interface TopicRunDTO {
  id: number;
  code: string;
  scenario: string | null;
  planId: number;
  planDocNo: string;
  planStatus: PlanStatus;
  tester: UserRef | null;
  build: NamedRef | null;
  dueDate: string | null;
  /**
   * Past the due date (report time zone) while cases of the run are untested, no matter whose they
   * are; never in a completed plan (`isRunOverdue`).
   */
  overdue: boolean;
  /** With a person's list: only the cases that are theirs (`total` can be 0 for the run's tester). */
  counts: StatusCounts;
  total: number;
  /** Of the cases in `counts`. */
  remainingEstimateMinutes: number;
  /** Every case of the run; without a person the same as `counts` and `total`. */
  runCounts: StatusCounts;
  runTotal: number;
  /** State of the whole run (from `runCounts`), also in a person's list. */
  state: TopicState;
}

export interface TopicSuiteDTO {
  suite: { id: number; name: string; prefix: string };
  runs: TopicRunDTO[];
  /** Sums of the runs listed: `counts` / `total` of the person's cases, `runCounts` / `runTotal` of all. */
  counts: StatusCounts;
  total: number;
  runCounts: StatusCounts;
  runTotal: number;
  /** From the states of the runs (`combinedTopicState`): done only when every run is. */
  state: TopicState;
  /** Earliest due date of the runs that are still open (`isRunOpen`). */
  dueDate: string | null;
  overdue: boolean;
}

export interface TopicGroupDTO {
  /** The suite's topic, or the suite name when it has none. */
  topic: string;
  suites: TopicSuiteDTO[];
  /** As in `TopicSuiteDTO`. */
  counts: StatusCounts;
  total: number;
  runCounts: StatusCounts;
  runTotal: number;
  state: TopicState;
}

export interface TopicsDTO {
  release: NamedRef | null;
  releases: NamedRef[];
  /** null = every run of the release. */
  user: UserRef | null;
  timezone: string;
  topics: TopicGroupDTO[];
  /**
   * Every topic with its sub-topics that have runs in this list, before the topic / suite filter
   * is applied (so the filter can still offer the other choices).
   */
  filterOptions: Array<{ topic: string; suites: Array<{ id: number; name: string }> }>;
  /**
   * The whole release, whichever person, topic or suite is asked for; null for people who may not
   * see the team. Runs of completed plans are listed in `topics` but not counted here.
   */
  openRuns: OpenRunsDTO | null;
  /**
   * Suites with no run in the release (nothing to hand out yet), also with a person chosen; empty for
   * people who may not see the team.
   */
  suitesWithoutRuns: Array<{ id: number; name: string; topic: string }>;
}

/** The run after it was handed to a person (or taken back). */
export interface AssignRunResultDTO {
  runId: number;
  testerId: number | null;
  /** YYYY-MM-DD, null when the run has no due date. */
  dueDate: string | null;
}

export interface DefectReportDTO {
  byStatus: Record<DefectStatus, number>;
  bySeverity: Record<DefectSeverity, number>;
  openBySeverity: Record<DefectSeverity, number>;
  trend: { date: string; opened: number; closed: number; open: number }[];
  byAssignee: { user: UserRef | null; open: number }[];
  /** Library cases with the most linked defects (top 10). */
  topCases: { testCaseId: number; displayId: string; title: string; defectCount: number }[];
}

/** Defects of one release / build / platform / topic and how often they came back. */
export interface ReopenGroupDTO {
  /** Name of the release, build, platform or topic; empty when the defects do not say. */
  value: string;
  /** All defects in the group. */
  defects: number;
  /** Defects reopened at least once. */
  reopenedDefects: number;
  /** Times they were reopened. */
  reopens: number;
}

export interface ReopenedDefectDTO {
  id: number;
  key: string;
  title: string;
  status: DefectStatus;
  severity: DefectSeverity;
  reopens: number;
  lastReopenedAt: string;
  release: string | null;
  build: string | null;
  platform: string | null;
  topic: string | null;
}

/** Defect reopen counts, counted from the status changes in the activity log. */
export interface ReopenReportDTO {
  totals: {
    defects: number;
    /** Defects reopened at least once. */
    reopenedDefects: number;
    /** Times defects were reopened. */
    reopens: number;
    /** Defects reopened two or more times. */
    repeatedDefects: number;
  };
  byRelease: ReopenGroupDTO[];
  byBuild: ReopenGroupDTO[];
  byPlatform: ReopenGroupDTO[];
  byTopic: ReopenGroupDTO[];
  /** Defects reopened two or more times, most first. */
  repeated: ReopenedDefectDTO[];
}

export interface ReleaseComparisonRowDTO {
  release: {
    id: number;
    name: string;
    status: ReleaseStatus;
    startDate: string | null;
    endDate: string | null;
  };
  planCount: number;
  runCount: number;
  counts: StatusCounts;
  passRate: number | null;
  progress: number;
  defectsTotal: number;
  defectsOpen: number;
  judgements: Record<Judgement | 'none', number>;
}

export interface CoverageRowDTO {
  suite: { id: number; name: string; prefix: string };
  /** Library cases that are not deprecated. */
  cases: number;
  byPriority: Record<CasePriority, number>;
  /** Cases with at least one run case in scope. */
  inScope: number;
  /** Latest run case in scope is executed. */
  executed: number;
  /** Latest result OK / OK w/ cond. */
  passed: number;
  /** Latest result NG / Blocked. */
  failed: number;
  /** No run case in scope. */
  neverRun: number;
}

/** Lists of values behind the environment labels of the project's runs. */
/** Result of renaming an environment list or value. */
export interface RenameEnvResultDTO {
  dimensions: EnvDimension[];
  updatedRuns: number;
  updatedSuites: number;
  updatedViews: number;
}

export interface EnvDimensionsDTO {
  dimensions: EnvDimension[];
}

/** The project's device library. */
export type DeviceLibraryDTO = DeviceLibrary;

/** A run environment value whose label has no type, or whose type has no such item. */
export interface UnlistedValueDTO {
  label: string;
  value: string;
  /** Number of runs (and sessions) that use it. */
  runs: number;
}

export interface UnlistedValuesDTO {
  values: UnlistedValueDTO[];
}

/** Runs whose environment holds the type or value about to be renamed (and the ones left alone). */
export interface RenamePreviewDTO {
  /** Runs that would change. */
  runs: number;
  /** Matching runs of completed plans, which stay as signed. */
  skippedRuns: number;
}

export interface RenameLibraryResultDTO {
  library: DeviceLibrary;
  updatedRuns: number;
  updatedSuites: number;
  updatedViews: number;
}

export interface UpdatedRunsDTO {
  updatedRuns: number;
}

export interface NormalizeRunsResultDTO {
  /** Runs whose environment was respelled. */
  updatedRuns: number;
  /** Values added to the lists. */
  addedValues: number;
}

/** Why a case counts for a requirement: linked in the requirements table, cited in its refs, or both. */
export type RequirementVia = 'linked' | 'refs' | 'both';

export interface RequirementListItemDTO {
  id: number;
  /** Canonical key, the same spelling cases use in their references. */
  key: string;
  title: string;
  source: RequirementSource;
  sourceRef: string | null;
  externalUrl: string | null;
  /** Jira status at the last refresh. */
  externalStatus: string | null;
  syncedAt: string | null;
  /** Cases linked in the table or citing the key. */
  caseCount: number;
  /** The title or description changed after the cases were last confirmed to fit. */
  needsReview: boolean;
  /** When the text last changed (null = never since it was created). */
  textChangedAt: string | null;
  updatedAt: string;
}

export interface RequirementCaseDTO {
  id: number;
  displayId: string;
  title: string;
  suite: { id: number; name: string };
  via: RequirementVia;
}

export interface RequirementDTO extends RequirementListItemDTO {
  projectId: number;
  description: string | null;
  cases: RequirementCaseDTO[];
  createdBy: UserRef | null;
  createdAt: string;
}

export interface RequirementImportColumnDTO {
  col: number;
  letter: string;
  header: string;
  samples: string[];
  /** Field the header looks like (null = none). */
  suggested: 'key' | 'title' | 'description' | 'sourceRef' | null;
}

export interface RequirementImportAnalysisDTO {
  uploadId: string;
  fileName: string;
  sheets: ImportSheetInfo[];
  sheet: string;
  headerRow: number;
  headerCandidates: number[];
  columns: RequirementImportColumnDTO[];
  dataRowCount: number;
}

export interface RequirementImportRowDTO {
  /** Sheet row number. */
  row: number;
  key: string;
  title: string;
  action: 'create' | 'update' | 'skip' | 'invalid';
  reason: string | null;
}

export interface RequirementImportPreviewDTO {
  create: number;
  update: number;
  skip: number;
  invalid: number;
  /** The sheet was longer than the import limit. */
  truncated: boolean;
  /** The first rows of the file with what would happen to each. */
  rows: RequirementImportRowDTO[];
}

export interface RequirementImportResultDTO {
  created: number;
  updated: number;
  skipped: number;
  invalid: number;
}

export interface RequirementJiraResultDTO {
  created: number;
  updated: number;
  /** Requested keys Jira did not return (wrong key or no access). */
  missing: string[];
}

export interface TraceRequirementDTO {
  id: number;
  title: string;
  source: RequirementSource;
  externalUrl: string | null;
  externalStatus: string | null;
  needsReview: boolean;
}

/** A library case under a reference, with its latest result in scope. */
export interface TraceCaseDTO {
  id: number;
  displayId: string;
  title: string;
  suite: { id: number; name: string };
  /** Latest result in scope; null = never run. */
  status: ResultStatus | null;
  via: RequirementVia;
}

export interface TraceDefectDTO {
  id: number;
  key: string;
  title: string;
  status: DefectStatus;
  severity: DefectSeverity;
}

/** One requirement / Jira key / spec reference with the cases that cite it. */
export interface TraceabilityRowDTO {
  reference: string;
  /** The requirement of the table this reference is the key of; null = only written in cases. */
  requirement: TraceRequirementDTO | null;
  cases: TraceCaseDTO[];
  counts: {
    total: number;
    /** Latest result OK / OK w/ cond. */
    passed: number;
    /** Latest result NG / Blocked. */
    failed: number;
    /** Latest result Untested / N/T / N/A. */
    notExecuted: number;
    /** No run case in scope. */
    neverRun: number;
  };
  /** Defects linked to any of the cases. */
  defects: TraceDefectDTO[];
  openDefects: number;
}

export interface TraceabilityDTO {
  rows: TraceabilityRowDTO[];
  /** Live cases that cite no reference. */
  casesWithoutReference: number;
  totalCases: number;
}

/** One value of a summary dimension and the runs that carry it. */
export interface SummaryOptionDTO {
  /** Empty text = the dimension is not set on those runs. */
  value: string;
  runs: number;
}

/** A dimension the summary can filter or group by (environment label or built-in). */
export interface SummaryDimensionDTO {
  /** Environment label, or a built-in: `@topic`, `@suite`, `@run`, `@function`, `@release`, `@build`. */
  key: string;
  label: string;
  builtin: boolean;
  /** Values seen in the scope, given the filters on the other dimensions. */
  options: SummaryOptionDTO[];
}

export interface SummaryRunRefDTO {
  id: number;
  planId: number;
  code: string;
}

export interface SummaryCellDTO {
  /** Values on the row dimensions, outer first ('' = not set); [] when no row dimension. */
  row: string[];
  col: string[];
  counts: StatusCounts;
  runs: SummaryRunRefDTO[];
}

export interface SummaryDTO {
  dimensions: SummaryDimensionDTO[];
  rows: string[];
  cols: string[];
  /** Value combinations present, in order (each as long as `rows` / `cols`). */
  rowValues: string[][];
  colValues: string[][];
  cells: SummaryCellDTO[];
  totals: { counts: StatusCounts; runs: number };
  /** Runs in the scope before the filters. */
  scopeRuns: number;
}

// ---------------------------------------------------------------- exploratory sessions

export interface SessionListItemDTO {
  id: number;
  /** `EXP-<seq>` */
  key: string;
  title: string;
  status: SessionStatus;
  owner: UserRef | null;
  release: NamedRef | null;
  build: NamedRef | null;
  references: string | null;
  timeBoxMinutes: number | null;
  startedAt: string | null;
  endedAt: string | null;
  noteCount: number;
  defectCount: number;
  createdAt: string;
}

export interface SessionNoteDTO {
  id: number;
  kind: SessionNoteKind;
  body: string;
  author: UserRef | null;
  createdAt: string;
}

export interface SessionDefectDTO {
  id: number;
  key: string;
  title: string;
  status: DefectStatus;
  severity: DefectSeverity;
}

export interface SessionDTO extends SessionListItemDTO {
  projectId: number;
  charter: string | null;
  environment: EnvEntryDTO[];
  summary: string | null;
  createdBy: UserRef | null;
  /** Oldest first. */
  notes: SessionNoteDTO[];
  defects: SessionDefectDTO[];
}

/** One run on the schedule: when its plan starts, when the run is due, who has it. */
export interface ScheduleItemDTO {
  runId: number;
  planId: number;
  planDocNo: string;
  planTitle: string;
  /** A run of a completed plan is never late. */
  planStatus: PlanStatus;
  code: string;
  suite: string;
  /** Topic of the suite (null = none). */
  topic: string | null;
  tester: UserRef | null;
  /** First day: the plan's start date. */
  start: string | null;
  /** Last day: the run's due date, else the plan's. */
  due: string | null;
  counts: StatusCounts;
}

export interface ScheduleDTO {
  release: { id: number; name: string; startDate: string | null; endDate: string | null } | null;
  items: ScheduleItemDTO[];
}

/** What a case did between the two sides of a comparison. */
export const COMPARE_CHANGES = [
  'regression',
  'still_failing',
  'not_run',
  'newly_run',
  'fixed',
  'only_base',
  'only_target',
  'unchanged',
] as const;
export type CompareChange = (typeof COMPARE_CHANGES)[number];

/** A run or a build that can be compared (`value` is `run:<id>` or `build:<id>`). */
export interface CompareSideDTO {
  value: string;
  kind: 'run' | 'build';
  id: number;
  label: string;
  detail: string;
}

export interface CompareRowDTO {
  testCaseId: number;
  displayId: string;
  title: string;
  suite: string;
  /** Result on each side; null = the case is not in that run / build. */
  base: ResultStatus | null;
  target: ResultStatus | null;
  change: CompareChange;
}

export interface CompareDTO {
  base: CompareSideDTO;
  target: CompareSideDTO;
  rows: CompareRowDTO[];
  summary: Record<CompareChange, number>;
}

/** One build column of the "By build" matrix. */
export interface BuildMatrixBuildDTO {
  id: number;
  name: string;
  release: string;
  /** Latest result of each case on this build, counted by result. */
  counts: Record<ResultStatus, number>;
  /** (OK + OK w/ cond.) ÷ (OK + OK w/ cond. + NG + Blocked); null when nothing has a verdict. */
  passRate: number | null;
}

export interface BuildMatrixRowDTO {
  testCaseId: number;
  displayId: string;
  title: string;
  suite: string;
  /** Latest result per build, in the order of `builds`; null = the case was not run on that build. */
  results: (ResultStatus | null)[];
  /** First build with a verdict against the last build with one. */
  change: CompareChange;
}

/** A build of the release in the release summary. */
export interface ReleaseSummaryBuildDTO {
  id: number;
  name: string;
  /** YYYY-MM-DD; null when the build has no date. */
  builtDate: string | null;
}

/** One build row of the release summary (cumulative values count every earlier build too). */
export interface ReleaseSummaryRowDTO extends ReleaseSummaryBuildDTO {
  /** New defects found in this build, by severity. */
  bySeverity: Record<DefectSeverity, number>;
  /** New defects found in this build. */
  found: number;
  /** Defects closed with the fix in this build. */
  closed: number;
  /** Defects found up to this build less those closed up to it. */
  stillOpen: number;
  /** Closed ÷ found up to this build, 0..1; null when nothing was found yet. */
  closureRate: number | null;
  /** passRateOf over the latest result of each library case in the runs of this build. */
  passRate: number | null;
}

/** Release summary (Reports › Release summary): gate, KPIs, defects per build and by source. */
export interface ReleaseSummaryDTO {
  release: { id: number; name: string };
  /** Every build of the release, oldest first (dated builds first). */
  builds: ReleaseSummaryBuildDTO[];
  /** Builds the summary covers; empty = all builds. */
  selectedBuildIds: number[];
  /** Newest build covered; null when the release has none. */
  lastBuild: ReleaseSummaryBuildDTO | null;
  /** Defect statuses left out. */
  notCounted: DefectStatus[];
  gate: ReleaseGateResult & { settings: ReleaseGate };
  /** Current results of the run cases covered (release plans; runs of the chosen builds). */
  progress: { total: number; executed: number; counts: StatusCounts; passRate: number | null };
  defects: {
    /** Defects counted. */
    found: number;
    /** Builds in which at least one counted defect was found. */
    buildsWithDefects: number;
    openCritical: number;
    openMajor: number;
    closed: number;
    /** closed ÷ found, 0..1; null when nothing was found. */
    closureRate: number | null;
    /** Counted defects not linked to any run case. */
    notLinked: number;
    /** Counted defects not found in a build of this release (none, or one of another release). */
    noBuild: number;
    /** Defects left out by the "not counted" statuses. */
    excluded: number;
  };
  perBuild: ReleaseSummaryRowDTO[];
  totals: {
    bySeverity: Record<DefectSeverity, number>;
    found: number;
    closed: number;
    stillOpen: number;
    closureRate: number | null;
  };
  /** Suite › top section of the first linked run case, most defects first. */
  bySource: { suite: string; section: string; closed: number; open: number }[];
}

export interface BuildMatrixDTO {
  builds: BuildMatrixBuildDTO[];
  rows: BuildMatrixRowDTO[];
  summary: Record<CompareChange, number>;
}

export interface SavedViewDTO {
  id: number;
  name: string;
  /** Shared views are visible to everyone in the project. */
  shared: boolean;
  owner: UserRef | null;
  config: { rows: string[]; cols: string[]; filters: Record<string, string[]> };
  createdAt: string;
}

// ---------------------------------------------------------------- API tokens & integrations

export interface ApiTokenDTO {
  id: number;
  name: string;
  /** First characters of the token, for recognising it (e.g. `tmt_3fA9`). */
  prefix: string;
  createdAt: string;
  lastUsedAt: string | null;
  expiresAt: string | null;
}

/** Returned once, on creation. */
export interface CreatedTokenDTO extends ApiTokenDTO {
  token: string;
}

export interface JiraConfigDTO {
  enabled: boolean;
  baseUrl: string;
  projectKey: string;
  issueType: string;
  authType: JiraAuthType;
  username: string | null;
  hasSecret: boolean;
  verifyTls: boolean;
  updatedBy: UserRef | null;
  updatedAt: string;
}

export interface JiraTestResultDTO {
  ok: boolean;
  message: string;
  /** Jira server title / deployment type when reachable. */
  serverTitle: string | null;
  projectName: string | null;
}

/** What any member may know about the project's integrations (no secrets, no auth details). */
export interface IntegrationsStatusDTO {
  jira: { enabled: boolean; baseUrl: string; projectKey: string } | null;
}

// ---------------------------------------------------------------- notifications

export interface NotificationDTO {
  id: number;
  kind: NotificationKind;
  title: string;
  body: string | null;
  /** Path inside the web app. */
  link: string;
  /** Title and body as message keys, to show them in the reader's language (null: older ones). */
  message: NotificationMessage | null;
  read: boolean;
  createdAt: string;
}

export interface NotificationListDTO {
  items: NotificationDTO[];
  /** Unread in the project (with lab-wide ones), not only in `items`. */
  unread: number;
}

// ---------------------------------------------------------------- test devices

export interface DeviceDTO {
  id: number;
  kind: DeviceKind;
  name: string;
  model: string | null;
  /** Model in the device library (item id); null = not linked. */
  libraryItemId: string | null;
  /** Path of the linked library item, e.g. `Android › Phone A` (null when not linked). */
  modelPath: string | null;
  serial: string | null;
  osVersion: string | null;
  status: DeviceStatus;
  /** Who holds the device now (only when `status` is `in_use`). */
  holder: UserRef | null;
  heldSince: string | null;
  note: string | null;
  createdAt: string;
  updatedAt: string;
}

// ---------------------------------------------------------------- test stands (lab-wide)

/** A booking of a stand for a project's testing; dates are `YYYY-MM-DD`, both days included. */
export interface StandBookingDTO {
  id: number;
  standId: number;
  standCode: string;
  project: { id: number; key: string; name: string };
  model: string;
  startDate: string;
  endDate: string;
  /** `HH:mm` on the start day, or null = from the start of the day. */
  startTime: string | null;
  /** `HH:mm` on the end day, or null = to the end of the day. */
  endTime: string | null;
  note: string | null;
  /** Who tests on the stand (who booked, unless someone else was named). */
  tester: UserRef | null;
  createdBy: UserRef;
  createdAt: string;
}

export interface StandRequestDTO {
  id: number;
  /** Null for other work not tied to a stand. */
  standId: number | null;
  standCode: string | null;
  zoneName: string | null;
  project: { id: number; key: string; name: string } | null;
  kind: StandRequestKind;
  model: string | null;
  /** What to do (other work). */
  title: string | null;
  technician: UserRef;
  requestedBy: UserRef;
  requestedDate: string;
  scheduledDate: string | null;
  status: StandRequestStatus;
  note: string | null;
  technicianNote: string | null;
  doneAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface StandDTO {
  id: number;
  zoneId: number;
  code: string;
  sortOrder: number;
  currentModel: string | null;
  inCharge: string | null;
  note: string | null;
  updatedBy: UserRef | null;
  updatedAt: string;
  /** Booking covering today, if any. */
  currentBooking: StandBookingDTO | null;
  /** First booking that starts after today. */
  nextBooking: StandBookingDTO | null;
  /** Requests still open (requested or accepted). */
  openRequests: number;
  /** Reported problems not yet resolved. */
  openIssues: number;
}

/** A problem reported on a stand. */
export interface StandIssueDTO {
  id: number;
  standId: number;
  standCode: string;
  text: string;
  reportedBy: UserRef;
  createdAt: string;
  /** Null while the problem is open. */
  resolvedBy: UserRef | null;
  resolvedAt: string | null;
  resolutionNote: string | null;
}

export interface StandZoneDTO {
  id: number;
  name: string;
  sortOrder: number;
  stands: StandDTO[];
}

/** The whole lab: zones in order, each with its stands. */
export interface StandBoardDTO {
  zones: StandZoneDTO[];
  /** What the caller may do here. */
  canManage: boolean;
  canRequest: boolean;
}

/** One stand row of the lab sheet as read by the Excel import. */
export interface StandImportRow {
  zone: string;
  code: string;
  model: string | null;
  inCharge: string | null;
  note: string | null;
  /** What the import does with the stand. */
  action: 'create' | 'update' | 'unchanged';
}

export interface StandImportResultDTO {
  rows: StandImportRow[];
  zonesCreated: number;
  created: number;
  updated: number;
  unchanged: number;
  /** False for a preview: nothing was written. */
  applied: boolean;
  warnings: string[];
}

export type StandEventSource = 'request' | 'manual' | 'import';

/** One change of the unit on a stand: install, uninstall or replace, and who did it. */
export interface StandEventDTO {
  id: number;
  standId: number | null;
  standCode: string;
  zoneName: string;
  kind: StandRequestKind;
  source: StandEventSource;
  modelBefore: string | null;
  modelAfter: string | null;
  project: { id: number | null; key: string } | null;
  requestId: number | null;
  actor: UserRef;
  note: string | null;
  at: string;
}

/** What a technician did in a year: for the year-end report. */
export interface TechnicianWorkDTO {
  technician: UserRef;
  year: number;
  totals: {
    install: number;
    uninstall: number;
    replace: number;
    /** Other work done (not tied to the unit on a stand). */
    other: number;
    rejected: number;
    /** Stand data changed by hand (model, in charge …) outside requests. */
    manual: number;
  };
  /** Done requests per month (1–12). */
  months: {
    month: number;
    install: number;
    uninstall: number;
    replace: number;
    other: number;
  }[];
  /** Requests handled (done or rejected) in the year, newest first. */
  requests: StandRequestDTO[];
  /** Stand changes the technician made by hand or by import, newest first. */
  events: StandEventDTO[];
}

// ---------------------------------------------------------------- topic summary report

export interface TopicNotesDTO {
  /** Document number of the topic's test report; never copied from an earlier plan. */
  docNo: string;
  /** Overrides of the generated values for this plan ('' = generated); never copied. */
  devices: string;
  pic: string;
  result: string;
  planRemark: string;
  purpose: string;
  method: string;
  criteria: string;
  scope: string;
  remarks: string;
  /** Set when no texts were saved for this plan yet and these come from an earlier plan. */
  copiedFrom: { planId: number; docNo: string; title: string } | null;
  updatedAt: string | null;
  updatedBy: UserRef | null;
}

export interface TopicSummaryPartDTO extends TopicSummaryPart {
  plan: { id: number; docNo: string; title: string; release: NamedRef | null };
}

export interface TopicSummaryDTO {
  topic: string;
  /** Topics and sub-topics (suites) of the plan in outline order, for the picker. */
  scopes: TopicScope[];
  columns: MatrixGroupBy;
  groupBy: string | null;
  /** Environment lists used by the runs of the topic (choices for `groupBy`). */
  groupByOptions: string[];
  project: { id: number; key: string; name: string };
  current: TopicSummaryPartDTO;
  reference: TopicSummaryPartDTO | null;
  notes: TopicNotesDTO;
  /** Review status of this report (printed on the Team form). */
  review: ReportReviewDTO;
  generatedAt: string;
}

/** One row (sub-topic) of a plan's test plan table. */
export interface TestPlanItemDTO {
  id: number;
  /** "1.2" — from the position, never stored. */
  no: string;
  subTopic: string;
  purpose: string;
  category: string;
  environment: string;
  /** Typed values ('' = use the generated one). */
  device: string;
  pic: string;
  result: string;
  docNo: string;
  remark: string;
  /** Not tested in this step: grey, data kept. */
  notTested: boolean;
  suiteIds: number[];
  /** From the plan's runs of the linked suites and their summary reports ('' when not linked). */
  generated: { device: string; pic: string; result: string; docNo: string };
  /** What the document shows (typed, else generated). */
  shown: { device: string; pic: string; result: string; docNo: string };
  pictures: { environment: AttachmentDTO[]; device: AttachmentDTO[] };
  /** Runs of the linked suites in this plan. */
  runs: number;
  /** Stored Device under test table (null = the generated one is shown). */
  deviceTable: DeviceTable | null;
  /** Table built from the environments of the linked runs. */
  generatedDeviceTable: DeviceTable;
  /** Linked runs (latest per environment) with their result, for the matrix view. */
  deviceRuns: DeviceRun[];
  /** Who last saved the stored table. */
  deviceTableEdited: { by: UserRef | null; at: string } | null;
  /** "Reviewed" marks (cleared when the row is edited). */
  leadReviewed: { by: UserRef | null; at: string } | null;
  managerReviewed: { by: UserRef | null; at: string } | null;
}

export interface TestPlanTopicDTO {
  id: number;
  /** "1" — from the position. */
  no: string;
  name: string;
  rows: TestPlanItemDTO[];
}

/** A plan's test plan document. */
export interface TestPlanDocDTO {
  topics: TestPlanTopicDTO[];
  /** Page setup of the printed plan and its Excel export. */
  printSetup: PrintSetup;
  /** Suites with runs in this plan (to link rows to). */
  suites: { id: number; name: string; topic: string | null }[];
}

/** How many rows match each value of one filter, with that filter itself left out (value → count). */
export type FacetCounts = Record<string, number>;

/** Value counts of the Test runs filter menus (`GET …/runs/facets`). Topic keys are lower case. */
export interface RunFacetsDTO {
  plan: FacetCounts;
  topic: FacetCounts;
  suite: FacetCounts;
  planStatus: FacetCounts;
  tester: FacetCounts;
  build: FacetCounts;
}

/** Value counts of the Test cases filter menus (`GET …/suites/:id/cases/facets`). */
export interface CaseFacetsDTO {
  status: FacetCounts;
  priority: FacetCounts;
  type: FacetCounts;
  /** Keyed by owner user id. */
  owner: FacetCounts;
  /** Keyed by tag, lower-case. */
  tag: FacetCounts;
}

/** Value counts of the Defects filter menus (`GET …/defects/facets`). */
export interface DefectFacetsDTO {
  status: FacetCounts;
  severity: FacetCounts;
  priority: FacetCounts;
  release: FacetCounts;
  build: FacetCounts;
  /** By assignee id; defects with no assignee count under `none`. */
  assignee: FacetCounts;
  /** By fixing team id; defects sent to no team count under `none`. */
  team: FacetCounts;
  /** How many match the other filters and are stuck (the status pills left out). */
  stuck: number;
}

// ---------------------------------------------------------------- product catalog (all projects)

/** The four IDs of a unit; `''` = not recorded. */
export type CatalogIds = Record<CatalogIdPlace, string>;

/** An SW/EEPROM set. No two sets have the same four IDs. */
export interface CatalogSetDTO extends CatalogIds {
  id: number;
  label: CatalogSetLabel;
}

/** Change points by decision. */
export type CatalogChangePointCounts = Record<CatalogChangeDecision, number>;

/**
 * The set of a period. Final with `finalisedAt` and only zeros: "Nothing changed in the unit" was
 * ticked. Final without `finalisedAt`: nobody reviewed what changed.
 */
export interface CatalogPeriodSetDTO extends CatalogSetDTO {
  /** When the change points were reviewed; null = no review, and then there are none. */
  finalisedAt: string | null;
  /** The calendar date of `finalisedAt` in the time zone of the reports. */
  finalisedOn: string | null;
  changePointCounts: CatalogChangePointCounts;
}

/** A function a change point touches, in at least one control path (app before remote). */
export interface CatalogTouchedFunction {
  functionId: number;
  controlPaths: CatalogControlPath[];
}

/** With what the page shows of it, because the lists of functions leave retired ones out. */
export interface CatalogChangePointFunctionDTO extends CatalogTouchedFunction {
  name: string;
  nameTh: string | null;
  groupName: string;
  /** It may stay in the point, but cannot be added to another one. */
  retired: boolean;
}

/** Something that changed in the unit while the set was Develop. */
export interface CatalogChangePointDTO {
  id: number;
  text: string;
  decision: CatalogChangeDecision;
  reason: string;
  /** In the order of `compareCatalogFunctions`; empty only for `no_new_test`. */
  functions: CatalogChangePointFunctionDTO[];
  /** Who gave the decision as it is now, and when. */
  decidedBy: UserRef | null;
  decidedAt: string;
}

/** A class (one size) as the model list shows it; `marketStatus` null = as the model. */
export interface CatalogClassRefDTO {
  id: number;
  sizeId: number;
  size: number;
  /** The model code with the size in the place of `**`, e.g. `ACU25X`. */
  code: string;
  marketStatus: CatalogMarketStatus | null;
  retiredAt: string | null;
  /** The class the IDs of the workbook belong to; at most one per model. */
  isReference: boolean;
  /** The set the class uses now; null = nothing recorded. */
  currentSet: CatalogSetDTO | null;
}

/**
 * The time a class uses a set. `id` stands for this set from this start: when one of them changes,
 * the period gets another id, so an id someone saw tells whether it is still true.
 */
export interface CatalogPeriodDTO {
  id: number;
  set: CatalogPeriodSetDTO;
  /** Calendar date `YYYY-MM-DD`; null = start not known (always before the other periods). */
  validFrom: string | null;
  /** First day that no longer counts; null = in use now. */
  validTo: string | null;
  source: CatalogPeriodSource;
  /** The import that recorded it; null = typed, or the import is gone. */
  import: CatalogImportRefDTO | null;
  /** Source `run`: the request that was approved, with the run the IDs were read in; else null. */
  proposal: CatalogProposalRefDTO | null;
  /** Who typed the set, put it right or approved it, and when. */
  recordedBy: UserRef | null;
  recordedAt: string;
  /** The runs that tested the class with this set, newest first (`isEarlierTest`). */
  tests: CatalogEarlierTestDTO[];
}

/** The import a model is missing since ("Not in the last file"). */
export interface CatalogMissingSinceDTO extends CatalogImportRefDTO {
  importedAt: string;
}

/** A row of the AC model list (retired models included; the web filters). */
export interface CatalogModelDTO {
  id: number;
  /** Given once by the system and never reused, e.g. `FAM-07`. */
  refNo: string;
  code: string;
  /** In alphabetical order. */
  markets: string[];
  marketStatus: CatalogMarketStatus;
  gen: string;
  remark: string | null;
  fitment: CatalogFitment;
  /** Code of the remote control. */
  remoteCode: string | null;
  /** http or https (`isCatalogManualUrl`). */
  manualUrl: string | null;
  /** What the last file said for the reference class; '' = no ID, null = no file said anything. */
  workbookSwId: string | null;
  workbookEepromId: string | null;
  /** The first import whose file did not have the model; null = it was in the last file. */
  missingSince: CatalogMissingSinceDTO | null;
  /** Null = Not set. */
  appSupport: CatalogAppSupportDTO | null;
  /** Requests for its classes, retired ones too, that wait for a decision. */
  waiting: number;
  retiredAt: string | null;
  /** By size, retired ones included. */
  classes: CatalogClassRefDTO[];
  /** Send it back with a PATCH. */
  updatedAt: string;
}

export interface CatalogClassDTO extends CatalogClassRefDTO {
  modelId: number;
  /** Newest first; the first one holds `currentSet` when its `validTo` is null. */
  periods: CatalogPeriodDTO[];
  /** Sets that no period has any more, but a run of the class is linked to. They count as used. */
  linkedSets: CatalogUsedSetDTO[];
  /** The requests that wait for a decision, oldest first. */
  waiting: CatalogProposalDTO[];
  /** False: something uses it (a set, a request, a run), so it can only be retired. */
  canDelete: boolean;
  createdAt: string;
  updatedBy: UserRef | null;
  /** Send it back with a PATCH. */
  updatedAt: string;
}

export interface CatalogModelDetailDTO extends Omit<CatalogModelDTO, 'classes'> {
  /** By size, retired ones included. */
  classes: CatalogClassDTO[];
  /** Runs that name one of its classes, whatever the state of their unit (`GET …/runs` lists them). */
  runCount: number;
  createdBy: UserRef | null;
  createdAt: string;
  updatedBy: UserRef | null;
}

/** A class that uses or used a set. */
export interface CatalogSetClassDTO {
  id: number;
  code: string;
  size: number;
  modelId: number;
  modelCode: string;
  /** The class or its model is retired. */
  retired: boolean;
}

/** A set with the classes of all models that have it, by code. */
export interface CatalogSetDetailDTO extends CatalogSetDTO {
  /** Classes that use it now. */
  currentClasses: CatalogSetClassDTO[];
  /**
   * Classes that used it and use another one now, or of which only runs have it; none of
   * `currentClasses` is repeated here.
   */
  pastClasses: CatalogSetClassDTO[];
  /** The runs linked to it, newest test first: a correction of their class moves them. */
  runs: CatalogRunRefDTO[];
  /** When and by whom the change points were reviewed; null = no review (or the account is gone). */
  finalisedAt: string | null;
  finalisedBy: UserRef | null;
  /** Those that are not withdrawn, in order; empty with `finalisedAt` = nothing changed. */
  changePoints: CatalogChangePointDTO[];
  /** Send it back with Change to Final, Edit change points and Back to Develop. */
  updatedAt: string;
}

/** A size of the shared list that classes are made of. */
export interface CatalogSizeDTO {
  id: number;
  size: number;
  retiredAt: string | null;
  /** Models with a class of this size, retired ones included; above 0 it cannot be deleted. */
  modelCount: number;
}

/** Values a history row holds; which keys are there depends on the row (`CatalogHistoryEntryDTO`). */
export interface CatalogHistoryValues extends Partial<CatalogIds> {
  code?: string;
  markets?: string[];
  marketStatus?: CatalogMarketStatus | null;
  gen?: string;
  remark?: string | null;
  fitment?: CatalogFitment;
  remoteCode?: string | null;
  manualUrl?: string | null;
  size?: number;
  retired?: boolean;
  /** A class row: whether it is the reference class. */
  isReference?: boolean;
  label?: CatalogSetLabel;
  /** Start of the set; null = not known. */
  validFrom?: string | null;
  /** Only for a set recorded as an earlier one: the first day it no longer counts. */
  validTo?: string;
  /** A function: English name, Thai name, group and place in the group. */
  name?: string;
  nameTh?: string | null;
  groupName?: string;
  sortOrder?: number;
  /** A spec row: the changed cells, in the same order in `before` and `after`. */
  cells?: CatalogHistoryCell[];
  /** A set row (`catalogReviewValues`): its change points; missing = no review. */
  points?: CatalogHistoryPoint[];
  /** An app support row (`appSupportHistoryValues`): the status and the version, null for Not planned. */
  status?: CatalogAppStatus;
  appVersion?: CatalogHistoryAppVersion | null;
  /** A version row: which version it is. Not one of the values of the list, except on a rename. */
  versionName?: string;
  targetOn?: string;
  releasedOn?: string | null;
  note?: string | null;
  /** A row of a server feature or of one of its values: which feature it is (English name). */
  featureName?: string;
  featureNameTh?: string | null;
  /** A server value (`serverValueHistoryValues`), with `size`: '' = all markets. */
  market?: string;
  enabled?: boolean;
  /** Null = on in every version, or off. */
  fromVersion?: CatalogHistoryAppVersion | null;
}

/** A change point in the history, with the function names as they were. */
export interface CatalogHistoryPoint {
  text: string;
  decision: CatalogChangeDecision;
  reason: string;
  functions: (CatalogTouchedFunction & { name: string })[];
}

/** One changed spec cell; the name is copied, so it stays readable after a rename, merge or delete. */
export interface CatalogHistoryCell {
  functionId: number;
  name: string;
  controlPath: CatalogControlPath;
  value: CatalogSpecValue;
}

/**
 * One changed value. `created`: `before` null, `after` all values. `deleted`: the other way round.
 * `updated`: both hold the one key that changed. `retired` / `restored`: both hold `retired`.
 * `recorded` / `corrected`: one row per class, both hold the four IDs, `label` and `validFrom`
 * (`catalogSetValues`); `before` is null for the first set of the class.
 *
 * `entityType` `function` (`modelId` null, `entityId` the function): `created` / `deleted` hold
 * `name`, `nameTh`, `groupName`; `updated` one of `name`, `nameTh` or `sortOrder`. `merged`
 * (`entityId` the target): `before` is the removed duplicate and `after` the target, each with
 * `name` and `groupName`.
 *
 * `entityType` `spec`: one `updated` row per save, `entityId` = `modelId`, both hold `cells`. A
 * merge of functions adds one per changed model: the duplicate goes from its value to `unknown`.
 *
 * `entityType` `configuration` (`entityId` the set): `finalised`, `points_changed`, `reopened`, one row
 * per class that uses or used the set, with its `classId`, `modelId` and `modelCode`; a set no class
 * ever used gets one row without them. Both sides hold the four IDs, `label` and `points`
 * (`catalogReviewValues`); a side without `points` had no review. `reason` is that of the edit or of
 * Back to Develop, null for `finalised`; the points have their own.
 * `recorded`: a set that was corrected away is recorded again and loses its old label or review;
 * one row, of the class that records it, in the same operation as its `recorded` class row.
 *
 * `entityType` `app_support` (`entityId` = the model id): one row per changed model, `created`,
 * `confirmed`, `updated` or `deleted` (`appSupportChange`); both sides hold `status` and
 * `appVersion`, a side that was Not set is null. `appSupportHistoryWords` says what each row reads.
 *
 * `entityType` `app_version` (`modelId` null): `created` / `deleted` hold `appVersionHistoryValues`;
 * `updated` one of `versionName` (a rename), `targetOn`, `releasedOn` or `note`, with `versionName`
 * on both sides (`appVersionHistoryChanges`); `retired` / `restored` hold `retired`
 * (`appVersionRetiredChange`). `reason` is that of the edit, on each of its rows.
 *
 * `entityType` `server_value` (`entityId` the feature): one row per changed value, `created` (it was Not
 * recorded), `updated` or `deleted` (cleared). A side that was not Not recorded holds `featureName`,
 * `size`, `market`, `enabled` and `fromVersion`. `serverHistoryLines` joins equal rows of a save.
 *
 * `entityType` `server_feature` (`modelId` null): `created` / `deleted` hold `featureName` and
 * `featureNameTh`; `updated` one of them, with `featureName` on both sides
 * (`serverFeatureHistoryChanges`); `retired` / `restored` hold `retired` and `featureName`.
 *
 * `entityType` `proposal` (`entityId` the request, with `classId`): `proposed` holds the recorded set in
 * `before` (null = none) and the proposed one in `after`, as `recorded` rows do (`validFrom` null in a
 * correction). `rejected` and `withdrawn` hold the proposed values in `after`; `approved` stands only for
 * an approval that changed nothing in the catalog and holds the set that counts in `after`. Every other
 * approval writes the usual `recorded` or `corrected` rows, with `source` `proposal`. `reason` is null:
 * `proposal` has the note, the reason and whether it still waits.
 *
 * Rows of an Excel import have `source` `workbook` and `import`; all rows of one import have one
 * `operationId`, and the spec cells of a model are in one row.
 */
export interface CatalogHistoryEntryDTO {
  id: number;
  /** The same for all rows saved together. */
  operationId: string;
  /** Null for a size, and after the model was deleted. */
  modelId: number | null;
  /** Model code at the time of the change; null for a size. */
  modelCode: string | null;
  /** Null when the row is not about a class, and after the class was deleted. */
  classId: number | null;
  entityType: CatalogEntityType;
  entityId: number;
  /** Size of the class or size the row is about, also of a server value and after it was deleted; else null. */
  size: number | null;
  action: CatalogAction;
  before: CatalogHistoryValues | null;
  after: CatalogHistoryValues | null;
  reason: string | null;
  source: CatalogChangeSource;
  /** The import it came from; null = typed. */
  import: CatalogImportRefDTO | null;
  /** The request the row is about or whose approval wrote it; else null. */
  proposal: CatalogProposalRefDTO | null;
  /** Null: the account is gone, or it is hidden (`proposal.senderHidden` of a `proposed` or `withdrawn` row). */
  user: UserRef | null;
  at: string;
}

/** A cell of one model that was changed since the person saw it. */
export interface CatalogStaleModelCellDTO extends CatalogSpecCellDTO {
  modelId: number;
  modelCode: string;
  changedBy: UserRef | null;
  changedAt: string;
}

/** `PUT /catalog/specs`: what was saved. */
export interface CatalogBulkSpecResultDTO {
  /** Models with at least one changed value. */
  models: number;
  /** Values that changed. */
  values: number;
}

/** `details` of 409 `CATALOG_CHANGED`: read the record again for its new values and `updatedAt`. */
export interface CatalogChangedDetails {
  changedBy: UserRef | null;
  changedAt: string;
  /** A spec save: the cells that are not as the person saw them, with the stored values. */
  cells?: CatalogSpecCellDTO[];
  /** A save of several models: the same, naming the model, who last changed it and when. */
  modelCells?: CatalogStaleModelCellDTO[];
  /** A save of the app support: the models that are not as the person saw them. */
  appSupports?: CatalogStaleAppSupportDTO[];
  /** A save of server features: the values that are not as the person saw them. */
  serverValues?: CatalogStaleServerValueDTO[];
}

/** `details` of 409 `CATALOG_CODE_TAKEN`. */
export interface CatalogCodeTakenDetails {
  /** The model or class code that exists already. */
  code: string;
}

/** `details` of 409 `CATALOG_SIZE_TAKEN`. */
export interface CatalogSizeTakenDetails {
  size: number;
}

/** `details` of 409 `CATALOG_IN_USE`. */
export interface CatalogInUseDetails {
  /**
   * A size: the models that use it. A model: its classes in use. A class: its periods, requests and
   * runs. A function: the spec values, workbook headers or change points it has.
   */
  count: number;
  /** A model or a class: the runs that name it, when there are any. */
  runs?: number;
}

/** `details` of 409 `CATALOG_PERIOD_OVERLAP`: the starts that are possible, both included. */
export interface CatalogPeriodOverlapDetails {
  /** For a new set: the start of the current one. Null = no earliest day. */
  earliestStart: string | null;
  latestStart: string;
}

/** `details` of 409 `CATALOG_SET_LABEL`: send this label to accept it. */
export interface CatalogSetLabelDetails {
  label: CatalogSetLabel;
  /** Up to `CATALOG_SET_LABEL_CLASSES` classes that use the set now. */
  classCodes: string[];
  /** How many classes use it now. */
  classCount: number;
}

/** A unit function as the spec pages need it. Lists are in the order of `compareCatalogFunctions`. */
export interface CatalogFunctionRefDTO {
  id: number;
  groupName: string;
  groupOrder: number;
  /** English. */
  name: string;
  nameTh: string | null;
  sortOrder: number;
}

/** `GET /catalog/functions` (retired ones included); also the answer of the writes of one function. */
export interface CatalogFunctionDTO extends CatalogFunctionRefDTO {
  retiredAt: string | null;
  /** Models with a known value (not `unknown`) in one path or both. */
  modelCount: number;
  /** No known spec value and no workbook header: Delete is possible, else only Retire. */
  deletable: boolean;
  /** Send it back with a PATCH. */
  updatedAt: string;
}

/** One spec value. A function and path without a cell is `unknown` (`catalogSpecValue`). */
export interface CatalogSpecCellDTO {
  functionId: number;
  controlPath: CatalogControlPath;
  value: CatalogSpecValue;
}

/** `GET` and `PUT /catalog/models/:id/specs`; retired functions and their cells are left out. */
export interface CatalogModelSpecsDTO {
  modelId: number;
  functions: CatalogFunctionRefDTO[];
  specs: CatalogSpecCellDTO[];
}

export interface CatalogMatrixModelDTO extends Pick<
  CatalogModelDTO,
  'id' | 'code' | 'markets' | 'marketStatus' | 'classes'
> {
  specs: CatalogSpecCellDTO[];
}

/** `GET /catalog/function-matrix`: functions and models in use (nothing retired; classes may be). */
export interface CatalogFunctionMatrixDTO {
  functions: CatalogFunctionRefDTO[];
  /** By code. */
  models: CatalogMatrixModelDTO[];
}

/** A model and path where both functions have a known value and they differ. */
export interface CatalogMergeConflictDTO {
  modelId: number;
  modelCode: string;
  controlPath: CatalogControlPath;
  targetValue: CatalogSpecValue;
  duplicateValue: CatalogSpecValue;
}

/** `GET /catalog/functions/:id/merge-preview?from=`; `POST .../merge` answers with the target. */
export interface CatalogMergePreviewDTO {
  target: CatalogFunctionDTO;
  duplicate: CatalogFunctionDTO;
  /** Cells of the target that get the duplicate's value without a choice. */
  movedCount: number;
  /** By model code, then app before remote. */
  conflicts: CatalogMergeConflictDTO[];
}

/** `details` of 409 `CATALOG_FUNCTION_NAME_TAKEN`. */
export interface CatalogFunctionNameTakenDetails {
  /** The function that has the name. */
  functionId: number;
  groupName: string;
  name: string;
  retired: boolean;
}

/** `details` of 422 `CATALOG_MERGE_CHOICES`: every conflict that has no matching choice. */
export interface CatalogMergeChoicesDetails {
  conflicts: CatalogMergeConflictDTO[];
}

/** Choice lists and limits the web shows (GET /options); labels and colours stay in the web. */
export interface OptionsDTO {
  testPlanResults: string[];
  topicSummaryResults: string[];
  reportPeriods: { days: number[]; defaultDays: number };
  /** Expiry choices (days) of a new API token and the one chosen by default; "never" is always offered. */
  tokenExpiry: { days: number[]; defaultDays: number };
  /** Rows of the notifications list and bell preview, hits of the case search boxes. */
  paging: {
    notificationPageSize: number;
    notificationPreviewSize: number;
    caseSearchHits: number;
    caseLinkHits: number;
    /** "Rows per page" choices of the big lists and the one used when none is chosen. */
    listPageSizes: number[];
    listDefaultPageSize: number;
  };
  /** Team page: the most runs one assignment request takes (larger choices are sent in parts). */
  team: { assignMaxRuns: number };
  /** How often the web asks for new notifications. */
  notificationPollSeconds: number;
  /** How often a result that could not be saved is sent again. */
  resultRetrySeconds: number;
  /** How long "Undo" is offered after Save and next and a bulk result (0 = not offered). */
  resultUndoSeconds: number;
  /** Case timer: minutes without activity before it pauses (0 = never) and the kinds of logged time. */
  timer: { idleMinutes: number; entryKinds: TimeEntryKind[] };
  /** Address people reach the tool at (PUBLIC_URL); QR stickers point there. Null = use the address in the browser. */
  publicUrl: string | null;
  /** Period lengths of "My work", in display order. */
  myWorkRanges: MyWorkRange[];
  runCaseStatuses: RunCaseStatus[];
  fieldTypes: FieldType[];
  caseTemplates: CaseTemplate[];
  limits: {
    maxEnvRows: number;
    maxSuiteFields: number;
    maxEnvPins: number;
    maxCaseSteps: number;
    maxSharedSteps: number;
    maxDefectCopyAttachments: number;
    maxActiveTokens: number;
    maxUploadBytes: number;
    maxAttachmentBytes: number;
    maxDeviceTableColumns: number;
    maxDeviceTableRows: number;
    maxLibraryNote: number;
    maxMatrixBuilds: number;
    maxDefectTeams: number;
    maxDefectTeamMembers: number;
    maxTimeEntryMinutes: number;
    maxTimeEntryNote: number;
    /** Range of the project's "stuck after N days" setting of the defects list. */
    minDefectStuckDays: number;
    maxDefectStuckDays: number;
    /** Years from today the calendar of a date field goes when the field has no last day of its own. */
    dateYearsAhead: number;
    /** Share (percent) of the Test run page the case list takes: range, default and arrow-key step. */
    runListPercent: { min: number; max: number; default: number; step: number };
    /** Product catalog: lengths of codes and texts, markets of one model, range of a size and a start. */
    catalog: {
      maxModelCode: number;
      maxGen: number;
      maxRemark: number;
      maxMarkets: number;
      minMarketCode: number;
      maxMarketCode: number;
      minSize: number;
      maxSize: number;
      maxUnitId: number;
      maxReason: number;
      minStartDate: string;
      maxFunctionName: number;
      maxFunctionGroup: number;
      maxRemoteCode: number;
      maxManualUrl: number;
      maxSearch: number;
      /** Most ticked models Compare functions shows side by side; a group has no limit. */
      maxCompareModels: number;
      /** Longest text of a change point (its reason: `maxReason`) and most points of one set. */
      maxChangePointText: number;
      maxChangePoints: number;
      /** Most cells one save of the spec of several models may change. */
      maxBulkSpecChanges: number;
      /** Most values one save of the server features may change. */
      maxServerChanges: number;
      /** Longest name of an app version, and most models one save of the app support names. */
      maxVersionName: number;
      maxAppSupportModels: number;
      /** Cards the column Supported of the App support plan shows before "Show all". */
      boardCardsShown: number;
    };
  };
  /** Presets of the colour pickers and the lowest header-text contrast before a warning. */
  colors: { presets: string[]; minContrast: number };
  /** The values of each list field, in display order (menus and filters show these). */
  values: OptionValuesDTO;
  /** Quick views of the defects list and the statuses each one shows ("All" not listed). */
  defectViews: { id: DefectQuickViewId; statuses: DefectStatus[] }[];
}

export interface OptionValuesDTO {
  casePriorities: CasePriority[];
  caseTypes: CaseType[];
  caseStatuses: CaseStatus[];
  resultStatuses: ResultStatus[];
  planStatuses: PlanStatus[];
  defectStatuses: DefectStatus[];
  defectSeverities: DefectSeverity[];
  defectPriorities: DefectPriority[];
  /** Orders of the defects list; the first is the default. */
  defectSorts: DefectSort[];
  /** Sortable columns of the test case list. */
  caseSorts: CaseSort[];
  /** Kinds and statuses of lab devices, and statuses of exploratory sessions, in display order. */
  deviceKinds: DeviceKind[];
  deviceStatuses: DeviceStatus[];
  sessionStatuses: SessionStatus[];
  /** Market statuses of AC models and classes. */
  catalogMarketStatuses: CatalogMarketStatus[];
  /** Built in or an option. */
  catalogFitments: CatalogFitment[];
  /** Labels of an SW/EEPROM set. */
  catalogSetLabels: CatalogSetLabel[];
  /** Decisions of a change point. */
  catalogChangeDecisions: CatalogChangeDecision[];
  /** App support of a model; "Not set" is `CATALOG_APP_NOT_SET`, not one of these. */
  catalogAppStatuses: CatalogAppStatus[];
  /** Spec values and control paths of a unit function, in display order. */
  catalogSpecValues: CatalogSpecValue[];
  catalogControlPaths: CatalogControlPath[];
  /** Types and statuses of a request to change model data. */
  catalogProposalKinds: CatalogProposalKind[];
  catalogProposalStatuses: CatalogProposalStatus[];
}
