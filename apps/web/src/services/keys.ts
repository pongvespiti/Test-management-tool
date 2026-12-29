/**
 * React Query keys. Every key starts with the resource name and the project id so that
 * `invalidateQueries({ queryKey: [resource, projectId] })` refreshes all variants.
 */
export const qk = {
  me: ['me'] as const,
  health: ['health'] as const,
  options: ['options'] as const,
  users: ['users'] as const,
  userLookup: (q: string) => ['users', 'lookup', q] as const,

  deviceLibrary: (projectId: number) => ['device-library', projectId] as const,
  renamePreview: (projectId: number, target: unknown) =>
    ['device-library-rename-preview', projectId, target] as const,
  unlistedValues: (projectId: number) => ['device-library-unlisted', projectId] as const,

  catalog: ['catalog'] as const,
  catalogModels: ['catalog', 'models'] as const,
  catalogModel: (modelId: number) => ['catalog', 'model', modelId] as const,
  catalogSet: (setId: number) => ['catalog', 'set', setId] as const,
  catalogSizes: ['catalog', 'sizes'] as const,
  /** Under the catalog: a version is part of what a model shows. */
  appVersions: ['catalog', 'app-versions'] as const,
  /** Under its model, so that deleting the model leaves it alone too. */
  catalogModelRuns: (modelId: number, params: object) =>
    ['catalog', 'model', modelId, 'runs', params] as const,
  catalogCompare: ['catalog', 'compare'] as const,
  catalogSpecs: (modelId: number) => ['catalog', 'model', modelId, 'specs'] as const,
  catalogFunctions: ['catalog', 'functions'] as const,
  catalogFunctionMatrix: ['catalog', 'function-matrix'] as const,
  catalogServerFeatures: ['catalog', 'server-features'] as const,
  catalogServerSupport: ['catalog', 'server-support'] as const,
  catalogMergePreviews: ['catalog', 'merge-preview'] as const,
  catalogMergePreview: (targetId: number, fromId: number) =>
    ['catalog', 'merge-preview', targetId, fromId] as const,
  catalogHistory: (params: object) => ['catalog', 'history', params] as const,
  /** Under the catalog: a decision changes models, sets and history too. */
  catalogProposals: ['catalog', 'proposals'] as const,
  catalogProposalList: (params: object) => ['catalog', 'proposals', 'list', params] as const,
  catalogProposalCount: ['catalog', 'proposals', 'count'] as const,
  catalogProposal: (proposalId: number, ids: object | null) =>
    ['catalog', 'proposals', 'one', proposalId, ids] as const,
  catalogImports: ['catalog', 'imports'] as const,
  catalogImport: (importId: number) => ['catalog', 'imports', importId] as const,

  projects: ['projects'] as const,
  project: (projectId: number) => ['projects', projectId] as const,
  members: (projectId: number) => ['members', projectId] as const,
  releases: (projectId: number) => ['releases', projectId] as const,
  /** The releases of every project. */
  allReleases: ['releases'] as const,
  builds: (projectId: number) => ['builds', projectId] as const,
  buildList: (projectId: number, releaseId: number | null) =>
    ['builds', projectId, 'list', releaseId] as const,

  suites: (projectId: number) => ['suites', projectId] as const,
  suiteList: (projectId: number, includeArchived: boolean) =>
    ['suites', projectId, 'list', includeArchived] as const,
  suite: (projectId: number, suiteId: number) => ['suites', projectId, 'one', suiteId] as const,
  sections: (projectId: number) => ['sections', projectId] as const,
  sectionTree: (projectId: number, suiteId: number) => ['sections', projectId, suiteId] as const,
  cases: (projectId: number) => ['cases', projectId] as const,
  caseList: (projectId: number, suiteId: number, params: object) =>
    ['cases', projectId, 'list', suiteId, params] as const,
  caseFacets: (projectId: number, suiteId: number, params: object) =>
    ['cases', projectId, 'facets', suiteId, params] as const,
  caseSearch: (projectId: number, q: string, limit: number) =>
    ['cases', projectId, 'search', q, limit] as const,
  case: (projectId: number, caseId: number) => ['cases', projectId, 'one', caseId] as const,
  caseVersions: (projectId: number, caseId: number) =>
    ['cases', projectId, 'one', caseId, 'versions'] as const,
  caseRuns: (projectId: number, caseId: number) =>
    ['cases', projectId, 'one', caseId, 'runs'] as const,

  imports: (projectId: number) => ['imports', projectId] as const,

  plans: (projectId: number) => ['plans', projectId] as const,
  planList: (projectId: number, releaseId: number | null) =>
    ['plans', projectId, 'list', releaseId] as const,
  plan: (projectId: number, planId: number) => ['plans', projectId, 'one', planId] as const,
  docNoSuggestion: (projectId: number) => ['plans', projectId, 'doc-no'] as const,
  matrix: (projectId: number, planId: number, groupBy: string) =>
    ['plans', projectId, 'one', planId, 'matrix', groupBy] as const,
  topicSummary: (projectId: number, planId: number, params: object) =>
    ['plans', projectId, 'one', planId, 'topic-summary', params] as const,
  testPlan: (projectId: number, planId: number) =>
    ['plans', projectId, 'one', planId, 'test-plan'] as const,
  planReviews: (projectId: number, planId: number) =>
    ['plans', projectId, 'one', planId, 'reviews'] as const,
  planRuns: (projectId: number, planId: number) =>
    ['plans', projectId, 'one', planId, 'runs'] as const,

  runs: (projectId: number) => ['runs', projectId] as const,
  runList: (projectId: number, params: object) => ['runs', projectId, 'list', params] as const,
  runGroups: (projectId: number, params: object) => ['runs', projectId, 'groups', params] as const,
  runFacets: (projectId: number, params: object) => ['runs', projectId, 'facets', params] as const,
  run: (projectId: number, runId: number) => ['runs', projectId, runId] as const,
  /** Not under the runs: a decision in the catalog changes the units of runs in every project. */
  runUnits: ['run-unit'] as const,
  runUnit: (projectId: number, runId: number) => ['run-unit', projectId, runId] as const,
  timeEntries: (projectId: number, runId: number) => ['time-entries', projectId, runId] as const,
  assignees: (projectId: number) => ['assignees', projectId] as const,
  runCases: (projectId: number, runId: number) => ['runs', projectId, runId, 'cases'] as const,
  runCase: (projectId: number, runCaseId: number) => ['run-case', projectId, runCaseId] as const,
  runCasesAll: (projectId: number) => ['run-case', projectId] as const,

  defects: (projectId: number) => ['defects', projectId] as const,
  defectList: (projectId: number, params: object) =>
    ['defects', projectId, 'list', params] as const,
  defectFacets: (projectId: number, params: object) =>
    ['defects', projectId, 'facets', params] as const,
  defect: (projectId: number, defectId: number) => ['defects', projectId, 'one', defectId] as const,

  requirements: (projectId: number) => ['requirements', projectId] as const,
  requirementList: (projectId: number, params: object) =>
    ['requirements', projectId, 'list', params] as const,
  requirement: (projectId: number, requirementId: number) =>
    ['requirements', projectId, 'one', requirementId] as const,

  sessions: (projectId: number) => ['sessions', projectId] as const,
  sessionList: (projectId: number, params: object) =>
    ['sessions', projectId, 'list', params] as const,
  session: (projectId: number, sessionId: number) =>
    ['sessions', projectId, 'one', sessionId] as const,

  devices: (projectId: number) => ['devices', projectId] as const,
  device: (projectId: number, deviceId: number) => ['devices', projectId, 'one', deviceId] as const,
  deviceList: (projectId: number, params: object) =>
    ['devices', projectId, 'list', params] as const,
  /** `null` = lab-wide notifications outside projects. */
  notifications: (projectId: number | null) => ['notifications', projectId ?? 'lab'] as const,
  notificationList: (projectId: number | null, params: object) =>
    ['notifications', projectId ?? 'lab', 'list', params] as const,
  stands: ['stands'] as const,
  standBoard: (params: object) => ['stands', 'board', params] as const,
  stand: (standId: number) => ['stands', 'one', standId] as const,
  standByCode: (code: string) => ['stands', 'code', code] as const,
  standIssues: (params: object) => ['stands', 'issues', params] as const,
  standBookings: (params: object) => ['stands', 'bookings', params] as const,
  standRequests: (params: object) => ['stands', 'requests', params] as const,
  standEvents: (params: object) => ['stands', 'events', params] as const,
  standWork: (technicianId: number, year: number) =>
    ['stands', 'work', technicianId, year] as const,
  standTechnicians: ['stands', 'technicians'] as const,

  comments: (projectId: number, entityType: string, entityId: number) =>
    ['comments', projectId, entityType, entityId] as const,
  attachments: (projectId: number, entityType: string, entityId: number) =>
    ['attachments', projectId, entityType, entityId] as const,
  activity: (projectId: number, params: object) => ['activity', projectId, params] as const,
  dashboard: (projectId: number, releaseId: number | null) =>
    ['dashboard', projectId, releaseId] as const,
  topics: (
    projectId: number,
    releaseId: number | null,
    userId: number | null,
    topic: string | null = null,
    suiteId: number | null = null,
  ) => ['topics', projectId, releaseId, userId, topic, suiteId] as const,
  /** Everything of the Team page, to refresh it after a hand-out. */
  team: (projectId: number) => ['team', projectId] as const,
  teamTopics: (projectId: number, params: object) => ['team', projectId, 'topics', params] as const,
  teamRuns: (projectId: number, params: object) => ['team', projectId, 'runs', params] as const,
  teamSelection: (projectId: number, params: object) =>
    ['team', projectId, 'selection', params] as const,
  teamLoad: (projectId: number, release: string | number | null) =>
    ['team', projectId, 'load', release] as const,
  myWork: (projectId: number, range: string, date: string | null, userId: number | null = null) =>
    ['my-work', projectId, range, date, userId] as const,

  // ---- v1.1 (keys are shared; each API module owns its hooks)
  tags: (projectId: number) => ['tags', projectId] as const,
  sharedSteps: (projectId: number) => ['shared-steps', projectId] as const,
  defectTeams: (projectId: number) => ['defect-teams', projectId] as const,
  caseSets: (projectId: number) => ['case-sets', projectId] as const,
  caseSetList: (projectId: number, suiteId: number | null) =>
    ['case-sets', projectId, 'list', suiteId] as const,
  caseSet: (projectId: number, caseSetId: number) => ['case-sets', projectId, caseSetId] as const,
  sharedStep: (projectId: number, sharedStepId: number) =>
    ['shared-steps', projectId, sharedStepId] as const,
  reviews: (projectId: number, mine: boolean) => ['cases', projectId, 'reviews', mine] as const,
  runReport: (projectId: number, runId: number) => ['runs', projectId, runId, 'report'] as const,
  reports: (projectId: number) => ['reports', projectId] as const,
  report: (projectId: number, kind: string, params: object) =>
    ['reports', projectId, kind, params] as const,
  integrations: (projectId: number) => ['integrations', projectId] as const,
  jiraConfig: (projectId: number) => ['integrations', projectId, 'jira'] as const,
  tokens: ['tokens'] as const,
  openapi: ['openapi'] as const,

  templates: (projectId: number) => ['templates', projectId] as const,
  templateCheck: (projectId: number, templateId: number) =>
    ['templates', projectId, 'check', templateId] as const,
  templatePlaceholders: (projectId: number) => ['templates', projectId, 'placeholders'] as const,
};

type KeyPrefix = readonly unknown[];

/**
 * `predicate` for `invalidateQueries` that leaves the queries under the given key prefixes alone.
 * Used after a delete: the deleted entity must not be refetched (404) while its page is still open.
 */
export function exceptUnder(...prefixes: KeyPrefix[]) {
  return (query: { queryKey: KeyPrefix }): boolean =>
    !prefixes.some((prefix) => prefix.every((part, i) => Object.is(query.queryKey[i], part)));
}
