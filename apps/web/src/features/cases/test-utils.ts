/**
 * Test helpers of the library features (not shipped: only `*.test.tsx` files import this module).
 */
import { jest } from '@jest/globals';
import {
  CASE_PRIORITIES,
  CASE_STATUSES,
  CASE_TEMPLATES,
  CASE_TYPES,
  CATALOG_APP_STATUSES,
  CATALOG_CHANGE_DECISIONS,
  CATALOG_FITMENTS,
  CATALOG_LIMITS,
  MAX_CATALOG_BULK_SPEC_CHANGES,
  MAX_CATALOG_SERVER_CHANGES,
  CATALOG_MARKET_STATUSES,
  CATALOG_PROPOSAL_KINDS,
  CATALOG_PROPOSAL_STATUSES,
  CATALOG_SET_LABEL_VALUES,
  CATALOG_SPEC_VALUES,
  CATALOG_CONTROL_PATHS,
  DEFECT_PRIORITIES,
  CASE_SORTS,
  DEFECT_QUICK_VIEWS,
  DEFECT_SEVERITIES,
  DEFECT_SORTS,
  DEFECT_STATUSES,
  DEVICE_KINDS,
  DEVICE_STATUSES,
  SESSION_STATUSES,
  PLAN_STATUSES,
  RESULT_STATUSES,
  COLOR_PRESETS,
  FIELD_TYPES,
  MAX_DEVICE_TABLE_COLUMNS,
  MAX_DEVICE_TABLE_ROWS,
  MAX_LIBRARY_NOTE,
  MAX_DEFECT_TEAMS,
  MAX_DEFECT_TEAM_MEMBERS,
  MAX_DEFECT_STUCK_DAYS,
  MIN_DEFECT_STUCK_DAYS,
  MAX_MATRIX_BUILDS,
  MAX_TIME_ENTRY_MINUTES,
  MAX_TIME_ENTRY_NOTE,
  TIME_ENTRY_KINDS,
  CASE_LINK_HITS,
  CASE_SEARCH_HITS,
  MAX_ACTIVE_TOKENS,
  MAX_CASE_STEPS,
  MAX_DEFECT_COPY_ATTACHMENTS,
  MAX_ENV_ROWS,
  MAX_SHARED_STEPS,
  NOTIFICATION_PAGE_SIZE,
  NOTIFICATION_PREVIEW_SIZE,
  MAX_ENV_PINS,
  MAX_SUITE_FIELDS,
  MY_WORK_RANGES,
  MIN_CONTRAST,
  RUN_CASE_STATUSES,
  RUN_LIST_PERCENT,
  TEST_PLAN_RESULTS,
  TOPIC_SUMMARY_RESULTS,
  type OptionsDTO,
} from '@tmt/shared';
import type {
  CommentDTO,
  MemberDTO,
  Paged,
  ProjectRole,
  SectionNode,
  SectionTreeDTO,
  SharedStepDetailDTO,
  SuiteDTO,
  TestCaseDTO,
  UserRef,
} from '@tmt/shared';
import { setNavigation } from '@/test/mocks/next-navigation';
import { jsonResponse } from '@/test/render';

export interface ApiCall {
  method: string;
  /** Path after `/api/v1`, without the query string. */
  path: string;
  query: URLSearchParams;
  body: unknown;
  /** The fields of a request that sends a file. */
  form?: FormData;
}

type Handler = unknown;

/** JSON error envelope of the API. */
export const apiError = (status: number, code: string, message = code, details?: unknown) =>
  jsonResponse({ error: { code, message, details } }, status);

