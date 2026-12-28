/**
 * Every page path of the web app in one place — features build links with these helpers instead of
 * hard-coding URLs. Keep in sync with the folders under `src/app`.
 */
type Id = number | string;

/** Query string from defined, non-empty values (`?a=1&b=x`, or '' when empty). */
export function toQueryString(
  query?: Record<string, string | number | boolean | null | undefined>,
): string {
  if (!query) return '';
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === '' || value === false) continue;
    params.set(key, String(value));
  }
  const qs = params.toString();
  return qs ? `?${qs}` : '';
}

const project = (projectId: Id) => `/projects/${projectId}`;

export const routes = {
  home: '/',
  login: (next?: string) =>
    `/login${toQueryString({ next: next && next !== '/' ? next : undefined })}`,
  changePassword: '/change-password',
  projects: '/projects',
  apiTokens: '/account/tokens',
  apiDocs: '/api-docs',
  adminUsers: '/admin/users',
  stands: (query?: {
    tab?: 'board' | 'bookings' | 'requests' | 'history' | 'import' | null;
    stand?: Id | null;
    request?: Id | null;
    model?: string | null;
  }) =>
    `/stands${toQueryString({
      tab: query?.tab ?? undefined,
      stand: query?.stand ?? undefined,
      request: query?.request ?? undefined,
      model: query?.model ?? undefined,
    })}`,
  /** Page behind a stand's QR sticker (mobile friendly). */
  standPage: (code: string) => `/stands/code/${encodeURIComponent(code)}`,
  /** Printable QR stickers for the stands. */
  standStickers: '/stands/stickers',

  /** AC models, one list for all projects. */
  catalog: '/catalog',
  /** AC models with Manage lists open on the unit functions. */
  catalogFunctionList: '/catalog?lists=functions',
  /** Function support: the declared spec of all models. */
  catalogFunctions: '/catalog/functions',
  /** App support plan: the models by the app version that supports them. */
  catalogAppSupport: '/catalog/app-support',
  /** Compare SW/EEPROM: units by indoor SW number, or only what `q` finds. */
  catalogCompare: (query?: { q?: string }) => `/catalog/compare${toQueryString({ q: query?.q })}`,
  /**
   * Compare functions of the units with one indoor SW number, or of chosen models; `version` = the
   * app version for the server features.
   */
  catalogCompareFunctions: (
    of?: { sw: string } | { models: readonly Id[]; version?: Id | null },
  ) => {
    const query =
      of &&
      ('sw' in of
        ? { sw: of.sw }
        : { models: of.models.join(','), version: of.version ?? undefined });
    return `/catalog/compare/functions${toQueryString(query)}`;
  },
  /** Import the model workbook: Upload, Check, Done. */
  /** Model data approvals; `proposal` = the request that stands open. */
  catalogApprovals: (query?: { proposal?: Id }) =>
    `/catalog/approvals${toQueryString({ proposal: query?.proposal })}`,
  catalogImport: '/catalog/import',
  /** Past imports, or what one of them changed. */
  catalogImports: (importId?: Id) => `/catalog/imports${toQueryString({ import: importId })}`,
  catalogModel: (modelId: Id, tab?: 'functions' | 'classes' | 'status' | 'server' | 'history') =>
    `/catalog/${modelId}${toQueryString({ tab: tab === 'functions' ? undefined : tab })}`,
  /** The tab Functions with one function marked. */
  catalogModelFunction: (modelId: Id, functionId: Id) =>
    `/catalog/${modelId}${toQueryString({ function: functionId })}`,
  /** History of a model, only the changes of its server features. */
  catalogServerHistory: (modelId: Id) =>
    `/catalog/${modelId}${toQueryString({ tab: 'history', view: 'server' })}`,
  /** History of a model, only the changes of one class. */
  catalogClassHistory: (modelId: Id, classId: Id) =>
    `/catalog/${modelId}${toQueryString({ tab: 'history', class: classId })}`,

  project,
  dashboard: project,
  plans: (projectId: Id) => `${project(projectId)}/plans`,
  plan: (projectId: Id, planId: Id) => `${project(projectId)}/plans/${planId}`,
  testPlanForm: (projectId: Id, planId: Id) => `${project(projectId)}/plans/${planId}/form`,
  testPlanPrint: (projectId: Id, planId: Id) => `${project(projectId)}/plans/${planId}/form/print`,
  topicSummary: (projectId: Id, planId: Id, topic?: string) =>
    `${project(projectId)}/plans/${planId}/summary${toQueryString({ topic })}`,
  runs: (projectId: Id) => `${project(projectId)}/runs`,
  /** `step` is the 1-based step number to bring into view in the open case (`?case=…&step=2`). */
  run: (projectId: Id, runId: Id, query?: { case?: Id | null; step?: number | null }) =>
    `${project(projectId)}/runs/${runId}${toQueryString({
      case: query?.case ?? undefined,
      step: query?.step ?? undefined,
    })}`,
  runReport: (projectId: Id, runId: Id) => `${project(projectId)}/runs/${runId}/report`,
  cases: (
    projectId: Id,
    query?: { suite?: Id | null; section?: Id | 'none' | null; case?: Id | null; q?: string },
  ) =>
    `${project(projectId)}/cases${toQueryString({
      suite: query?.suite ?? undefined,
      section: query?.section ?? undefined,
      case: query?.case ?? undefined,
      q: query?.q,
    })}`,
  reviews: (projectId: Id) => `${project(projectId)}/reviews`,
  sharedSteps: (projectId: Id, query?: { step?: Id | null }) =>
    `${project(projectId)}/shared-steps${toQueryString({ step: query?.step ?? undefined })}`,
  caseSets: (projectId: Id, query?: { suite?: Id | null; set?: Id | null }) =>
    `${project(projectId)}/case-sets${toQueryString({
      suite: query?.suite ?? undefined,
      set: query?.set ?? undefined,
    })}`,
  import: (projectId: Id, query?: { suite?: Id | null }) =>
    `${project(projectId)}/import${toQueryString({ suite: query?.suite ?? undefined })}`,
  defects: (projectId: Id) => `${project(projectId)}/defects`,
  defect: (projectId: Id, defectId: Id) => `${project(projectId)}/defects/${defectId}`,
  team: (projectId: Id, query?: { release?: Id | null }) =>
    `${project(projectId)}/team${toQueryString({ release: query?.release ?? undefined })}`,
  myWork: (projectId: Id, query?: { user?: Id | null; release?: Id | null }) =>
    `${project(projectId)}/my-work${toQueryString({
      user: query?.user ?? undefined,
      release: query?.release ?? undefined,
    })}`,
  requirements: (projectId: Id) => `${project(projectId)}/requirements`,
  devices: (projectId: Id, tab?: 'lab' | 'library') =>
    `${project(projectId)}/devices${tab === 'library' ? '?tab=library' : ''}`,
  /** Page behind a device's QR sticker (mobile friendly). */
  device: (projectId: Id, deviceId: Id) => `${project(projectId)}/devices/${deviceId}`,
  /** Printable QR stickers for the devices of a project. */
  deviceStickers: (projectId: Id) => `${project(projectId)}/devices/stickers`,
  notifications: (projectId: Id) => `${project(projectId)}/notifications`,
  sessions: (projectId: Id) => `${project(projectId)}/sessions`,
  session: (projectId: Id, sessionId: Id) => `${project(projectId)}/sessions/${sessionId}`,
  reports: (projectId: Id) => `${project(projectId)}/reports`,
  releases: (projectId: Id) => `${project(projectId)}/releases`,
  members: (projectId: Id) => `${project(projectId)}/members`,
  settingsGeneral: (projectId: Id) => `${project(projectId)}/settings/general`,
  settingsSuites: (projectId: Id, query?: { suite?: Id | null }) =>
    `${project(projectId)}/settings/suites${toQueryString({ suite: query?.suite ?? undefined })}`,
  settingsEnvLists: (projectId: Id) => `${project(projectId)}/settings/environment`,
  settingsTemplates: (projectId: Id) => `${project(projectId)}/settings/templates`,
  settingsIntegrations: (projectId: Id) => `${project(projectId)}/settings/integrations`,
  settingsTeams: (projectId: Id) => `${project(projectId)}/settings/teams`,
} as const;

/** Paths reachable without a session (also used by `src/proxy.ts`). */
export const PUBLIC_PATHS = ['/login'] as const;

/** True when `pathname` is `prefix` or below it. */
export function isUnder(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}
