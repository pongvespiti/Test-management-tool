import { ROLE_RANK, type ProjectRole } from '../enums';

/**
 * True when `role` is at least `min`. Order: viewer < manager = developer < tester < lead. A manager
 * or developer reads everything but does not work on tests: actions of the testers are not open
 * to them (what they may do is listed in `ROLE_SETS`).
 */
export function roleAtLeast(role: ProjectRole | null | undefined, min: ProjectRole): boolean {
  if (!role) return false;
  return ROLE_RANK[role] >= ROLE_RANK[min];
}

/** Minimum project role per action — the single source used by server guards and UI buttons. */
export const PERMISSIONS = {
  read: 'viewer',
  export: 'viewer',
  comment: 'tester',
  writeLibrary: 'tester',
  import: 'tester',
  deleteLibrary: 'lead',
  manageSuites: 'lead',
  writePlans: 'tester',
  completePlan: 'tester',
  reopenPlan: 'lead',
  deletePlans: 'lead',
  execute: 'tester',
  deleteDefects: 'lead',
  manageMembers: 'lead',
  manageDefectTeams: 'lead',
  manageTemplates: 'lead',
  manageDimensions: 'lead',
  reviewCases: 'lead',
  writeRequirements: 'tester',
  writeSharedSteps: 'tester',
  importAutomation: 'tester',
  manageIntegrations: 'lead',
  useIntegrations: 'tester',
  writeDevices: 'tester',
  deleteDevices: 'lead',
  viewReports: 'viewer',
} as const satisfies Record<string, ProjectRole>;

/**
 * Actions open to a fixed set of roles, whatever their rank (managers rank below testers). The
 * first one is the role that `requiredRole` gives.
 */
export const ROLE_SETS = {
  /** Report, edit, assign and move defects: developers work the defects but not the tests. */
  writeDefects: ['developer', 'tester', 'lead'],
  /** Comments and files on defects (other comments need `comment`). */
  commentDefects: ['developer', 'tester', 'lead'],
  /** Create, edit and delete releases, all fields; they also get the reminders of releases. */
  manageReleases: ['manager', 'lead'],
  /** Create, edit and delete the builds of a release: testers add the builds they test. */
  manageBuilds: ['tester', 'manager', 'lead'],
  viewTeam: ['manager', 'lead'],
  assignTopics: ['manager', 'lead'],
  /** Give a run back to nobody. A tester only their own run (checked by the service). */
  handBackRuns: ['tester', 'manager', 'lead'],
  /** Report texts and test plan rows (not results). */
  editReports: ['manager', 'tester', 'lead'],
  /** Make box: the tester (or a lead who prepared it). Admins act as lead. */
  submitReports: ['tester', 'lead'],
  /** Check box. */
  checkReports: ['lead'],
  /** Approve box (admins may approve for a named manager). */
  approveReports: ['manager'],
  /** Clear all signatures. */
  resetReports: ['manager', 'lead'],
  /** Comments on test reports and the test plan document, and marking them fixed. */
  commentReports: ['manager', 'tester', 'lead'],
} as const satisfies Record<string, readonly ProjectRole[]>;

export type PermissionKey = keyof typeof PERMISSIONS | keyof typeof ROLE_SETS;

function isSetAction(action: PermissionKey): action is keyof typeof ROLE_SETS {
  return action in ROLE_SETS;
}

export function can(role: ProjectRole | null | undefined, action: PermissionKey): boolean {
  if (isSetAction(action))
    return role != null && (ROLE_SETS[action] as readonly string[]).includes(role);
  return roleAtLeast(role, PERMISSIONS[action]);
}

/** The one role that the API reference shows for an action (`x-min-role`). */
export function requiredRole(action: PermissionKey): ProjectRole {
  return isSetAction(action) ? ROLE_SETS[action][0] : PERMISSIONS[action];
}

/** Who may do it, for messages: all roles of a fixed set ("manager or lead"), else the lowest. */
export function requiredRoleText(action: PermissionKey): string {
  if (!isSetAction(action)) return PERMISSIONS[action];
  const roles: readonly string[] = ROLE_SETS[action];
  return roles.length > 1 ? `${roles.slice(0, -1).join(', ')} or ${roles.at(-1)}` : roles[0]!;
}