/** What GET /options answers in tests (the server defaults). */
export const testOptions = (): OptionsDTO => ({
  testPlanResults: [...TEST_PLAN_RESULTS],
  topicSummaryResults: [...TOPIC_SUMMARY_RESULTS],
  reportPeriods: { days: [7, 14, 30, 90], defaultDays: 30 },
  paging: {
    notificationPageSize: NOTIFICATION_PAGE_SIZE,
    notificationPreviewSize: NOTIFICATION_PREVIEW_SIZE,
    caseSearchHits: CASE_SEARCH_HITS,
    caseLinkHits: CASE_LINK_HITS,
    listPageSizes: [25, 50, 100],
    listDefaultPageSize: 25,
  },
  notificationPollSeconds: 60,
  resultRetrySeconds: 15,
  resultUndoSeconds: 10,
  team: { assignMaxRuns: 200 },
  timer: { idleMinutes: 0, entryKinds: [...TIME_ENTRY_KINDS] },
  publicUrl: null,
  tokenExpiry: { days: [30, 90, 365], defaultDays: 90 },
  myWorkRanges: [...MY_WORK_RANGES],
  runCaseStatuses: [...RUN_CASE_STATUSES],
  fieldTypes: [...FIELD_TYPES],
  caseTemplates: [...CASE_TEMPLATES],
  limits: {
    maxEnvRows: MAX_ENV_ROWS,
    maxSuiteFields: MAX_SUITE_FIELDS,
    maxEnvPins: MAX_ENV_PINS,
    maxCaseSteps: MAX_CASE_STEPS,
    maxDefectCopyAttachments: MAX_DEFECT_COPY_ATTACHMENTS,
    maxSharedSteps: MAX_SHARED_STEPS,
    maxActiveTokens: MAX_ACTIVE_TOKENS,
    maxUploadBytes: 25 * 1024 * 1024,
    maxAttachmentBytes: 500 * 1024 * 1024,
    maxDeviceTableColumns: MAX_DEVICE_TABLE_COLUMNS,
    maxDeviceTableRows: MAX_DEVICE_TABLE_ROWS,
    maxLibraryNote: MAX_LIBRARY_NOTE,
    maxTimeEntryMinutes: MAX_TIME_ENTRY_MINUTES,
    maxTimeEntryNote: MAX_TIME_ENTRY_NOTE,
    maxMatrixBuilds: MAX_MATRIX_BUILDS,
    maxDefectTeams: MAX_DEFECT_TEAMS,
    maxDefectTeamMembers: MAX_DEFECT_TEAM_MEMBERS,
    minDefectStuckDays: MIN_DEFECT_STUCK_DAYS,
    maxDefectStuckDays: MAX_DEFECT_STUCK_DAYS,
    dateYearsAhead: 10,
    runListPercent: { ...RUN_LIST_PERCENT },
    catalog: {
      ...CATALOG_LIMITS,
      maxBulkSpecChanges: MAX_CATALOG_BULK_SPEC_CHANGES,
      maxServerChanges: MAX_CATALOG_SERVER_CHANGES,
    },
  },
  colors: { presets: [...COLOR_PRESETS], minContrast: MIN_CONTRAST },
  values: {
    casePriorities: [...CASE_PRIORITIES],
    caseTypes: [...CASE_TYPES],
    caseStatuses: [...CASE_STATUSES],
    resultStatuses: [...RESULT_STATUSES],
    planStatuses: [...PLAN_STATUSES],
    defectStatuses: [...DEFECT_STATUSES],
    defectSeverities: [...DEFECT_SEVERITIES],
    defectSorts: [...DEFECT_SORTS],
    caseSorts: [...CASE_SORTS],
    deviceKinds: [...DEVICE_KINDS],
    deviceStatuses: [...DEVICE_STATUSES],
    sessionStatuses: [...SESSION_STATUSES],
    catalogMarketStatuses: [...CATALOG_MARKET_STATUSES],
    catalogFitments: [...CATALOG_FITMENTS],
    catalogSetLabels: [...CATALOG_SET_LABEL_VALUES],
    catalogChangeDecisions: [...CATALOG_CHANGE_DECISIONS],
    catalogSpecValues: [...CATALOG_SPEC_VALUES],
    catalogControlPaths: [...CATALOG_CONTROL_PATHS],
    catalogAppStatuses: [...CATALOG_APP_STATUSES],
    catalogProposalKinds: [...CATALOG_PROPOSAL_KINDS],
    catalogProposalStatuses: [...CATALOG_PROPOSAL_STATUSES],
    defectPriorities: [...DEFECT_PRIORITIES],
  },
  defectViews: DEFECT_QUICK_VIEWS.map((v) => ({ id: v.id, statuses: [...v.statuses] })),
});

/**
 * Stubs `fetch` with handlers keyed by `METHOD /path`. A handler is the JSON body to answer, or a
 * function of the call returning a body or a `Response`; `undefined` answers 204. Unknown routes
 * answer 404; GET /options answers `testOptions()` unless stubbed. Every call is recorded (restored after each test by `restoreMocks`).
 */
export function mockApi(stubs: Record<string, Handler>) {
  const handlers: Record<string, Handler> = { 'GET /options': testOptions(), ...stubs };
  const calls: ApiCall[] = [];
  jest.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const url = new URL(String(input), 'http://localhost');
    const call: ApiCall = {
      method: init?.method ?? 'GET',
      path: url.pathname.replace(/^\/api\/v1/, ''),
      query: url.searchParams,
      body: typeof init?.body === 'string' ? JSON.parse(init.body) : undefined,
      ...(init?.body instanceof FormData && { form: init.body }),
    };
    calls.push(call);
    const key = `${call.method} ${call.path}`;
    if (!(key in handlers)) return apiError(404, 'NOT_FOUND', `No stub for ${key}`);
    const handler = handlers[key];
    const result =
      typeof handler === 'function' ? await (handler as (c: ApiCall) => unknown)(call) : handler;
    if (result instanceof Response) return result;
    return result === undefined ? new Response(null, { status: 204 }) : jsonResponse(result);
  });
  return {
    calls,
    /** Recorded calls of `METHOD /path`. */
    find: (method: string, path: string) =>
      calls.filter((c) => c.method === method && c.path === path),
  };
}

