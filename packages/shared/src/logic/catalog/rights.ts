import type { ProjectRole } from '../../enums';

/** What an account may do in the product catalog, which belongs to no project. */
export interface CatalogRights {
  read: boolean;
  /** Everything but the server features. */
  edit: boolean;
  /** The list of server features and their values. */
  editServerFeatures: boolean;
}

const EDIT_ROLES: readonly ProjectRole[] = ['lead', 'manager'];

/**
 * Everybody but technicians reads. Admins edit, and so does a lead or manager of any project;
 * the server team edits the server features and nothing else (`roles` = the roles of the account in
 * all its projects, archived ones included). The roles are compared by name: by rank a tester
 * stands above a manager.
 */
export function catalogRights(account: {
  isAdmin: boolean;
  isTechnician: boolean;
  isServerTeam: boolean;
  roles: readonly ProjectRole[];
}): CatalogRights {
  if (account.isTechnician) return { read: false, edit: false, editServerFeatures: false };
  const edit = account.isAdmin || account.roles.some((role) => EDIT_ROLES.includes(role));
  return { read: true, edit, editServerFeatures: edit || account.isServerTeam };
}
