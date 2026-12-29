/**
 * Human-written documentation of every REST route: its section, title, notes and success response.
 * Roles, parameters, request bodies and error codes are generated from the controllers; this table
 * adds what decorators cannot say compactly. `test/openapi.e2e-spec.ts` fails when a route has no
 * entry here, an entry has no route, or `success` differs from the status the route really sends.
 */

/** Sections of the API reference, in display order. */
export const API_TAGS = [
  { name: 'Health', description: 'Service status.' },
  { name: 'Auth', description: 'Sign-in with a session cookie.' },
  { name: 'Options', description: 'Choice lists and limits the web app shows.' },
  { name: 'API access', description: 'Personal API tokens.' },
  { name: 'Users', description: 'User administration.' },
  { name: 'Projects', description: 'Projects, settings and members.' },
  { name: 'Releases', description: 'Releases of a project.' },
  { name: 'Builds', description: 'Application builds of a release, selected on test runs.' },
  { name: 'Library', description: 'Suites, sections and test cases.' },
  { name: 'Reviews', description: 'Case review workflow and tags.' },
  { name: 'Shared steps', description: 'Reusable step sets.' },
  { name: 'Fixing teams', description: 'Teams that fix defects, each with a lead.' },
  { name: 'Case sets', description: 'Named, reusable selections of the cases of one suite.' },
  { name: 'Import', description: 'Excel/CSV import of test cases.' },
  { name: 'Plans', description: 'Test plans, judgement and Excel reports.' },
  { name: 'Runs', description: 'Runs and their cases.' },
  { name: 'Results', description: 'Recording results.' },
  { name: 'Time entries', description: 'Time logged on a run outside its cases.' },
  { name: 'Automation', description: 'JUnit XML results from CI.' },
  { name: 'Defects', description: 'Defects and their links to results.' },
  {
    name: 'Requirements',
    description:
      'Requirements table: typed in, Excel import, read-only Jira import, links to cases.',
  },
  { name: 'Sessions', description: 'Exploratory sessions: charter, time box, notes and defects.' },
  { name: 'Devices', description: 'Test devices (units, phones, routers) and who holds them.' },
  { name: 'Notifications', description: 'In-app notifications of the signed-in user.' },
  {
    name: 'Test stands',
    description:
      'Lab-wide test stands: which model is installed where, bookings, and install / uninstall requests to technicians.',
  },
  {
    name: 'Product catalog',
    description:
      'AC models, their classes, sizes and SW/EEPROM IDs, shared by all projects. Everybody but technicians reads; administrators and the leads and managers of any project edit.',
  },
  { name: 'Collaboration', description: 'Comments, attachments and activity.' },
  { name: 'Reports', description: 'Dashboard and reports.' },
  { name: 'Report templates', description: 'Controlled Excel report templates.' },
  { name: 'Jira', description: 'Jira settings and defect ↔ Jira issue actions.' },
] as const;

export type ApiTagName = (typeof API_TAGS)[number]['name'];

export interface RouteDoc {
  tag: ApiTagName;
  /** Title of the endpoint (imperative, one line). */
  summary: string;
  /** Extra notes shown under the title. */
  notes?: string;
  /** Status code of the success response. */
  success: 200 | 201 | 204;
  /** Response DTO name from `@tmt/shared`, or a short description. */
  response: string;
  /** Content type of the success response (default: JSON). */
  produces?: 'xlsx' | 'file';
}