/** Current URL for `usePathname`/`useSearchParams` and the address bar. */
export function openUrl(url: string) {
  const u = new URL(url, 'http://localhost');
  setNavigation({ pathname: u.pathname, search: u.search });
  window.history.replaceState(null, '', url);
}

/** Lets the router mock follow the address bar after the page changed it (History API). */
export function followUrl() {
  setNavigation({ pathname: window.location.pathname, search: window.location.search });
}

/** Search params of the address bar. */
export const urlParams = () => Object.fromEntries(new URLSearchParams(window.location.search));

const T0 = '2026-01-01T00:00:00.000Z';

export const userRef = (id: number, displayName: string): UserRef => ({
  id,
  username: displayName.toLowerCase().replace(/\s+/g, '.'),
  displayName,
});

export const member = (id: number, displayName: string, role: ProjectRole): MemberDTO => ({
  user: userRef(id, displayName),
  role,
});

export function makeSuite(overrides: Partial<SuiteDTO> = {}): SuiteDTO {
  return {
    id: 1,
    projectId: 3,
    name: 'Unit operation test',
    prefix: 'UOT',
    description: null,
    topic: null,
    fieldDefs: [],
    envTemplate: [],
    defaultTemplate: 'text',
    isGuiTest: false,
    envPins: [],
    caseCount: 2,
    sortOrder: 0,
    isArchived: false,
    createdAt: T0,
    updatedAt: T0,
    ...overrides,
  };
}

export function makeSection(overrides: Partial<SectionNode> = {}): SectionNode {
  return {
    id: 11,
    suiteId: 1,
    parentId: null,
    name: 'Power',
    code: null,
    sortOrder: 0,
    caseCount: 1,
    totalCount: 1,
    children: [],
    ...overrides,
  };
}

export function makeTree(
  sections: SectionNode[] = [makeSection()],
  overrides: Partial<SectionTreeDTO> = {},
): SectionTreeDTO {
  return { suiteId: 1, unsectionedCount: 1, total: 2, sections, ...overrides };
}

export function makeCase(overrides: Partial<TestCaseDTO> = {}): TestCaseDTO {
  return {
    id: 9,
    suiteId: 1,
    sectionId: 11,
    sectionPath: ['Power'],
    seq: 1,
    displayId: 'UOT-001',
    code: '1-1',
    title: 'Power on the unit',
    caseType: 'Normal',
    owner: { id: 7, username: 'tester.a', displayName: 'Tester A' },
    status: 'ready',
    priority: 'high',
    tags: ['smoke'],
    estimateMinutes: 15,
    references: 'REQ-1',
    template: 'text',
    steps: [],
    review: {
      reviewer: null,
      requestedBy: null,
      requestedAt: null,
      reviewedBy: null,
      reviewedAt: null,
      note: null,
    },
    precondition: 'Unit is installed',
    procedure: '1. Press ON',
    expected: '1. Unit starts',
    remark: null,
    summaryGroup: null,
    custom: {},
    version: 3,
    sortOrder: 0,
    source: null,
    createdBy: null,
    updatedBy: null,
    createdAt: T0,
    updatedAt: '2026-01-02T00:00:00.000Z',
    ...overrides,
  };
}

export function makeSharedStep(overrides: Partial<SharedStepDetailDTO> = {}): SharedStepDetailDTO {
  return {
    id: 5,
    projectId: 3,
    name: 'Log in to the app',
    description: 'Use the test account',
    steps: [
      { action: 'Open the app', expected: 'Login screen' },
      { action: 'Sign in', expected: 'Home screen' },
    ],
    version: 2,
    usageCount: 0,
    createdBy: null,
    updatedBy: userRef(1, 'Alice Tester'),
    createdAt: T0,
    updatedAt: T0,
    usedBy: [],
    ...overrides,
  };
}

export function makeComment(overrides: Partial<CommentDTO> = {}): CommentDTO {
  return {
    id: 7,
    entityType: 'test_case',
    entityId: 9,
    body: 'Check the fan too',
    author: userRef(1, 'Alice Tester'),
    parentId: null,
    anchor: null,
    resolvedAt: null,
    resolvedBy: null,
    createdAt: T0,
    updatedAt: T0,
    ...overrides,
  };
}

export const paged = <T>(items: T[], total = items.length): Paged<T> => ({
  items,
  total,
  page: 1,
  pageSize: 50,
});
