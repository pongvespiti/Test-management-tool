import type { ProjectRole } from '../../enums';

/** What an account may do in the product catalog, which belongs to no project. */
export interface CatalogRights {
  read: boolean;
  edit: boolean;
}

const EDIT_ROLES: readonly ProjectRole[] = ['lead', 'manager'];

/**
 * Everybody but technicians reads. Admins edit, and so does a lead or manager of any project
 * (`roles` = the roles of the account in all its projects, archived ones included). The roles are
 * compared by name: by rank a tester stands above a manager.
 */
export function catalogRights(account: {
  isAdmin: boolean;
  isTechnician: boolean;
  roles: readonly ProjectRole[];
}): CatalogRights {
  if (account.isTechnician) return { read: false, edit: false };
  return {
    read: true,
    edit: account.isAdmin || account.roles.some((role) => EDIT_ROLES.includes(role)),
  };
}