/** Key: `<METHOD> <OpenAPI path>`, e.g. `GET /api/v1/projects/{projectId}/suites`. */
export const ROUTE_DOCS: Record<string, RouteDoc> = {
  // ---- Health
  'GET /api/v1/options': {
    tag: 'Options',
    summary: 'Choice lists and limits for the web app',
    notes:
      'Any signed-in account, technicians included. Report periods come from `REPORT_PERIOD_DAYS` / `REPORT_DEFAULT_DAYS`, token expiry choices from `TOKEN_EXPIRY_DAYS` / `TOKEN_DEFAULT_EXPIRY_DAYS`, the notification poll interval from `NOTIFICATION_POLL_SECONDS`.',
    success: 200,
    response: 'OptionsDTO',
  },
  'GET /api/health': {
    tag: 'Health',
    summary: 'Service and database health',
    notes: '`{ status, db, version }`; 503 when the database is down.',
    success: 200,
    response: '{ status: "ok"; db: "ok" | "down"; version: string }',
  },

  // ---- Auth
  'POST /api/v1/auth/login': {
    tag: 'Auth',
    summary: 'Sign in (sets the session cookie)',
    success: 200,
    response: 'MeDTO',
  },
  'POST /api/v1/auth/logout': {
    tag: 'Auth',
    summary: 'Sign out (ends the session)',
    success: 204,
    response: 'void',
  },
  'GET /api/v1/auth/me': {
    tag: 'Auth',
    summary: 'Current user and project memberships',
    success: 200,
    response: 'MeDTO',
  },
  'POST /api/v1/auth/change-password': {
    tag: 'Auth',
    summary: 'Change my password (other sessions are revoked)',
    success: 204,
    response: 'void',
  },
  'GET /api/v1/auth/me/signature': {
    tag: 'Auth',
    summary: 'My signature picture',
    success: 200,
    response: 'image',
    produces: 'file',
  },
  'PUT /api/v1/auth/me/preferences': {
    tag: 'Auth',
    summary:
      'Save my preferences (Device under test view, Test run list width; null = the default; fields left out keep their value)',
    success: 204,
    response: 'void',
  },
  'PUT /api/v1/auth/me/signature': {
    tag: 'Auth',
    summary: 'Save my signature (PNG or JPEG data URL, at most 200 KB)',
    success: 204,
    response: 'void',
  },
  'DELETE /api/v1/auth/me/signature': {
    tag: 'Auth',
    summary: 'Remove my signature',
    success: 204,
    response: 'void',
  },

  // ---- API access
  'GET /api/v1/auth/tokens': {
    tag: 'API access',
    summary: 'My API tokens (not revoked, newest first)',
    success: 200,
    response: 'ApiTokenDTO[]',
  },
  'POST /api/v1/auth/tokens': {
    tag: 'API access',
    summary: 'Create an API token (the token is shown once)',
    notes: 'Use it as `Authorization: Bearer tmt_…`; at most 20 active tokens per user.',
    success: 201,
    response: 'CreatedTokenDTO',
  },
  'DELETE /api/v1/auth/tokens/{tokenId}': {
    tag: 'API access',
    summary: 'Revoke one of my API tokens',
    success: 204,
    response: 'void',
  },
  'DELETE /api/v1/users/{userId}/tokens': {
    tag: 'API access',
    summary: 'Revoke all API tokens of a user',
    success: 204,
    response: 'void',
  },

  // ---- Users
  'GET /api/v1/users': { tag: 'Users', summary: 'All users', success: 200, response: 'UserDTO[]' },
  'POST /api/v1/users': {
    tag: 'Users',
    summary: 'Create a user (must change the password on first sign-in)',
    success: 201,
    response: 'UserDTO',
  },
  'PATCH /api/v1/users/{userId}': {
    tag: 'Users',
    summary: 'Update a user (name, e-mail, admin, active)',
    success: 200,
    response: 'UserDTO',
  },
  'POST /api/v1/users/{userId}/reset-password': {
    tag: 'Users',
    summary: 'Set a new password (sessions revoked, must change on sign-in)',
    success: 204,
    response: 'void',
  },
  'GET /api/v1/users/lookup': {
    tag: 'Users',
    summary: 'Find active users by name (max 50)',
    success: 200,
    response: 'UserRef[]',
  },

  // ---- Projects
  'GET /api/v1/projects': {
    tag: 'Projects',
    summary: 'My projects (administrators: all)',
    success: 200,
    response: 'ProjectDTO[]',
  },
  'POST /api/v1/projects': {
    tag: 'Projects',
    summary: 'Create a project (the creator becomes lead)',
    success: 201,
    response: 'ProjectDTO',
  },
  'GET /api/v1/projects/{projectId}': {
    tag: 'Projects',
    summary: 'Project details',
    success: 200,
    response: 'ProjectDTO',
  },
  'PATCH /api/v1/projects/{projectId}': {
    tag: 'Projects',
    summary: 'Update project settings (incl. requireCaseReview, defectStuckDays)',
    success: 200,
    response: 'ProjectDTO',
  },
  'GET /api/v1/projects/{projectId}/members': {
    tag: 'Projects',
    summary: 'Project members',
    success: 200,
    response: 'MemberDTO[]',
  },
  'PUT /api/v1/projects/{projectId}/members': {
    tag: 'Projects',
    summary: 'Replace the project members (at least one lead)',
    success: 200,
    response: 'MemberDTO[]',
  },

  // ---- Releases
  'GET /api/v1/projects/{projectId}/releases': {
    tag: 'Releases',
    summary: 'Releases (newest first)',
    notes: '`appVersionId`: the app version the release tests (`GET /app-versions`); null = none.',
    success: 200,
    response: 'ReleaseDTO[]',
  },
  'POST /api/v1/projects/{projectId}/releases': {
    tag: 'Releases',
    summary: 'Create a release',
    notes:
      '`appVersionId` links the app version under test. 422 `BAD_APP_VERSION` when it does not exist, `CATALOG_VERSION_RETIRED` when it is retired.',
    success: 201,
    response: 'ReleaseDTO',
  },
  'PATCH /api/v1/projects/{projectId}/releases/{releaseId}': {
    tag: 'Releases',
    summary: 'Update a release',
    notes:
      'A missing `appVersionId` leaves the link as it is, null takes it away. A retired version cannot be newly chosen (422 `CATALOG_VERSION_RETIRED`); one already linked stays.',
    success: 200,
    response: 'ReleaseDTO',
  },
  'DELETE /api/v1/projects/{projectId}/releases/{releaseId}': {
    tag: 'Releases',
    summary: 'Delete an unused release',
    success: 204,
    response: 'void',
  },

  // ---- Builds
  'GET /api/v1/projects/{projectId}/builds': {
    tag: 'Builds',
    summary: 'Builds (newest first), optionally of one release',
    success: 200,
    response: 'BuildDTO[]',
  },
  'POST /api/v1/projects/{projectId}/releases/{releaseId}/builds': {
    tag: 'Builds',
    summary: 'Create a build of a release',
    success: 201,
    response: 'BuildDTO',
  },
  'PATCH /api/v1/projects/{projectId}/builds/{buildId}': {
    tag: 'Builds',
    summary: 'Update a build',
    success: 200,
    response: 'BuildDTO',
  },
  'DELETE /api/v1/projects/{projectId}/builds/{buildId}': {
    tag: 'Builds',
    summary: 'Delete a build that no run or defect uses',
    success: 204,
    response: 'void',
  },

  // ---- Library
  'GET /api/v1/projects/{projectId}/suites': {
    tag: 'Library',
    summary: 'Test suites',
    success: 200,
    response: 'SuiteDTO[]',
  },
  'POST /api/v1/projects/{projectId}/suites': {
    tag: 'Library',
    summary: 'Create a suite (prefix for display ids, custom fields, environment labels)',
    success: 201,
    response: 'SuiteDTO',
  },
  'GET /api/v1/projects/{projectId}/suites/{suiteId}': {
    tag: 'Library',
    summary: 'Suite details',
    success: 200,
    response: 'SuiteDTO',
  },
  'PATCH /api/v1/projects/{projectId}/suites/{suiteId}': {
    tag: 'Library',
    summary: 'Update a suite (removed field keys are stripped from case values)',
    success: 200,
    response: 'SuiteDTO',
  },
  'DELETE /api/v1/projects/{projectId}/suites/{suiteId}': {
    tag: 'Library',
    summary: 'Delete a suite without runs (archive it otherwise)',
    success: 204,
    response: 'void',
  },
  'GET /api/v1/projects/{projectId}/suites/{suiteId}/sections': {
    tag: 'Library',
    summary: 'Section tree with case counts',
    success: 200,
    response: 'SectionTreeDTO',
  },
  'POST /api/v1/projects/{projectId}/suites/{suiteId}/sections': {
    tag: 'Library',
    summary: 'Create a section',
    success: 201,
    response: 'SectionNode',
  },
  'PATCH /api/v1/projects/{projectId}/sections/{sectionId}': {
    tag: 'Library',
    summary: 'Rename or move a section',
    success: 200,
    response: 'SectionNode',
  },
  'DELETE /api/v1/projects/{projectId}/sections/{sectionId}': {
    tag: 'Library',
    summary: 'Delete a section (optionally moving its content to the parent)',
    success: 204,
    response: 'void',
  },
  'GET /api/v1/projects/{projectId}/suites/{suiteId}/cases': {
    tag: 'Library',
    summary:
      'Test cases of a suite (tree order, paged; status, type, priority and owner take several values)',
    success: 200,
    response: 'Paged<TestCaseDTO>',
  },
  'GET /api/v1/projects/{projectId}/suites/{suiteId}/cases/facets': {
    tag: 'Library',
    summary: 'Value counts of the case list filter menus (each menu leaves its own filter out)',
    success: 200,
    response: 'CaseFacetsDTO',
  },
  'GET /api/v1/projects/{projectId}/cases/search': {
    tag: 'Library',
    summary: 'Search test cases in every suite of the project',
    notes:
      'Free text over titles, codes, texts, steps, tags and custom fields of all active suites; title and code matches come first. `total` counts every match, `items` holds at most `limit`.',
    success: 200,
    response: 'CaseSearchResultDTO',
  },
  'POST /api/v1/projects/{projectId}/suites/{suiteId}/cases': {
    tag: 'Library',
    summary: 'Create a test case (text or step-by-step)',
    notes: 'With `requireCaseReview`, `ready` is stored as `draft` for callers below lead.',
    success: 201,
    response: 'TestCaseDTO',
  },
  'POST /api/v1/projects/{projectId}/suites/{suiteId}/cases/bulk': {
    tag: 'Library',
    summary: 'Bulk action on cases (move, status, type, priority, owner, tags, review, delete)',
    notes: '`delete` and `approve` need the lead role.',
    success: 200,
    response: '{ affected: number }',
  },
  'GET /api/v1/projects/{projectId}/suites/{suiteId}/export.xlsx': {
    tag: 'Library',
    summary: 'Export the suite to Excel (round-trips through import)',
    success: 200,
    response: 'xlsx workbook',
    produces: 'xlsx',
  },
  'GET /api/v1/projects/{projectId}/cases/{caseId}': {
    tag: 'Library',
    summary: 'Test case details (shared steps expanded)',
    success: 200,
    response: 'TestCaseDTO',
  },
  'PATCH /api/v1/projects/{projectId}/cases/{caseId}': {
    tag: 'Library',
    summary: 'Update a test case (optimistic concurrency with `version`)',
    notes:
      'A change of reviewable content moves a `ready` case back to `draft` under review rules.',
    success: 200,
    response: 'TestCaseDTO',
  },
  'DELETE /api/v1/projects/{projectId}/cases/{caseId}': {
    tag: 'Library',
    summary: 'Delete a test case (soft delete)',
    success: 204,
    response: 'void',
  },
  'POST /api/v1/projects/{projectId}/cases/{caseId}/clone': {
    tag: 'Library',
    summary: 'Clone a test case (code cleared, title " (copy)")',
    success: 201,
    response: 'TestCaseDTO',
  },
  'GET /api/v1/projects/{projectId}/cases/{caseId}/versions': {
    tag: 'Library',
    summary: 'Version history of a case (newest first)',
    success: 200,
    response: 'CaseVersionDTO[]',
  },
  'GET /api/v1/projects/{projectId}/cases/{caseId}/runs': {
    tag: 'Library',
    summary: 'Results of a case across runs (newest first)',
    success: 200,
    response: 'CaseRunHistoryItem[]',
  },

  // ---- Reviews
  'POST /api/v1/projects/{projectId}/cases/{caseId}/submit-review': {
    tag: 'Reviews',
    summary: 'Send a case to review (draft/ready → in review)',
    success: 200,
    response: 'TestCaseDTO',
  },
  'POST /api/v1/projects/{projectId}/cases/{caseId}/review': {
    tag: 'Reviews',
    summary: 'Approve a case or request changes',
    success: 200,
    response: 'TestCaseDTO',
  },
  'GET /api/v1/projects/{projectId}/reviews': {
    tag: 'Reviews',
    summary: 'Cases waiting for review (oldest request first, max 500)',
    success: 200,
    response: 'TestCaseDTO[]',
  },
  'GET /api/v1/projects/{projectId}/tags': {
    tag: 'Reviews',
    summary: 'Tags of live cases with counts (max 500)',
    success: 200,
    response: 'TagCountDTO[]',
  },

  // ---- Fixing teams
  'GET /api/v1/projects/{projectId}/defect-teams': {
    tag: 'Fixing teams',
    summary: 'Fixing teams of the project with their leads and open defect counts',
    success: 200,
    response: 'DefectTeamDTO[]',
  },
  'POST /api/v1/projects/{projectId}/defect-teams': {
    tag: 'Fixing teams',
    summary: 'Add a fixing team (name and optional lead)',
    success: 201,
    response: 'DefectTeamDTO',
  },
  'PATCH /api/v1/projects/{projectId}/defect-teams/{teamId}': {
    tag: 'Fixing teams',
    summary: 'Rename a fixing team or change its lead',
    success: 200,
    response: 'DefectTeamDTO',
  },
  'DELETE /api/v1/projects/{projectId}/defect-teams/{teamId}': {
    tag: 'Fixing teams',
    summary: 'Remove a fixing team (its defects keep everything but the team)',
    success: 204,
    response: 'void',
  },

  // ---- Case sets
  'GET /api/v1/projects/{projectId}/case-sets': {
    tag: 'Case sets',
    summary: 'Case sets of the project (`suiteId` = one suite)',
    success: 200,
    response: 'CaseSetDTO[]',
  },
  'POST /api/v1/projects/{projectId}/case-sets': {
    tag: 'Case sets',
    summary: 'Create a case set of one suite',
    success: 201,
    response: 'CaseSetDTO',
  },
  'GET /api/v1/projects/{projectId}/case-sets/{caseSetId}': {
    tag: 'Case sets',
    summary: 'Case set with its cases in library order',
    success: 200,
    response: 'CaseSetDetailDTO',
  },
  'PATCH /api/v1/projects/{projectId}/case-sets/{caseSetId}': {
    tag: 'Case sets',
    summary: 'Rename a case set or change its description',
    success: 200,
    response: 'CaseSetDTO',
  },
  'POST /api/v1/projects/{projectId}/case-sets/{caseSetId}/cases': {
    tag: 'Case sets',
    summary: 'Add cases to a case set (duplicates skipped)',
    success: 200,
    response: 'CaseSetDTO',
  },
  'POST /api/v1/projects/{projectId}/case-sets/{caseSetId}/cases/remove': {
    tag: 'Case sets',
    summary: 'Remove cases from a case set',
    success: 200,
    response: 'CaseSetDTO',
  },
  'DELETE /api/v1/projects/{projectId}/case-sets/{caseSetId}': {
    tag: 'Case sets',
    summary: 'Delete a case set (the cases stay)',
    success: 204,
    response: 'void',
  },
  // ---- Shared steps
  'GET /api/v1/projects/{projectId}/shared-steps': {
    tag: 'Shared steps',
    summary: 'Shared steps (by name)',
    success: 200,
    response: 'SharedStepDTO[]',
  },
  'POST /api/v1/projects/{projectId}/shared-steps': {
    tag: 'Shared steps',
    summary: 'Create a shared step set',
    success: 201,
    response: 'SharedStepDTO',
  },
  'GET /api/v1/projects/{projectId}/shared-steps/{sharedStepId}': {
    tag: 'Shared steps',
    summary: 'Shared step with the cases using it (max 200)',
    success: 200,
    response: 'SharedStepDetailDTO',
  },
  'PATCH /api/v1/projects/{projectId}/shared-steps/{sharedStepId}': {
    tag: 'Shared steps',
    summary: 'Update a shared step (version +1)',
    success: 200,
    response: 'SharedStepDTO',
  },
  'DELETE /api/v1/projects/{projectId}/shared-steps/{sharedStepId}': {
    tag: 'Shared steps',
    summary: 'Delete a shared step (`inline=true` copies its steps into the using cases)',
    success: 204,
    response: 'void',
  },

  // ---- Import
  'POST /api/v1/projects/{projectId}/imports/upload': {
    tag: 'Import',
    summary: 'Upload an Excel/CSV file for import',
    success: 200,
    response: '{ uploadId: string; fileName: string; sheets: ImportSheetInfo[] }',
  },
  'POST /api/v1/projects/{projectId}/imports/analyze': {
    tag: 'Import',
    summary: 'Detect header row, layout and column mapping',
    success: 200,
    response: 'ImportAnalysisDTO',
  },
  'POST /api/v1/projects/{projectId}/imports/preview': {
    tag: 'Import',
    summary: 'Preview an import with a mapping',
    success: 200,
    response: 'ImportPreviewDTO',
  },
  'POST /api/v1/projects/{projectId}/imports/commit': {
    tag: 'Import',
    summary: 'Run the import',
    success: 200,
    response: 'ImportResultDTO',
  },
  'GET /api/v1/projects/{projectId}/imports': {
    tag: 'Import',
    summary: 'Latest 50 imports (Excel and JUnit)',
    success: 200,
    response: 'ImportRecordDTO[]',
  },

  // ---- Plans
  'GET /api/v1/projects/{projectId}/plans': {
    tag: 'Plans',
    summary: 'Test plans (newest first)',
    success: 200,
    response: 'PlanDTO[]',
  },
  'POST /api/v1/projects/{projectId}/plans': {
    tag: 'Plans',
    summary: 'Create a test plan',
    success: 201,
    response: 'PlanDTO',
  },
  'GET /api/v1/projects/{projectId}/plans/doc-no-suggestion': {
    tag: 'Plans',
    summary: 'Next document number for the project pattern',
    success: 200,
    response: '{ docNo: string }',
  },
  'GET /api/v1/projects/{projectId}/plans/{planId}': {
    tag: 'Plans',
    summary: 'Test plan with runs and counts',
    success: 200,
    response: 'PlanDTO',
  },
  'PATCH /api/v1/projects/{projectId}/plans/{planId}': {
    tag: 'Plans',
    summary: 'Update a test plan (judgement, texts, release, template)',
    success: 200,
    response: 'PlanDTO',
  },
  'DELETE /api/v1/projects/{projectId}/plans/{planId}': {
    tag: 'Plans',
    summary: 'Delete a test plan',
    success: 204,
    response: 'void',
  },
  'POST /api/v1/projects/{projectId}/plans/{planId}/complete': {
    tag: 'Plans',
    summary: 'Complete a plan (locks its runs and results)',
    success: 200,
    response: 'PlanDTO',
  },
  'POST /api/v1/projects/{projectId}/plans/{planId}/reopen': {
    tag: 'Plans',
    summary: 'Reopen a completed plan',
    success: 200,
    response: 'PlanDTO',
  },
  'GET /api/v1/projects/{projectId}/plans/{planId}/matrix': {
    tag: 'Plans',
    summary: 'Summary matrix (runs × groups)',
    success: 200,
    response: 'MatrixDTO',
  },
  'GET /api/v1/projects/{projectId}/plans/{planId}/export.xlsx': {
    tag: 'Plans',
    summary: 'Test report from the Excel template (ADR-002)',
    notes:
      '`templateId` 0/omitted = the plan template, else the project default, else built-in. `topic` = one topic or sub-topic (a sheet per run), `runId` = one test run.',
    success: 200,
    response: 'xlsx test report',
    produces: 'xlsx',
  },
  'GET /api/v1/projects/{projectId}/plans/{planId}/topic-summary': {
    tag: 'Plans',
    summary: 'Summary report of one topic (all its test runs, grouped A, B, C …)',
    notes:
      '`columns` = summary | section | type; `groupBy` = an environment list that splits each suite; `refPlanId` adds the same topic of an earlier plan.',
    success: 200,
    response: 'TopicSummaryDTO',
  },
  'GET /api/v1/projects/{projectId}/plans/{planId}/topic-summary.xlsx': {
    tag: 'Plans',
    summary: 'Topic summary report workbook (Summary sheet, reference sheet)',
    success: 200,
    response: 'xlsx topic summary report',
    produces: 'xlsx',
  },
  'PUT /api/v1/projects/{projectId}/plans/{planId}/topic-summary/notes': {
    tag: 'Plans',
    summary: 'Save the texts of a topic summary report (purpose, method, criteria, scope, remarks)',
    success: 200,
    response: 'TopicNotesDTO',
  },
  'GET /api/v1/projects/{projectId}/plans/{planId}/reviews': {
    tag: 'Plans',
    summary: 'Review status of every test report of the plan and of the test plan document (@plan)',
    success: 200,
    response: 'ReportReviewDTO[]',
  },
  'POST /api/v1/projects/{projectId}/plans/{planId}/reviews': {
    tag: 'Plans',
    summary: 'Create the review of a report when missing (comments hang on its id)',
    notes: '`topic` = a topic or sub-topic of the plan, or `@plan` for the test plan document.',
    success: 201,
    response: 'ReportReviewDTO',
  },
  'POST /api/v1/projects/{projectId}/plans/{planId}/reviews/approve': {
    tag: 'Plans',
    summary: 'Approve: sign the Approve box (manager; admins with forUserId = a manager)',
    notes: 'No lock: a later change of its runs, results or texts clears all signatures.',
    success: 201,
    response: 'ReportReviewDTO',
  },
  'POST /api/v1/projects/{projectId}/plans/{planId}/reviews/submit': {
    tag: 'Plans',
    summary: 'Make: submit a report or the test plan for review with your signature (tester, lead)',
    success: 201,
    response: 'ReportReviewDTO',
  },
  'POST /api/v1/projects/{projectId}/plans/{planId}/reviews/check': {
    tag: 'Plans',
    summary: 'Check: sign the Check box (lead)',
    success: 201,
    response: 'ReportReviewDTO',
  },
  'POST /api/v1/projects/{projectId}/plans/{planId}/reviews/reset': {
    tag: 'Plans',
    summary: 'Clear the Make / Check / Approve boxes (lead, manager)',
    success: 201,
    response: 'ReportReviewDTO',
  },
  'GET /api/v1/projects/{projectId}/plans/{planId}/reviews/{reviewId}/signature/{slot}': {
    tag: 'Plans',
    summary: 'Signature picture of a signed box (made | checked | approved)',
    success: 200,
    response: 'image',
    produces: 'file',
  },
  'POST /api/v1/projects/{projectId}/plans/{planId}/test-plan/rows/{rowId}/mark': {
    tag: 'Plans',
    summary: "Set or clear the caller's reviewed mark on a test plan row (lead, manager)",
    success: 201,
    response: 'TestPlanDocDTO',
  },
  'GET /api/v1/projects/{projectId}/plans/{planId}/test-plan': {
    tag: 'Plans',
    summary: "The plan's own test plan table (topics, sub-topics, generated values, pictures)",
    notes:
      'Created on first open from the runs (one topic per suite topic, one row per suite) with the values typed before.',
    success: 200,
    response: 'TestPlanDocDTO',
  },
  'POST /api/v1/projects/{projectId}/plans/{planId}/test-plan/topics': {
    tag: 'Plans',
    summary: 'Add a topic (with one empty sub-topic)',
    success: 201,
    response: 'TestPlanDocDTO',
  },
  'PATCH /api/v1/projects/{projectId}/plans/{planId}/test-plan/topics/{topicId}': {
    tag: 'Plans',
    summary: 'Rename a topic',
    success: 200,
    response: 'TestPlanDocDTO',
  },
  'DELETE /api/v1/projects/{projectId}/plans/{planId}/test-plan/topics/{topicId}': {
    tag: 'Plans',
    summary: 'Delete a topic with its sub-topics',
    success: 200,
    response: 'TestPlanDocDTO',
  },
  'POST /api/v1/projects/{projectId}/plans/{planId}/test-plan/topics/{topicId}/move': {
    tag: 'Plans',
    summary: 'Move a topic up or down',
    success: 201,
    response: 'TestPlanDocDTO',
  },
  'POST /api/v1/projects/{projectId}/plans/{planId}/test-plan/rows': {
    tag: 'Plans',
    summary: 'Add a sub-topic to a topic',
    success: 201,
    response: 'TestPlanDocDTO',
  },
  'PATCH /api/v1/projects/{projectId}/plans/{planId}/test-plan/rows/{rowId}': {
    tag: 'Plans',
    summary: 'Edit a sub-topic row',
    notes:
      "Device / PIC / result / Doc No. '' = generated from the linked suites; notTested = grey.",
    success: 200,
    response: 'TestPlanDocDTO',
  },
  'DELETE /api/v1/projects/{projectId}/plans/{planId}/test-plan/rows/{rowId}': {
    tag: 'Plans',
    summary: 'Delete a sub-topic row and its pictures',
    success: 200,
    response: 'TestPlanDocDTO',
  },
  'POST /api/v1/projects/{projectId}/plans/{planId}/test-plan/rows/{rowId}/move': {
    tag: 'Plans',
    summary: 'Move a sub-topic up or down (across topics at the edges)',
    success: 201,
    response: 'TestPlanDocDTO',
  },
  'POST /api/v1/projects/{projectId}/plans/{planId}/test-plan/copy': {
    tag: 'Plans',
    summary: "Copy another plan's test plan into this one (only while nobody edited it)",
    notes: '409 TEST_PLAN_NOT_EMPTY otherwise; Result is not copied.',
    success: 201,
    response: 'TestPlanDocDTO',
  },
  'PUT /api/v1/projects/{projectId}/plans/{planId}/test-plan/print-setup': {
    tag: 'Plans',
    summary: 'Save the page setup of the printed test plan and its Excel export',
    notes: 'Presentation only: does not clear signatures and is allowed on completed plans.',
    success: 200,
    response: 'PrintSetup',
  },
  'GET /api/v1/projects/{projectId}/plans/{planId}/test-plan.xlsx': {
    tag: 'Plans',
    summary: 'Test plan form: topics, sub-topics, devices, results and report numbers',
    notes: '`templateId` 0/omitted = built-in layout, else that template (`${table:topics.*}`).',
    success: 200,
    response: 'xlsx test plan',
    produces: 'xlsx',
  },
  'PUT /api/v1/projects/{projectId}/plans/{planId}/signed-copy': {
    tag: 'Plans',
    summary: 'Attach the signed report (allowed on completed plans)',
    success: 200,
    response: 'AttachmentDTO',
  },
  'DELETE /api/v1/projects/{projectId}/plans/{planId}/signed-copy': {
    tag: 'Plans',
    summary: 'Remove the signed report',
    success: 204,
    response: 'void',
  },

  // ---- Runs
  'GET /api/v1/projects/{projectId}/plans/{planId}/runs': {
    tag: 'Runs',
    summary: 'Runs of a plan',
    success: 200,
    response: 'RunDTO[]',
  },
  'POST /api/v1/projects/{projectId}/plans/{planId}/runs': {
    tag: 'Runs',
    summary: 'Create a run from suite cases (sections, cases, priorities, tags, statuses)',
    notes:
      'Optional `unit`: the AC unit that is tested, as in `PUT …/runs/{runId}/configuration`. The run, its unit, the filled environment rows and the request are saved together or not at all, with the same answers when something is missing.',
    success: 201,
    response: 'RunDTO',
  },
  'GET /api/v1/projects/{projectId}/runs': {
    tag: 'Runs',
    summary:
      'Runs of every plan (most recently changed first, or in group order with group=topic; paged)',
    success: 200,
    response: 'Paged<RunDTO>',
  },
  'GET /api/v1/projects/{projectId}/runs/facets': {
    tag: 'Runs',
    summary: 'Value counts of the run list filter menus (each menu leaves its own filter out)',
    success: 200,
    response: 'RunFacetsDTO',
  },
  'GET /api/v1/projects/{projectId}/runs/groups': {
    tag: 'Runs',
    summary: 'Runs matching the list filters counted by Topic → Sub topic, results summed',
    success: 200,
    response: 'RunGroupsDTO',
  },
  'GET /api/v1/projects/{projectId}/runs/assignees': {
    tag: 'Runs',
    summary: 'Who may be given a run or a case',
    success: 200,
    response: 'UserRef[]',
  },
  'GET /api/v1/projects/{projectId}/runs/{runId}': {
    tag: 'Runs',
    summary: 'Run details with counts and estimate',
    success: 200,
    response: 'RunDTO',
  },
  'PATCH /api/v1/projects/{projectId}/runs/{runId}': {
    tag: 'Runs',
    summary: 'Update a run (code, environment, tester, judgement…)',
    success: 200,
    response: 'RunDTO',
  },
  'DELETE /api/v1/projects/{projectId}/runs/{runId}': {
    tag: 'Runs',
    summary: 'Delete a run',
    success: 204,
    response: 'void',
  },
  'POST /api/v1/projects/{projectId}/runs/{runId}/duplicate': {
    tag: 'Runs',
    summary: 'Duplicate a run (same cases, fresh results)',
    notes:
      'The class of the unit comes along, its IDs do not: they are offered until somebody confirms them.',
    success: 201,
    response: 'RunDTO',
  },
  'GET /api/v1/projects/{projectId}/runs/{runId}/cases': {
    tag: 'Runs',
    summary: 'Run cases in execution order',
    success: 200,
    response: 'RunCaseDTO[]',
  },
  'POST /api/v1/projects/{projectId}/runs/{runId}/cases': {
    tag: 'Runs',
    summary: 'Add library cases to a run (existing ones skipped)',
    success: 200,
    response: '{ added: number }',
  },
  'POST /api/v1/projects/{projectId}/runs/{runId}/cases/remove': {
    tag: 'Runs',
    summary: 'Remove run cases (executed ones need a lead)',
    success: 200,
    response: '{ removed: number }',
  },
  'POST /api/v1/projects/{projectId}/runs/{runId}/rerun': {
    tag: 'Runs',
    summary: 'Re-run the cases of a run whose result is in `statuses`',
    notes:
      'Optional `runCaseIds` limits the re-run to those cases; `buildId` is the build to test. With `copyEnvironment` the class of the unit comes along, its IDs do not.',
    success: 201,
    response: 'RunDTO',
  },
  'GET /api/v1/projects/{projectId}/runs/{runId}/configuration': {
    tag: 'Runs',
    summary:
      'The AC unit that a run tested: IDs as read, the linked set or the request, and its state',
    notes:
      'Always 200; without a unit `state` is `not_recorded` and `fromEnvironment` says what the environment names. `offer`: the IDs of the run it was copied from, while nobody confirmed them. `differences`: environment rows that say something else than the reading. Of the request only what you may see of its run is sent.',
    success: 200,
    response: 'RunUnitDTO',
  },
  'PUT /api/v1/projects/{projectId}/runs/{runId}/configuration': {
    tag: 'Runs',
    summary: 'Record or change the unit of a run',
    notes:
      'Send `updatedAt` as you saw it, null when the run had no unit; 409 `RUN_UNIT_CHANGED` has the unit as it is now in `details.unit`. An empty ID means not read; `configurationId` alone takes the IDs of that set. IDs that the class uses or used link the run at once. Others join a waiting request with the same IDs or send a new one. 422 `RUN_UNIT_ANSWER_REQUIRED` says in `details.ask` what is missing: `set` (choose one of `details.sets`), `kind` (what happened; a correction also needs `wrongConfigurationId`, the id of `details.recorded`), `label` (Develop or Final). 422 `RUN_UNIT_SET_DIFFERS`: the chosen set does not have the IDs. Empty environment rows that name the unit are filled; signatures are cleared only when a row changed.',
    success: 200,
    response: 'RunUnitDTO',
  },
  'DELETE /api/v1/projects/{projectId}/runs/{runId}/configuration': {
    tag: 'Runs',
    summary: 'Remove the unit of a run that tested none',
    notes:
      'Empties the environment rows that TMT filled in. A waiting request that no other run belongs to is withdrawn.',
    success: 200,
    response: 'RunUnitDTO',
  },
  'GET /api/v1/projects/{projectId}/plans/{planId}/unit-check': {
    tag: 'Runs',
    summary: 'Runs whose unit cannot be put right after the plan is completed',
    notes:
      'In the order of the plan, each with its `reason`. A run without a unit is named only when another run of the plan has one. It is a warning: the plan can be completed.',
    success: 200,
    response: 'RunUnitCheckDTO',
  },
  'GET /api/v1/projects/{projectId}/team/topics': {
    tag: 'Runs',
    summary: 'Team page: topics and sub topics with their numbers, without the runs',
    notes:
      '`release` = active (default; all when no release is active), all, none or a release id. Filters: view (all, noTester, overdue, unfinished), person, topic, suiteId, state, buildId, dueBefore, noDue, q.',
    success: 200,
    response: 'TeamTopicsDTO',
  },
  'GET /api/v1/projects/{projectId}/team/runs': {
    tag: 'Runs',
    summary: 'Team page: the matching runs, one page',
    notes:
      '`release` = active (default; all when no release is active), all, none or a release id. Filters: view (all, noTester, overdue, unfinished), person, topic, suiteId, state, buildId, dueBefore, noDue, q. `sort` = group or due; `pageSize` is one of the list page sizes.',
    success: 200,
    response: 'TeamRunsDTO',
  },
  'GET /api/v1/projects/{projectId}/team/load': {
    tag: 'Runs',
    summary: 'Team page: load per person, the runs without a tester and the total',
    notes:
      '`release` = active (default; all when no release is active), all, none or a release id. ',
    success: 200,
    response: 'TeamLoadDTO',
  },
  'GET /api/v1/projects/{projectId}/team/selection': {
    tag: 'Runs',
    summary: 'Team page: every matching run that can be handed out (never paged)',
    notes:
      '`release` = active (default; all when no release is active), all, none or a release id. Filters: view (all, noTester, overdue, unfinished), person, topic, suiteId, state, buildId, dueBefore, noDue, q.',
    success: 200,
    response: 'TeamSelectionDTO',
  },
  'POST /api/v1/projects/{projectId}/team/assign-runs': {
    tag: 'Runs',
    summary: 'Team page: give several runs to people, or take them back',
    notes: 'Answers per run; `undo` puts back what was there. At most `team.assignMaxRuns` runs.',
    success: 200,
    response: 'TeamAssignRunsDTO',
  },
  'GET /api/v1/projects/{projectId}/topics': {
    tag: 'Runs',
    summary: 'Progress by topic and suite of a release (whole team or one person)',
    notes:
      'Runs of a release grouped by the topic of their suite. Without `userId` it is the whole team (managers and leads); with `userId` the runs the person tests or has a case in (own list: any member, another person: managers and leads; 422 BAD_USER for somebody who is no member and has no work in the project). `counts` / `total` are the person’s cases, `runCounts` / `runTotal` the whole run, and `state`, `dueDate` and `overdue` always follow the whole run (a run of a completed plan is never overdue, and its date does not count as the suite’s). Managers and leads also get `openRuns` (runs of plans that are not completed, each counted once, for the whole release) and the suites without a run.',
    success: 200,
    response: 'TopicsDTO',
  },
  'POST /api/v1/projects/{projectId}/topics/assign-run': {
    tag: 'Runs',
    summary: 'Give one run to a person',
    notes:
      'Sets the tester (null = none) and, when `dueDate` is sent, the due date of one run. Open to managers and leads (`assignTopics`). A run in a completed plan is refused (409 PLAN_LOCKED). With the tester the run already has (or null when nobody holds it) only a new due date is saved and logged. Case-level assignments stay.',
    success: 200,
    response: 'AssignRunResultDTO',
  },
  'POST /api/v1/projects/{projectId}/runs/{runId}/assign': {
    tag: 'Runs',
    summary: 'Assign run cases (null = back to the run tester)',
    notes: 'Open to managers and leads (`assignTopics`).',
    success: 200,
    response: '{ affected: number }',
  },
  'POST /api/v1/projects/{projectId}/runs/{runId}/hand-back': {
    tag: 'Runs',
    summary: 'Give a run back to nobody',
    notes:
      'A tester for their own run, or a manager or lead. Clears the case assignments of that tester in the run, keeps results, tells the project leads. Refused for a completed plan (409 PLAN_LOCKED), a finished run (409 RUN_FINISHED) and a run nobody has (409 RUN_HAS_NO_TESTER).',
    success: 200,
    response: 'RunDTO',
  },
  'GET /api/v1/projects/{projectId}/runs/{runId}/report': {
    tag: 'Runs',
    summary: 'Run report (times in REPORT_TIMEZONE)',
    success: 200,
    response: 'RunReportDTO',
  },
  'GET /api/v1/projects/{projectId}/runs/{runId}/report.xlsx': {
    tag: 'Runs',
    summary: 'Run report workbook (Summary, Results, Steps)',
    success: 200,
    response: 'xlsx run report',
    produces: 'xlsx',
  },

  // ---- Time entries
  'GET /api/v1/projects/{projectId}/runs/{runId}/time-entries': {
    tag: 'Time entries',
    summary: 'Time logged on a run outside its cases',
    success: 200,
    response: 'TimeEntryDTO[]',
  },
  'POST /api/v1/projects/{projectId}/runs/{runId}/time-entries': {
    tag: 'Time entries',
    summary: 'Log time on a run (set-up or other work)',
    success: 201,
    response: 'TimeEntryDTO',
  },
  'DELETE /api/v1/projects/{projectId}/runs/{runId}/time-entries/{entryId}': {
    tag: 'Time entries',
    summary: 'Remove a time entry (author or lead)',
    success: 204,
    response: 'void',
  },

  // ---- Results
  'POST /api/v1/projects/{projectId}/runs/{runId}/results/bulk': {
    tag: 'Results',
    summary: 'Set one result on many run cases',
    notes:
      '`scope: untested` leaves the cases that are not untested any more (`skipped`), decided under the row lock; `all` replaces every result. Omitted = every case, keeping actual results and step results. NG saved in the app needs `actualResult` (422 NG_NEEDS_TEXT). `resultIds` are the history entries, for undo.',
    success: 200,
    response: 'BulkResultDTO',
  },
  'POST /api/v1/projects/{projectId}/runs/{runId}/results/undo': {
    tag: 'Results',
    summary: 'Take back own results',
    notes:
      'Each given history entry is taken back when it is still the newest of its case, was recorded by the caller and the plan is editable. The row is marked (`undoneAt`), never deleted, and the case shows the result before it. No age limit; asking again answers the same.',
    success: 200,
    response: 'UndoResultsDTO',
  },
  'GET /api/v1/projects/{projectId}/run-cases/{runCaseId}': {
    tag: 'Results',
    summary: 'Run case with history, attachments, defects and other runs',
    success: 200,
    response: 'RunCaseDetailDTO',
  },
  'PUT /api/v1/projects/{projectId}/run-cases/{runCaseId}/result': {
    tag: 'Results',
    summary: 'Record a result (source `api` with a token)',
    success: 200,
    response: 'RunCaseDTO',
  },

  // ---- Automation
  'POST /api/v1/projects/{projectId}/runs/{runId}/junit': {
    tag: 'Automation',
    summary: 'Import JUnit XML results into a run',
    notes:
      'Matching `auto`: tmt_id/tmt_case/case_id/test_id property → code → display id → title. `dryRun=true` previews without writing; `createMissing=true` adds library cases.',
    success: 200,
    response: 'JunitImportResultDTO',
  },

  // ---- Defects
  'GET /api/v1/projects/{projectId}/defects': {
    tag: 'Defects',
    summary: 'Defects (most recently changed first, paged)',
    notes:
      "`stuck=1` keeps defects open longer than the project's `defectStuckDays` (from `createdAt`; Closed and Rejected never count); `assigneeId` accepts `none` for unassigned; `sort=oldest` lists the longest open first.",
    success: 200,
    response: 'Paged<DefectListItem>',
  },
  'GET /api/v1/projects/{projectId}/defects/facets': {
    tag: 'Defects',
    summary: 'Value counts of the defect list filter menus (each menu leaves its own filter out)',
    notes:
      '`stuck` = how many match the other filters and are stuck (status left out); the status counts ignore `stuck`; unassigned defects count under `assignee.none`.',
    success: 200,
    response: 'DefectFacetsDTO',
  },
  'POST /api/v1/projects/{projectId}/defects': {
    tag: 'Defects',
    summary: 'Report a defect (optionally from an NG run case)',
    success: 201,
    response: 'DefectDTO',
  },
  'GET /api/v1/projects/{projectId}/defects/{defectId}': {
    tag: 'Defects',
    summary: 'Defect details',
    success: 200,
    response: 'DefectDTO',
  },
  'PATCH /api/v1/projects/{projectId}/defects/{defectId}': {
    tag: 'Defects',
    summary: 'Update a defect',
    success: 200,
    response: 'DefectDTO',
  },
  'POST /api/v1/projects/{projectId}/defects/{defectId}/transition': {
    tag: 'Defects',
    summary: 'Move a defect through its workflow',
    success: 200,
    response: 'DefectDTO',
  },
  'POST /api/v1/projects/{projectId}/defects/{defectId}/links': {
    tag: 'Defects',
    summary: 'Link a defect to a run case',
    success: 200,
    response: 'DefectDTO',
  },
  'DELETE /api/v1/projects/{projectId}/defects/{defectId}/links/{linkId}': {
    tag: 'Defects',
    summary: 'Remove a defect link',
    success: 204,
    response: 'void',
  },
  'DELETE /api/v1/projects/{projectId}/defects/{defectId}': {
    tag: 'Defects',
    summary: 'Delete a defect',
    success: 204,
    response: 'void',
  },

  // ---- Collaboration
  'GET /api/v1/projects/{projectId}/comments': {
    tag: 'Collaboration',
    summary: 'Comments of an entity (oldest first)',
    success: 200,
    response: 'CommentDTO[]',
  },
  'POST /api/v1/projects/{projectId}/comments': {
    tag: 'Collaboration',
    summary: 'Comment on a defect, run case, test case, plan or test report',
    notes:
      'Test report comments (`topic_report`, entityId = review id) are open to testers, leads and managers and may reply to a top-level comment (`parentId`).',
    success: 201,
    response: 'CommentDTO',
  },
  'POST /api/v1/projects/{projectId}/comments/{commentId}/resolve': {
    tag: 'Collaboration',
    summary: 'Mark a test report comment thread fixed',
    success: 201,
    response: 'CommentDTO',
  },
  'POST /api/v1/projects/{projectId}/comments/{commentId}/reopen': {
    tag: 'Collaboration',
    summary: 'Reopen a test report comment thread',
    success: 201,
    response: 'CommentDTO',
  },
  'DELETE /api/v1/projects/{projectId}/comments/{commentId}': {
    tag: 'Collaboration',
    summary: 'Delete a comment (author or lead)',
    success: 204,
    response: 'void',
  },
  'GET /api/v1/projects/{projectId}/attachments': {
    tag: 'Collaboration',
    summary: 'Attachments of an entity',
    success: 200,
    response: 'AttachmentDTO[]',
  },
  'POST /api/v1/projects/{projectId}/attachments': {
    tag: 'Collaboration',
    summary: 'Upload an attachment (evidence, logs, screenshots)',
    success: 201,
    response: 'AttachmentDTO',
  },
  'GET /api/v1/projects/{projectId}/attachments/{attachmentId}/download': {
    tag: 'Collaboration',
    summary: 'Download an attachment (inline for images, PDF, video, text)',
    success: 200,
    response: 'file',
    produces: 'file',
  },
  'DELETE /api/v1/projects/{projectId}/attachments/{attachmentId}': {
    tag: 'Collaboration',
    summary: 'Delete an attachment (uploader or lead)',
    success: 204,
    response: 'void',
  },
  'GET /api/v1/projects/{projectId}/activity': {
    tag: 'Collaboration',
    summary: 'Activity log (newest first)',
    success: 200,
    response: 'ActivityDTO[]',
  },

  // ---- Reports
  'GET /api/v1/projects/{projectId}/dashboard': {
    tag: 'Reports',
    summary: 'Dashboard of a release (default: newest active, else newest)',
    success: 200,
    response: 'DashboardDTO',
  },
  'GET /api/v1/projects/{projectId}/my-work': {
    tag: 'Reports',
    summary: 'Run cases waiting for me and my results of a day or week',
    notes:
      'Waiting = assigned to me (else the run tester is me) in not-completed plans. `range` day|week (Monday–Sunday) around `date` (REPORT_TIMEZONE). `userId` = another member, or somebody with a run or a case in the project (managers and leads; others 422 BAD_USER).',
    success: 200,
    response: 'MyWorkDTO',
  },
  'GET /api/v1/projects/{projectId}/reports/trend': {
    tag: 'Reports',
    summary: 'Daily results, burndown and pass rate (REPORT_TIMEZONE days)',
    notes: 'Scope: `planId` (wins) or `releaseId` or the whole project.',
    success: 200,
    response: 'ReportTrendDTO',
  },
  'GET /api/v1/projects/{projectId}/reports/workload': {
    tag: 'Reports',
    summary: 'Run cases per effective assignee, and runs held, over open plans',
    notes:
      'A person holds a run (`runs`) when they are its tester or a case in it is assigned to them: a run of two people counts for both, so the rows do not add up; the total is `openRuns` of the topics. `unfinishedRuns` have an untested case, whoever has it, or no case. The row without a user counts the runs without a tester.',
    success: 200,
    response: 'WorkloadRowDTO[]',
  },
  'GET /api/v1/projects/{projectId}/reports/defects': {
    tag: 'Reports',
    summary: 'Defects by status/severity, open trend, assignees, top cases',
    success: 200,
    response: 'DefectReportDTO',
  },
  'GET /api/v1/projects/{projectId}/reports/releases': {
    tag: 'Reports',
    summary: 'Release comparison (newest release first)',
    success: 200,
    response: 'ReleaseComparisonRowDTO[]',
  },
  'GET /api/v1/projects/{projectId}/reports/coverage': {
    tag: 'Reports',
    summary: 'Coverage per suite (latest run case of every library case)',
    success: 200,
    response: 'CoverageRowDTO[]',
  },
  'GET /api/v1/projects/{projectId}/reports/traceability': {
    tag: 'Reports',
    summary: 'Traceability: cases grouped by reference with latest results and defects',
    success: 200,
    response: 'TraceabilityDTO',
  },
  'GET /api/v1/projects/{projectId}/reports/reopens': {
    tag: 'Reports',
    summary: 'Defect reopen counts by release, build, platform and topic',
    notes:
      'Counted from the status changes to Reopened in the activity log; scope: `releaseId` or the whole project.',
    success: 200,
    response: 'ReopenReportDTO',
  },
  'GET /api/v1/projects/{projectId}/reports/compare/sides': {
    tag: 'Reports',
    summary: 'Runs and builds that can be compared (newest first)',
    success: 200,
    response: 'CompareSideDTO[]',
  },
  'GET /api/v1/projects/{projectId}/reports/compare': {
    tag: 'Reports',
    summary: 'What changed per test case between two runs or two builds',
    notes:
      '`base` and `target` are `run:<id>` or `build:<id>`. A build side uses the latest result of each case over the runs of that build. Cases are matched by library case.',
    success: 200,
    response: 'CompareDTO',
  },
  'GET /api/v1/projects/{projectId}/reports/build-matrix': {
    tag: 'Reports',
    summary: 'The latest result of every test case on two or more builds, side by side',
    notes:
      '`builds` is a comma-separated list of build ids (two up to `limits.maxMatrixBuilds` of `GET /options`), shown oldest build first; `suiteId` limits it to one suite. Per case, `change` compares the first build with the last one.',
    success: 200,
    response: 'BuildMatrixDTO',
  },
  'GET /api/v1/projects/{projectId}/reports/release-summary': {
    tag: 'Reports',
    summary: 'Release summary: quality gate, key figures, defects per build and by suite › section',
    notes:
      '`releaseId` is required. `builds` (comma-separated build ids of the release; omitted = all) limits the rows, the run cases and the defects to those builds. `exclude` lists defect statuses not counted (omitted = `rejected`; `none` = count all). The gate criteria are the project setting `releaseGate` (PATCH project). Pass rate and executed share come from the current results of the release run cases; the per-build pass rate from the latest result of each case in the runs of that build. Still open and closure rate are cumulative in build order.',
    success: 200,
    response: 'ReleaseSummaryDTO',
  },
  'GET /api/v1/projects/{projectId}/reports/release-summary.xlsx': {
    tag: 'Reports',
    summary: 'Release summary workbook (Summary, Per build, By suite › section)',
    notes: 'Same query as `reports/release-summary`; tables only.',
    success: 200,
    response: 'xlsx release summary',
    produces: 'xlsx',
  },
  'GET /api/v1/projects/{projectId}/requirements': {
    tag: 'Requirements',
    summary: 'List requirements with the number of cases linked to or citing each',
    success: 200,
    response: 'RequirementListItemDTO[]',
  },
  'POST /api/v1/projects/{projectId}/requirements': {
    tag: 'Requirements',
    summary: 'Add a requirement (ID, title, description, source document)',
    success: 201,
    response: 'RequirementDTO',
  },
  'POST /api/v1/projects/{projectId}/requirements/import/analyze': {
    tag: 'Requirements',
    summary: 'Excel/CSV import of requirements: sheets, header row and column suggestions',
    success: 200,
    response: 'RequirementImportAnalysisDTO',
  },
  'POST /api/v1/projects/{projectId}/requirements/import/preview': {
    tag: 'Requirements',
    summary: 'Excel/CSV import of requirements: what each row would do (nothing is written)',
    success: 200,
    response: 'RequirementImportPreviewDTO',
  },
  'POST /api/v1/projects/{projectId}/requirements/import/commit': {
    tag: 'Requirements',
    summary: 'Excel/CSV import of requirements: create and update them',
    success: 200,
    response: 'RequirementImportResultDTO',
  },
  'POST /api/v1/projects/{projectId}/requirements/jira/import': {
    tag: 'Requirements',
    summary: 'Read issues from Jira (keys or JQL) into requirements — Jira is only read',
    success: 200,
    response: 'RequirementJiraResultDTO',
  },
  'POST /api/v1/projects/{projectId}/requirements/jira/sync': {
    tag: 'Requirements',
    summary: 'Refresh title, description and status of the requirements read from Jira',
    success: 200,
    response: 'RequirementJiraResultDTO',
  },
  'GET /api/v1/projects/{projectId}/requirements/{requirementId}': {
    tag: 'Requirements',
    summary: 'One requirement with its linked and citing cases',
    success: 200,
    response: 'RequirementDTO',
  },
  'PATCH /api/v1/projects/{projectId}/requirements/{requirementId}': {
    tag: 'Requirements',
    summary: 'Edit a requirement (a Jira requirement keeps the text Jira gave it)',
    success: 200,
    response: 'RequirementDTO',
  },
  'DELETE /api/v1/projects/{projectId}/requirements/{requirementId}': {
    tag: 'Requirements',
    summary: 'Delete a requirement and its case links',
    success: 204,
    response: 'void',
  },
  'POST /api/v1/projects/{projectId}/requirements/{requirementId}/review': {
    tag: 'Requirements',
    summary: 'Confirm that the cases still fit after the requirement text changed',
    success: 200,
    response: 'RequirementDTO',
  },
  'PUT /api/v1/projects/{projectId}/requirements/{requirementId}/cases': {
    tag: 'Requirements',
    summary: 'Replace the cases linked to a requirement',
    success: 200,
    response: 'RequirementDTO',
  },
  'GET /api/v1/projects/{projectId}/notifications': {
    tag: 'Notifications',
    summary: 'My notifications in the project (newest first) with the unread count',
    success: 200,
    response: 'NotificationListDTO',
  },
  'POST /api/v1/projects/{projectId}/notifications/read-all': {
    tag: 'Notifications',
    summary: 'Mark all my notifications as read',
    success: 204,
    response: 'void',
  },
  'POST /api/v1/projects/{projectId}/notifications/{notificationId}/read': {
    tag: 'Notifications',
    summary: 'Mark one notification as read',
    success: 204,
    response: 'void',
  },
  'GET /api/v1/projects/{projectId}/devices': {
    tag: 'Devices',
    summary: 'List test devices (filter by kind, status, holder or text)',
    success: 200,
    response: 'DeviceDTO[]',
  },
  'POST /api/v1/projects/{projectId}/devices': {
    tag: 'Devices',
    summary: 'Register a test device',
    success: 201,
    response: 'DeviceDTO',
  },
  'PATCH /api/v1/projects/{projectId}/devices/{deviceId}': {
    tag: 'Devices',
    summary: 'Change a device, or send it to repair and back',
    notes: 'A device someone holds cannot be sent to repair: it is returned first.',
    success: 200,
    response: 'DeviceDTO',
  },
  'GET /api/v1/projects/{projectId}/devices/{deviceId}': {
    tag: 'Devices',
    summary: 'One device (the page behind its QR sticker)',
    success: 200,
    response: 'DeviceDTO',
  },
  'DELETE /api/v1/projects/{projectId}/devices/{deviceId}': {
    tag: 'Devices',
    summary: 'Delete a device',
    success: 204,
    response: 'void',
  },
  'POST /api/v1/projects/{projectId}/devices/{deviceId}/check-out': {
    tag: 'Devices',
    summary: 'Take a free device (the caller becomes its holder)',
    success: 200,
    response: 'DeviceDTO',
  },
  'POST /api/v1/projects/{projectId}/devices/{deviceId}/return': {
    tag: 'Devices',
    summary: 'Give a device back (the holder, or a lead for someone else)',
    success: 200,
    response: 'DeviceDTO',
  },
  'GET /api/v1/projects/{projectId}/sessions': {
    tag: 'Sessions',
    summary: 'List exploratory sessions (newest first)',
    success: 200,
    response: 'SessionListItemDTO[]',
  },
  'POST /api/v1/projects/{projectId}/sessions': {
    tag: 'Sessions',
    summary: 'Plan an exploratory session (charter, owner, time box, release, build, references)',
    success: 201,
    response: 'SessionDTO',
  },
  'GET /api/v1/projects/{projectId}/sessions/{sessionId}': {
    tag: 'Sessions',
    summary: 'One session with its notes timeline and linked defects',
    success: 200,
    response: 'SessionDTO',
  },
  'PATCH /api/v1/projects/{projectId}/sessions/{sessionId}': {
    tag: 'Sessions',
    summary: 'Change a session (also the debrief summary)',
    success: 200,
    response: 'SessionDTO',
  },
  'DELETE /api/v1/projects/{projectId}/sessions/{sessionId}': {
    tag: 'Sessions',
    summary: 'Delete a session (owner, creator or lead)',
    success: 204,
    response: 'void',
  },
  'POST /api/v1/projects/{projectId}/sessions/{sessionId}/start': {
    tag: 'Sessions',
    summary: 'Start a planned session (the clock starts)',
    success: 200,
    response: 'SessionDTO',
  },
  'POST /api/v1/projects/{projectId}/sessions/{sessionId}/complete': {
    tag: 'Sessions',
    summary: 'Complete a session in progress (the clock stops)',
    success: 200,
    response: 'SessionDTO',
  },
  'POST /api/v1/projects/{projectId}/sessions/{sessionId}/resume': {
    tag: 'Sessions',
    summary: 'Take a completed session up again',
    success: 200,
    response: 'SessionDTO',
  },
  'POST /api/v1/projects/{projectId}/sessions/{sessionId}/notes': {
    tag: 'Sessions',
    summary: 'Add a note, bug, question or idea to the timeline',
    success: 201,
    response: 'SessionNoteDTO',
  },
  'DELETE /api/v1/projects/{projectId}/sessions/{sessionId}/notes/{noteId}': {
    tag: 'Sessions',
    summary: 'Delete a note (author or lead)',
    success: 204,
    response: 'void',
  },
  'POST /api/v1/projects/{projectId}/sessions/{sessionId}/defects': {
    tag: 'Sessions',
    summary: 'Link a defect of the project to the session',
    success: 200,
    response: 'SessionDTO',
  },
  'DELETE /api/v1/projects/{projectId}/sessions/{sessionId}/defects/{defectId}': {
    tag: 'Sessions',
    summary: 'Unlink a defect',
    success: 200,
    response: 'SessionDTO',
  },
  'GET /api/v1/projects/{projectId}/reports/schedule': {
    tag: 'Reports',
    summary: 'Runs with their planned window, topic and tester (release Gantt)',
    notes:
      'Start is the plan start date; due is the run due date, else the plan due date. Scope: `releaseId` or the whole project.',
    success: 200,
    response: 'ScheduleDTO',
  },
  'GET /api/v1/projects/{projectId}/reports/summary': {
    tag: 'Reports',
    summary: 'Result counts of the runs, filtered and grouped by environment dimensions',
    notes:
      'Scope: `planId` (wins) or `releaseId` or the whole project. `rows` / `cols` pick a dimension (an environment label, or `@topic`, `@release`, `@build`); each `f` is `key=value`, several values of one key mean any of them.',
    success: 200,
    response: 'SummaryDTO',
  },
  'GET /api/v1/projects/{projectId}/reports/views': {
    tag: 'Reports',
    summary: 'Saved summary views: your own and the shared ones',
    success: 200,
    response: 'SavedViewDTO[]',
  },
  'POST /api/v1/projects/{projectId}/reports/views': {
    tag: 'Reports',
    summary: 'Save a summary view (rows, columns, filters), private or shared',
    success: 201,
    response: 'SavedViewDTO',
  },
  'DELETE /api/v1/projects/{projectId}/reports/views/{viewId}': {
    tag: 'Reports',
    summary: 'Delete a saved view (owner or lead)',
    success: 204,
    response: 'void',
  },

  // ---- Device library
  'GET /api/v1/projects/{projectId}/device-library': {
    tag: 'Runs',
    summary: 'Device library: typed items in a tree behind the run environment labels',
    success: 200,
    response: 'DeviceLibraryDTO',
  },
  'PUT /api/v1/projects/{projectId}/device-library': {
    tag: 'Runs',
    summary: 'Replace the device library (types and items)',
    success: 200,
    response: 'DeviceLibraryDTO',
  },
  'GET /api/v1/projects/{projectId}/device-library/unlisted': {
    tag: 'Runs',
    summary: 'Values used in runs that are not in the device library',
    success: 200,
    response: 'UnlistedValuesDTO',
  },
  'POST /api/v1/projects/{projectId}/device-library/map': {
    tag: 'Runs',
    summary: 'Change a value typed in runs into a listed one',
    success: 200,
    response: 'UpdatedRunsDTO',
  },
  'GET /api/v1/projects/{projectId}/device-library/rename-preview': {
    tag: 'Runs',
    summary: 'How many runs a rename of a type or value would change',
    success: 200,
    response: 'RenamePreviewDTO',
  },
  'POST /api/v1/projects/{projectId}/device-library/rename': {
    tag: 'Runs',
    summary: 'Rename a type or a value (library, runs, suite templates, views)',
    success: 200,
    response: 'RenameLibraryResultDTO',
  },
  'POST /api/v1/projects/{projectId}/device-library/normalize-runs': {
    tag: 'Runs',
    summary: 'Respell the environment of every run to the device library',
    success: 200,
    response: 'UpdatedRunsDTO',
  },

  // ---- Report templates
  'GET /api/v1/projects/{projectId}/templates': {
    tag: 'Report templates',
    summary: 'Report templates (first item: built-in default, id 0)',
    success: 200,
    response: 'TemplateDTO[]',
  },
  'POST /api/v1/projects/{projectId}/templates': {
    tag: 'Report templates',
    summary: 'Upload a report template',
    success: 201,
    response: 'TemplateDTO',
  },
  'PATCH /api/v1/projects/{projectId}/templates/{templateId}': {
    tag: 'Report templates',
    summary: 'Update template settings',
    success: 200,
    response: 'TemplateDTO',
  },
  'DELETE /api/v1/projects/{projectId}/templates/{templateId}': {
    tag: 'Report templates',
    summary: 'Delete a template',
    success: 204,
    response: 'void',
  },
  'GET /api/v1/projects/{projectId}/templates/{templateId}/check': {
    tag: 'Report templates',
    summary: 'Placeholders and sheets found in a template',
    success: 200,
    response: 'TemplateCheckDTO',
  },
  'GET /api/v1/projects/{projectId}/templates/{templateId}/download': {
    tag: 'Report templates',
    summary: 'Download a template workbook',
    success: 200,
    response: 'xlsx template',
    produces: 'xlsx',
  },
  'GET /api/v1/projects/{projectId}/templates/placeholders': {
    tag: 'Report templates',
    summary: 'Placeholders available in templates',
    success: 200,
    response: '{ workbook: string[]; runs: string[]; run: string[]; cases: string[] }',
  },

  // ---- Jira
  'GET /api/v1/projects/{projectId}/integrations': {
    tag: 'Jira',
    summary: 'Integration status for members (no auth details)',
    success: 200,
    response: 'IntegrationsStatusDTO',
  },
  'GET /api/v1/projects/{projectId}/integrations/jira': {
    tag: 'Jira',
    summary: 'Jira settings (null when not configured; the secret is never returned)',
    success: 200,
    response: 'JiraConfigDTO | null',
  },
  'PUT /api/v1/projects/{projectId}/integrations/jira': {
    tag: 'Jira',
    summary: 'Save Jira settings (secret omitted or empty = keep the stored one)',
    notes: 'The stored secret is only reused for the same Jira server (scheme, host and port).',
    success: 200,
    response: 'JiraConfigDTO',
  },
  'DELETE /api/v1/projects/{projectId}/integrations/jira': {
    tag: 'Jira',
    summary: 'Remove the Jira settings',
    success: 204,
    response: 'void',
  },
  'POST /api/v1/projects/{projectId}/integrations/jira/test': {
    tag: 'Jira',
    summary: 'Test Jira settings (unsaved settings, or `{}` for the stored ones)',
    notes: 'Always 200: `ok: false` with a message when Jira cannot be used.',
    success: 200,
    response: 'JiraTestResultDTO',
  },
  'POST /api/v1/projects/{projectId}/defects/{defectId}/jira': {
    tag: 'Jira',
    summary: 'Create a Jira issue from the defect and link it',
    success: 200,
    response: 'DefectDTO',
  },
  'POST /api/v1/projects/{projectId}/defects/{defectId}/jira/link': {
    tag: 'Jira',
    summary: 'Link the defect to an existing Jira issue (verified in Jira)',
    success: 200,
    response: 'DefectDTO',
  },
  'POST /api/v1/projects/{projectId}/defects/{defectId}/jira/sync': {
    tag: 'Jira',
    summary: 'Refresh the Jira status of the linked issue',
    success: 200,
    response: 'DefectDTO',
  },
  'DELETE /api/v1/projects/{projectId}/defects/{defectId}/jira': {
    tag: 'Jira',
    summary: 'Unlink the Jira issue (the issue itself is kept)',
    success: 200,
    response: 'DefectDTO',
  },
  'GET /api/v1/notifications': {
    tag: 'Notifications',
    summary: 'My lab-wide notifications (test stand requests), newest first',
    success: 200,
    response: 'NotificationListDTO',
  },
  'POST /api/v1/notifications/read-all': {
    tag: 'Notifications',
    summary: 'Mark all my lab-wide notifications as read',
    success: 204,
    response: 'void',
  },
  'POST /api/v1/notifications/{notificationId}/read': {
    tag: 'Notifications',
    summary: 'Mark one lab-wide notification as read',
    success: 204,
    response: 'void',
  },
  'GET /api/v1/stands': {
    tag: 'Test stands',
    summary: "All zones and stands: model installed, today's and the next booking, open requests",
    notes: '`model` keeps only stands whose code, installed model or a coming booking matches.',
    success: 200,
    response: 'StandBoardDTO',
  },
  'GET /api/v1/stands/events': {
    tag: 'Test stands',
    summary:
      'History of the units on the stands: installs, uninstalls, replacements (newest first)',
    notes:
      'Written when a request is done, a stand model is changed by hand, or the stand sheet is imported. `q` matches model, stand or project.',
    success: 200,
    response: 'StandEventDTO[]',
  },
  'GET /api/v1/stands/work': {
    tag: 'Test stands',
    summary: "A technician's work in a year: requests done or rejected, changes by hand, per month",
    success: 200,
    response: 'TechnicianWorkDTO',
  },
  'GET /api/v1/stands/technicians': {
    tag: 'Test stands',
    summary: 'Active technicians (for requests)',
    success: 200,
    response: 'UserRef[]',
  },
  'GET /api/v1/stands/issues': {
    tag: 'Test stands',
    summary: 'Problems reported on the stands (open ones by default)',
    success: 200,
    response: 'StandIssueDTO[]',
  },
  'POST /api/v1/stands/issues/{issueId}/resolve': {
    tag: 'Test stands',
    summary: 'Mark a reported problem as resolved (technicians and admins)',
    success: 200,
    response: 'StandIssueDTO',
  },
  'GET /api/v1/stands/code/{code}': {
    tag: 'Test stands',
    summary: 'The stand behind a QR sticker, found by its code',
    success: 200,
    response: 'StandDTO',
  },
  'POST /api/v1/stands/{standId}/issues': {
    tag: 'Test stands',
    summary: 'Report a problem on a stand (anyone signed in; technicians are notified)',
    success: 201,
    response: 'StandIssueDTO',
  },
  'POST /api/v1/stands/zones': {
    tag: 'Test stands',
    summary: 'Add a zone (technicians and admins)',
    success: 201,
    response: 'StandZoneDTO',
  },
  'PATCH /api/v1/stands/zones/{zoneId}': {
    tag: 'Test stands',
    summary: 'Rename or reorder a zone',
    success: 200,
    response: 'StandZoneDTO',
  },
  'DELETE /api/v1/stands/zones/{zoneId}': {
    tag: 'Test stands',
    summary: 'Delete an empty zone',
    success: 204,
    response: 'void',
  },
  'GET /api/v1/stands/bookings': {
    tag: 'Test stands',
    summary: 'Bookings overlapping a date range (default: the next 8 weeks)',
    success: 200,
    response: 'StandBookingDTO[]',
  },
  'POST /api/v1/stands/bookings': {
    tag: 'Test stands',
    summary:
      "Book a stand for a project's testing, whole days or hours (tester or lead of the project)",
    notes:
      'Overlapping days on the same stand are refused with 409 STAND_BOOKED and the booking in the way.',
    success: 201,
    response: 'StandBookingDTO',
  },
  'PATCH /api/v1/stands/bookings/{bookingId}': {
    tag: 'Test stands',
    summary: 'Change a booking (who booked, a project lead or an admin)',
    success: 200,
    response: 'StandBookingDTO',
  },
  'DELETE /api/v1/stands/bookings/{bookingId}': {
    tag: 'Test stands',
    summary: 'Cancel a booking',
    success: 204,
    response: 'void',
  },
  'GET /api/v1/stands/requests': {
    tag: 'Test stands',
    summary: 'Install / uninstall requests (`scope=mine`: sent to me or by me)',
    success: 200,
    response: 'StandRequestDTO[]',
  },
  'POST /api/v1/stands/requests': {
    tag: 'Test stands',
    summary: 'Ask a technician to install, uninstall or replace a unit on a day',
    notes: 'The technician gets a notification.',
    success: 201,
    response: 'StandRequestDTO',
  },
  'GET /api/v1/stands/requests/{requestId}': {
    tag: 'Test stands',
    summary: 'One request',
    success: 200,
    response: 'StandRequestDTO',
  },
  'POST /api/v1/stands/requests/{requestId}/accept': {
    tag: 'Test stands',
    summary: 'Technician accepts (optionally on another day)',
    notes: 'The requester gets a notification.',
    success: 200,
    response: 'StandRequestDTO',
  },
  'POST /api/v1/stands/requests/{requestId}/reject': {
    tag: 'Test stands',
    summary: 'Technician rejects with a reason',
    success: 200,
    response: 'StandRequestDTO',
  },
  'POST /api/v1/stands/requests/{requestId}/done': {
    tag: 'Test stands',
    summary: 'Technician marks the work done; the stand shows the new model',
    notes:
      "Install / replace set the stand's model to the requested one; uninstall leaves it empty.",
    success: 200,
    response: 'StandRequestDTO',
  },
  'POST /api/v1/stands/requests/{requestId}/cancel': {
    tag: 'Test stands',
    summary: 'Requester cancels an open request',
    success: 200,
    response: 'StandRequestDTO',
  },
  'POST /api/v1/stands/import': {
    tag: 'Test stands',
    summary: "Read the lab's stand sheet (.xlsx): preview, or apply with dryRun=false",
    notes:
      'Blocks with Stand No. / Model Name / In charge under a Zone heading. Request, Replace and Target go to the note.',
    success: 200,
    response: 'StandImportResultDTO',
  },
  'POST /api/v1/stands': {
    tag: 'Test stands',
    summary: 'Add a stand (technicians and admins)',
    success: 201,
    response: 'StandDTO',
  },
  'GET /api/v1/stands/{standId}': {
    tag: 'Test stands',
    summary: 'One stand',
    success: 200,
    response: 'StandDTO',
  },
  'PATCH /api/v1/stands/{standId}': {
    tag: 'Test stands',
    summary: 'Update a stand: model installed, in charge, note, zone (technicians and admins)',
    success: 200,
    response: 'StandDTO',
  },
  'DELETE /api/v1/stands/{standId}': {
    tag: 'Test stands',
    summary: 'Delete a stand with its bookings and requests',
    success: 204,
    response: 'void',
  },

  // ---- Product catalog
  'GET /api/v1/catalog/models': {
    tag: 'Product catalog',
    summary: 'Every AC model with its classes, retired ones included',
    notes:
      '`currentSet` of a class: the SW/EEPROM IDs it uses now; null = not recorded. `appSupport` of a model: its place in the app support plan; null = Not set. `waiting`: requests to change its data that wait for a decision; the sum over all models is the number of `GET /catalog/proposals/count`.',
    success: 200,
    response: 'CatalogModelDTO[]',
  },
  'GET /api/v1/catalog/models/{modelId}': {
    tag: 'Product catalog',
    summary: 'One model with its classes',
    notes:
      '`periods` of a class: every set it had, newest first, with the days it was used. The set of a period also says when its change points were reviewed (`finalisedAt`, null = never) and how many there are by decision. `tests` of a period: the runs that tested the class with this set, as in `GET /catalog/compare`. `runCount`: the runs that name a class of the model, whatever the state of their unit; `GET …/runs` lists them.',
    success: 200,
    response: 'CatalogModelDetailDTO',
  },
  'GET /api/v1/catalog/models/{modelId}/runs': {
    tag: 'Product catalog',
    summary: 'The runs that name a class of the model, newest first',
    notes:
      'With the class and the state of the unit, never the results of the cases. `q`: part of a run or class code, an evidence number (`E-12`), or part of the doc no. of a plan you may see. `classId` and `configurationId` (runs linked to that set) also work alone. `place` is null when the run is of a project you are not in: then you see its code, evidence number and test date only.',
    success: 200,
    response: 'Paged<CatalogModelRunDTO>',
  },
  'GET /api/v1/catalog/compare': {
    tag: 'Product catalog',
    summary: 'What was already tested on every class in use, and which IDs wait for approval',
    notes:
      'A run is an earlier test when its unit is linked to a set and at least one case is OK, OK with condition or NG. `tests`: those with the current set of the class (`setId`), newest first; without any, `previous` is the newest one with another set. `state` speaks of test cases only. `waiting`: requests for the class, without sender or note. `place` is null when the run is of a project you are not in.',
    success: 200,
    response: 'CatalogCompareDTO',
  },
  'POST /api/v1/catalog/models': {
    tag: 'Product catalog',
    summary: 'Add a model, with a class for each size in `sizeIds`',
    notes:
      'The code holds `**` once in the place of the size. Codes are compared in upper case without spaces, `-` and `/`.',
    success: 201,
    response: 'CatalogModelDetailDTO',
  },
  'PATCH /api/v1/catalog/models/{modelId}': {
    tag: 'Product catalog',
    summary: 'Change a model',
    notes:
      'Send the `updatedAt` you read: 409 `CATALOG_CHANGED` tells who saved first. A new code renames every class of the model, retired ones included.',
    success: 200,
    response: 'CatalogModelDetailDTO',
  },
  'DELETE /api/v1/catalog/models/{modelId}': {
    tag: 'Product catalog',
    summary: 'Delete a model with its classes',
    notes:
      '409 `CATALOG_IN_USE` when a class ever had SW/EEPROM IDs, a request or a run: retire the model instead. `details.runs` is the number of runs, when there are any. The history stays.',
    success: 204,
    response: 'void',
  },
  'POST /api/v1/catalog/models/{modelId}/retire': {
    tag: 'Product catalog',
    summary: 'Take a model out of the pick lists',
    success: 200,
    response: 'CatalogModelDetailDTO',
  },
  'POST /api/v1/catalog/models/{modelId}/restore': {
    tag: 'Product catalog',
    summary: 'Bring a retired model back',
    success: 200,
    response: 'CatalogModelDetailDTO',
  },
  'POST /api/v1/catalog/models/{modelId}/classes': {
    tag: 'Product catalog',
    summary: 'Add a class to a model',
    notes: '`marketStatus` null = as the model.',
    success: 201,
    response: 'CatalogClassDTO',
  },
  'PATCH /api/v1/catalog/classes/{classId}': {
    tag: 'Product catalog',
    summary: 'Change the market status of a class',
    notes:
      '`marketStatus` null = as the model. `isReference` true makes it the reference class instead of the one there is, false takes it away; both forget the workbook IDs of the model. Send the `updatedAt` you read: 409 `CATALOG_CHANGED` tells who saved first.',
    success: 200,
    response: 'CatalogClassDTO',
  },
  'DELETE /api/v1/catalog/classes/{classId}': {
    tag: 'Product catalog',
    summary: 'Delete a class',
    notes:
      '409 `CATALOG_IN_USE` when it ever had SW/EEPROM IDs: retire it instead. The history stays.',
    success: 204,
    response: 'void',
  },
  'POST /api/v1/catalog/classes/{classId}/retire': {
    tag: 'Product catalog',
    summary: 'Take a class out of the pick lists',
    success: 200,
    response: 'CatalogClassDTO',
  },
  'POST /api/v1/catalog/classes/{classId}/restore': {
    tag: 'Product catalog',
    summary: 'Bring a retired class back',
    success: 200,
    response: 'CatalogClassDTO',
  },
  'POST /api/v1/catalog/classes/{classId}/configurations': {
    tag: 'Product catalog',
    summary: 'Record the SW/EEPROM IDs of a class, the first ones or new ones',
    notes:
      'An empty ID is not recorded. The current set ends on `validFrom`; the same day replaces it. Send the id of the current period you read (null = none) as `currentPeriodId`: 409 `CATALOG_CHANGED` tells who saved first. IDs that exist keep their label: 409 `CATALOG_SET_LABEL` names it, send that one to accept it. A set that was corrected away counts as new: it takes the label sent, without the old review or change points, and the history says what was dropped.',
    success: 201,
    response: 'CatalogClassDTO',
  },
  'GET /api/v1/catalog/configurations/{configurationId}': {
    tag: 'Product catalog',
    summary: 'One set of SW/EEPROM IDs with the classes that use it now and those that used it',
    notes:
      'With its change points. `finalisedAt` and no change point: nothing changed in the unit. No `finalisedAt`: nobody reviewed what changed. `runs`: the test runs linked to it, which a correction of their class moves; `place` is null when you may not see where a run is.',
    success: 200,
    response: 'CatalogSetDetailDTO',
  },
  'POST /api/v1/catalog/configurations/{configurationId}/correct': {
    tag: 'Product catalog',
    summary: 'Put a wrong SW/EEPROM ID or start date right',
    notes:
      'Changes every period of the classes in `classIds` that has this set; other classes keep it. `period` gives one of these periods another start and moves the end of the one before it. Answers with the right set. 409 `CATALOG_SET_LABEL` names the label the right set has: send it as `label` to accept it. A right set that is new, or that was itself corrected away, takes the label, the review and copies of the change points of the wrong one; a set that is in use keeps its own. The runs of the chosen classes that are linked to the wrong set move to the right one, in every project and also in completed plans; the IDs read in them stay. A class of which only runs have the wrong set can be corrected too.',
    success: 200,
    response: 'CatalogSetDetailDTO',
  },
  'POST /api/v1/catalog/configurations/{configurationId}/finalise': {
    tag: 'Product catalog',
    summary: 'Change a set of SW/EEPROM IDs from Develop to Final',
    notes:
      'For every class that uses the set. Send what changed in the unit as `points`, each tested again (with at least one function) or not, or `nothingChanged`. IDs, periods and spec stay. 409 `CATALOG_CHANGED` with who and when: `updatedAt` is not the one you read, a class that is not in `classIds` uses the set now, the set was corrected away, or a function was deleted or merged.',
    success: 200,
    response: 'CatalogSetDetailDTO',
  },
  'PUT /api/v1/catalog/configurations/{configurationId}/change-points': {
    tag: 'Product catalog',
    summary: 'Edit the change points of a set that was changed to Final',
    notes:
      'The whole list in its order: a point with an `id` is changed, one without is new, and one that is not sent is withdrawn. A list that is the same changes nothing. 422 `CATALOG_FUNCTION_RETIRED` only for a function or control path that a point did not have.',
    success: 200,
    response: 'CatalogSetDetailDTO',
  },
  'POST /api/v1/catalog/configurations/{configurationId}/back-to-develop': {
    tag: 'Product catalog',
    summary: 'Change a set of SW/EEPROM IDs from Final back to Develop',
    notes:
      'Its change points are withdrawn: the next change to Final starts with an empty list. Also for a set that was recorded as Final.',
    success: 200,
    response: 'CatalogSetDetailDTO',
  },
  'GET /api/v1/catalog/sizes': {
    tag: 'Product catalog',
    summary: 'Sizes that classes are made of, with the number of models using each',
    success: 200,
    response: 'CatalogSizeDTO[]',
  },
  'POST /api/v1/catalog/sizes': {
    tag: 'Product catalog',
    summary: 'Add a size',
    success: 201,
    response: 'CatalogSizeDTO',
  },
  'DELETE /api/v1/catalog/sizes/{sizeId}': {
    tag: 'Product catalog',
    summary: 'Delete a size that no class uses',
    notes:
      'Retired classes count too: 409 `CATALOG_IN_USE` with the number of models. Retire the size instead.',
    success: 204,
    response: 'void',
  },
  'POST /api/v1/catalog/sizes/{sizeId}/retire': {
    tag: 'Product catalog',
    summary: 'Take a size out of the pick lists',
    notes: 'Classes that have the size keep it.',
    success: 200,
    response: 'CatalogSizeDTO',
  },
  'POST /api/v1/catalog/sizes/{sizeId}/restore': {
    tag: 'Product catalog',
    summary: 'Bring a retired size back',
    success: 200,
    response: 'CatalogSizeDTO',
  },
  'GET /api/v1/catalog/functions': {
    tag: 'Product catalog',
    summary: 'Unit functions, retired ones included',
    notes:
      'Each with the number of models that have a known spec value (`modelCount`) and whether it can be deleted.',
    success: 200,
    response: 'CatalogFunctionDTO[]',
  },
  'POST /api/v1/catalog/functions': {
    tag: 'Product catalog',
    summary: 'Add a function',
    notes:
      'At the end of its group; a group that is not there yet is made and goes to the end. 409 `CATALOG_FUNCTION_NAME_TAKEN`: the group has the name already, compared without case.',
    success: 201,
    response: 'CatalogFunctionDTO',
  },
  'PATCH /api/v1/catalog/functions/{functionId}': {
    tag: 'Product catalog',
    summary: 'Rename a function or move it up or down',
    notes:
      '`move` steps over retired functions and does nothing at the end of the group. 409 `CATALOG_CHANGED` when `updatedAt` is old.',
    success: 200,
    response: 'CatalogFunctionDTO',
  },
  'DELETE /api/v1/catalog/functions/{functionId}': {
    tag: 'Product catalog',
    summary: 'Delete a function that nothing uses',
    notes:
      '409 `CATALOG_IN_USE` with a known spec value or a workbook header, or when a change point names it, also a withdrawn one. Retire it instead.',
    success: 204,
    response: 'void',
  },
  'POST /api/v1/catalog/functions/{functionId}/retire': {
    tag: 'Product catalog',
    summary: 'Take a function off the spec pages',
    notes: 'Its values and history stay.',
    success: 200,
    response: 'CatalogFunctionDTO',
  },
  'POST /api/v1/catalog/functions/{functionId}/restore': {
    tag: 'Product catalog',
    summary: 'Bring a retired function back with its values',
    success: 200,
    response: 'CatalogFunctionDTO',
  },
  'GET /api/v1/catalog/functions/{functionId}/merge-preview': {
    tag: 'Product catalog',
    summary: 'What merging the duplicate `from` into this function would do',
    notes:
      'Writes nothing. Lists the models and control paths where both have a known value and they differ.',
    success: 200,
    response: 'CatalogMergePreviewDTO',
  },
  'POST /api/v1/catalog/functions/{functionId}/merge': {
    tag: 'Product catalog',
    summary: 'Merge a duplicate (`fromId`) into this function',
    notes:
      'Spec values, change points, workbook headers and the name of the duplicate go to this function; the duplicate is removed. A known value beats unknown; 422 `CATALOG_MERGE_CHOICES` with the list until `choices` names the value to keep where two known values differ.',
    success: 200,
    response: 'CatalogFunctionDTO',
  },
  'GET /api/v1/catalog/models/{modelId}/specs': {
    tag: 'Product catalog',
    summary: 'Declared spec of a model',
    notes:
      'A function and control path without a value is not known. Retired functions are left out.',
    success: 200,
    response: 'CatalogModelSpecsDTO',
  },
  'PUT /api/v1/catalog/models/{modelId}/specs': {
    tag: 'Product catalog',
    summary: 'Save changes of the declared spec',
    notes:
      'Each change has the value the person saw (`seen`); if one differs from the stored value, 409 `CATALOG_CHANGED` with those cells and nothing is saved.',
    success: 200,
    response: 'CatalogModelSpecsDTO',
  },
  'PUT /api/v1/catalog/specs': {
    tag: 'Product catalog',
    summary: 'Save changes of the declared spec of several models',
    notes:
      'All cells or none. Each change has the value the person saw (`seen`); where cells differ, 409 `CATALOG_CHANGED` with `modelCells` (model, stored value, who and when). 404 for a model that is not there, 422 for a retired model or function. `reason` (may be empty) goes into the history of every changed model. At most `limits.catalog.maxBulkSpecChanges` cells (`GET /api/v1/options`).',
    success: 200,
    response: 'CatalogBulkSpecResultDTO',
  },
  'GET /api/v1/catalog/function-matrix': {
    tag: 'Product catalog',
    summary: 'Declared spec of every model in use',
    notes: 'With the functions in use, and the classes of each model with their current set.',
    success: 200,
    response: 'CatalogFunctionMatrixDTO',
  },
  'GET /api/v1/catalog/function-matrix/export.xlsx': {
    tag: 'Product catalog',
    summary: 'Function support as an Excel workbook',
    notes:
      'One sheet per control path and one with the filters. The rows and their order are those of the screen with the same filters. `values` = `functionId.path.value[.value]`, comma-separated; `sort` = `functionId.path.asc|desc` (`asc` = Read/Write first); both may look at either path, whatever the sheet. `path` only chooses the sheet that opens first. A `group` that does not exist means every group; a filter or order of a function that does not exist is ignored.',
    success: 200,
    response: 'xlsx workbook',
    produces: 'xlsx',
  },
  'POST /api/v1/catalog/imports/preview': {
    tag: 'Product catalog',
    summary: 'Compare a model workbook with the catalog',
    notes:
      'Writes nothing. Send the answers so far as `decisions` to see their effect; `problems` lists what is still open or does not fit. Send `fingerprint` back to confirm. 422 `CATALOG_IMPORT_NO_MODELS` names the headers found when there is no column for the model code.',
    success: 200,
    response: 'CatalogImportPreviewDTO',
  },
  'POST /api/v1/catalog/imports': {
    tag: 'Product catalog',
    summary: 'Import the workbook of a preview',
    notes:
      'Send the same file again with every answer. All or nothing: 409 `CATALOG_IMPORT_CHANGED` when the file or the catalog is not the one of the preview, 422 `CATALOG_IMPORT_DECISIONS` with `problems` when an answer is missing or does not fit. The file is not kept.',
    success: 201,
    response: 'CatalogImportDetailDTO',
  },
  'GET /api/v1/catalog/imports': {
    tag: 'Product catalog',
    summary: 'Confirmed imports, newest first',
    success: 200,
    response: 'CatalogImportDTO[]',
  },
  'GET /api/v1/catalog/imports/{importId}': {
    tag: 'Product catalog',
    summary: 'One import with its changes and warnings',
    success: 200,
    response: 'CatalogImportDetailDTO',
  },
  'PUT /api/v1/catalog/app-support': {
    tag: 'Product catalog',
    summary: 'Set the app support of one model or many',
    notes:
      'One target for all models named, all or nothing; answers with those models. `updatedAt` of a model is that of the app support the person saw, null when it was Not set: 409 `CATALOG_CHANGED` with `details.appSupports` when one changed meanwhile. `versionId` goes with `supported` (a released version) and `planned` (one that is not). Every change but the first one and confirming a plan needs a `reason` (422 `CATALOG_REASON_REQUIRED`). A model at the target already is left alone. No other model is changed: to confirm a released version, send the models planned for it that the person saw. At most `limits.catalog.maxAppSupportModels` models.',
    success: 200,
    response: 'CatalogModelDTO[]',
  },
  'GET /api/v1/catalog/server-features': {
    tag: 'Product catalog',
    summary: 'Features that the server switches on, in order, retired ones included',
    notes:
      '`modelCount` counts the models in use with any value of the feature. `deletable` is false while any value names it, also one of a retired model or class.',
    success: 200,
    response: 'CatalogServerFeatureDTO[]',
  },
  'POST /api/v1/catalog/server-features': {
    tag: 'Product catalog',
    summary: 'Add a server feature',
    notes:
      'It goes to the end. 409 `CATALOG_SERVER_FEATURE_TAKEN` names the feature that has the name in any letter case, retired ones included.',
    success: 201,
    response: 'CatalogServerFeatureDTO',
  },
  'PATCH /api/v1/catalog/server-features/{featureId}': {
    tag: 'Product catalog',
    summary: 'Change the names of a server feature',
    notes:
      'Send the `updatedAt` you read: 409 `CATALOG_CHANGED` tells who saved first. A retired feature is restored before it is renamed.',
    success: 200,
    response: 'CatalogServerFeatureDTO',
  },
  'DELETE /api/v1/catalog/server-features/{featureId}': {
    tag: 'Product catalog',
    summary: 'Delete an unused server feature',
    notes:
      '409 `CATALOG_IN_USE` with the number of models while any value names it, also one of a retired model or class. The history stays.',
    success: 204,
    response: 'void',
  },
  'POST /api/v1/catalog/server-features/{featureId}/retire': {
    tag: 'Product catalog',
    summary: 'Retire a server feature',
    notes: 'It leaves the pages and pick lists; its values stay and come back with Restore.',
    success: 200,
    response: 'CatalogServerFeatureDTO',
  },
  'POST /api/v1/catalog/server-features/{featureId}/restore': {
    tag: 'Product catalog',
    summary: 'Restore a retired server feature',
    success: 200,
    response: 'CatalogServerFeatureDTO',
  },
  'GET /api/v1/catalog/server-support': {
    tag: 'Product catalog',
    summary: 'For which classes and markets each server feature is on',
    notes:
      'The features in use, and for every model its stored values. No value = Not recorded, which is not Off. `market` empty = all markets; a value of one market wins over it. `version` null of a value that is on = in every version.',
    success: 200,
    response: 'CatalogServerSupportDTO',
  },
  'PUT /api/v1/catalog/server-enablements': {
    tag: 'Product catalog',
    summary: 'Set or clear values of server features',
    notes:
      'All or nothing; answers with the values of the classes named, of all features in use. `value` is `on` with `fromVersionId` (null = every version), `off` or `clear` (Not recorded; for one market: it follows the value for all markets). `updatedAt` is that of the value the person saw, null when it was Not recorded: 409 `CATALOG_CHANGED` with `details.serverValues` when one is another now. The 404 and 422 answers name all classes, features, versions or markets they refuse. A value that is the wanted one is left alone. At most `limits.catalog.maxServerChanges` changes.',
    success: 200,
    response: 'CatalogServerValueDTO[]',
  },
  'GET /api/v1/app-versions': {
    tag: 'Product catalog',
    summary: 'Versions of the app, the oldest first, retired ones included',
    notes:
      '`supportedModels`, `plannedModels` and `serverModels` (a server value starts in it) count models in use; `used` also counts retired models and releases.',
    success: 200,
    response: 'AppVersionDTO[]',
  },
  'POST /api/v1/app-versions': {
    tag: 'Product catalog',
    summary: 'Add an app version',
    notes:
      'A name is one to four numbers with dots; a leading `v` is dropped. `1.1` and `1.1.0` are one version: 409 `CATALOG_VERSION_TAKEN` names the one there is. `targetOn` is the planned release; `releasedOn` (not in the future) marks it as released.',
    success: 201,
    response: 'AppVersionDTO',
  },
  'PATCH /api/v1/app-versions/{versionId}': {
    tag: 'Product catalog',
    summary: 'Change an app version',
    notes:
      'Send the `updatedAt` you read: 409 `CATALOG_CHANGED` tells who saved first. Releasing a version changes no model. The release date cannot be cleared while models are supported since it (409 `CATALOG_VERSION_SUPPORTED`). A retired version is restored before it is edited. A changed `targetOn` needs a `reason`, also when the version is released (422 `CATALOG_REASON_REQUIRED`).',
    success: 200,
    response: 'AppVersionDTO',
  },
  'DELETE /api/v1/app-versions/{versionId}': {
    tag: 'Product catalog',
    summary: 'Delete an unused app version',
    notes:
      '409 `CATALOG_IN_USE` while a model is supported since it or planned for it, a server value starts in it, or a release tests it; `details` names the models (`models`, `serverModels`) and counts the releases. The history stays.',
    success: 204,
    response: 'void',
  },
  'POST /api/v1/app-versions/{versionId}/retire': {
    tag: 'Product catalog',
    summary: 'Retire an app version',
    notes: 'It is offered for no new plan and no release; what names it already keeps it.',
    success: 200,
    response: 'AppVersionDTO',
  },
  'POST /api/v1/app-versions/{versionId}/restore': {
    tag: 'Product catalog',
    summary: 'Restore a retired app version',
    success: 200,
    response: 'AppVersionDTO',
  },
  'GET /api/v1/catalog/proposals': {
    tag: 'Product catalog',
    summary: 'Requests to change the SW/EEPROM IDs of a class',
    notes:
      '`status=waiting` is oldest first, `status=decided` (approved, rejected and withdrawn) newest decision first, and without it all are newest first. `mine` leaves only those you sent, `q` is a part of a model or class code. `counts` follow `q` and `kind`. Who sent a request, its note and its reason are left out (`senderHidden`) unless you sent it, can decide it, or are a member of the project of its run; the project, plan, environment and link (`evidence.place`) are only for members of that project and administrators.',
    success: 200,
    response: 'CatalogProposalListDTO',
  },
  'GET /api/v1/catalog/proposals/count': {
    tag: 'Product catalog',
    summary: 'How many requests wait for a decision',
    success: 200,
    response: 'CatalogProposalCountDTO',
  },
  'GET /api/v1/catalog/proposals/{proposalId}': {
    tag: 'Product catalog',
    summary: 'One request with what is recorded for the class now',
    notes:
      'Everything that says what an approval does: the periods of the class, the set that a correction would put right, the other classes that have it, and `existingSet`, the set that has the proposed IDs already. Send all four IDs in the query to look up `existingSet` for others. The same values are left out as in the list. `runs`: the runs that an approval links; `wrongSetRuns`: those that a correction moves; `linkedSets`: sets that only runs of the class still have, which count as used.',
    success: 200,
    response: 'CatalogProposalDetailDTO',
  },
  'POST /api/v1/catalog/proposals': {
    tag: 'Product catalog',
    summary: 'Ask for a new SW/EEPROM set of a class or for the correction of a wrong ID',
    notes:
      'Nothing changes until a lead or manager approves it. `runId` is the run the IDs were read in: 404 unless you record results in its project; the run itself does not change. An empty ID was not read; a correction keeps the recorded one there. 409 `CATALOG_PROPOSAL_WAITING` with `proposalId`: a request for this class and these IDs waits already. 409 `CATALOG_CHANGED`: `currentPeriodId` is not the one you read, or the class does not use the wrong set. A retired class takes only a correction.',
    success: 201,
    response: 'CatalogProposalDTO',
  },
  'POST /api/v1/catalog/proposals/{proposalId}/withdraw': {
    tag: 'Product catalog',
    summary: 'Withdraw a request you sent, while it waits',
    notes: '409 `CATALOG_PROPOSAL_SHARED`: somebody else read a unit with these IDs too.',
    success: 200,
    response: 'CatalogProposalDTO',
  },
  'POST /api/v1/catalog/proposals/{proposalId}/approve': {
    tag: 'Product catalog',
    summary: 'Approve a request, with changes if needed',
    notes:
      'Saves the kind, IDs, label, start and classes that you send; the request keeps what was asked for. A new set needs `validFrom`, a correction `wrongConfigurationId`, and a `note` when the request has none. When the class has the set already, nothing in the catalog changes. The label is used only for IDs that no set has yet; it never refuses an approval. 409 `CATALOG_CHANGED` with who and when: the request was decided, or the class has another set now. A start before that of the current set saves the set as an earlier one that ends where the next period starts, when the unit was read in that time; the current set stays. 409 `CATALOG_PERIOD_OVERLAP`: otherwise, or another set starts on that day. Every run whose reading belongs to the request is linked to the set, also in a completed plan; nothing else of the run changes.',
    success: 200,
    response: 'CatalogProposalDTO',
  },
  'POST /api/v1/catalog/proposals/{proposalId}/reject': {
    tag: 'Product catalog',
    summary: 'Reject a request with a reason; the catalog does not change',
    success: 200,
    response: 'CatalogProposalDTO',
  },
  'GET /api/v1/catalog/history': {
    tag: 'Product catalog',
    summary: 'History of the catalog, newest first',
    notes:
      'One row per changed value; a recorded or corrected set has one row per class with the four IDs, the label and the start, and a correction also a `reason`. Change to Final, edited change points and Back to Develop (`entityType` `configuration`) have one row per class that uses or used the set, with its change points before and after. The rows saved together share an `operationId`. An app support (`entityType` `app_support`, `entityId` = the model id) has one row per changed model, with the status and a copy of the version before and after (null = Not set). An app version (`app_version`, no model) has one row per changed value, each with `versionName`. A server value (`server_value`, `entityId` = the feature) has one row per class and market, with copies of the feature name, size, market, value and version; null before or after = Not recorded. A server feature (`server_feature`, no model) has one row per changed name, each with `featureName`. A request to change model data (`proposal`) has rows for `proposed`, `rejected` and `withdrawn`; an approval writes the rows of the change it made, or one `approved` row when nothing changed. `proposal` names the request, with only what you may see of it. Each filter also works alone. After a delete, look up `entityType` with `entityId`.',
    success: 200,
    response: 'CatalogHistoryEntryDTO[]',
  },
};
