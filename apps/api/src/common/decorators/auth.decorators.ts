import { applyDecorators, SetMetadata, UseGuards } from '@nestjs/common';
import { ApiExtension } from '@nestjs/swagger';
import {
  requiredRole,
  requiredRoleText,
  type CatalogRights,
  type PermissionKey,
} from '@tmt/shared';
import { AdminGuard } from '../guards/admin.guard.js';
import { CatalogAccessGuard } from '../guards/catalog-access.guard.js';
import { ProjectAccessGuard } from '../guards/project-access.guard.js';

import {
  ALLOW_PENDING_PASSWORD,
  CATALOG_PERMISSION,
  IS_PUBLIC,
  PROJECT_PERMISSION,
  SESSION_ONLY,
  TECHNICIAN_ALLOWED,
} from './metadata-keys.js';

/** No authentication required (login, health). */
export const Public = () =>
  applyDecorators(SetMetadata(IS_PUBLIC, true), ApiExtension('x-min-role', 'public'));

/** Refuses API-token authentication (403 TOKEN_NOT_ALLOWED): token, password and user admin. */
export const SessionOnly = () =>
  applyDecorators(SetMetadata(SESSION_ONLY, true), ApiExtension('x-session-only', true));

/** Still allowed while the user must change the password (me, change-password, logout). */
export const AllowPendingPasswordChange = () => SetMetadata(ALLOW_PENDING_PASSWORD, true);

/**
 * Requires membership in `:projectId` with a role that has `permission`
 * (see PERMISSIONS and ROLE_SETS in @tmt/shared). Non-members get 404 so project ids do not leak.
 */
export const ProjectPermission = (permission: PermissionKey) =>
  applyDecorators(
    SetMetadata(PROJECT_PERMISSION, permission),
    UseGuards(ProjectAccessGuard),
    ApiExtension('x-min-role', requiredRole(permission)),
    // The 403 response is added to the document from this text (see openapi.enrich.ts).
    ApiExtension('x-role-text', requiredRoleText(permission)),
  );

/** Who has a catalog right, as the API reference shows it. Technicians are refused everywhere. */
const CATALOG_ROLES: Record<keyof CatalogRights, string> = {
  read: 'user',
  edit: 'catalog editor',
  propose: 'catalog editor or tester of a project',
  editServerFeatures: 'catalog editor or server team',
};

/**
 * Requires a right in the product catalog, which belongs to no project (see `catalogRights` in
 * @tmt/shared): everybody but technicians reads; admins and the leads and managers of any project
 * edit, testers of any project send requests, and the server team edits the server features.
 */
export const CatalogPermission = (right: keyof CatalogRights) =>
  applyDecorators(
    SetMetadata(CATALOG_PERMISSION, right),
    UseGuards(CatalogAccessGuard),
    ApiExtension('x-min-role', CATALOG_ROLES[right]),
  );

/**
 * Open to technician accounts too. Technicians are refused everywhere else (403
 * TECHNICIAN_NOT_ALLOWED): they see only the test stands, never test cases or projects.
 */
export const TechnicianAllowed = () =>
  applyDecorators(SetMetadata(TECHNICIAN_ALLOWED, true), ApiExtension('x-technician', true));

/** System administrators only. */
export const AdminOnly = () =>
  applyDecorators(UseGuards(AdminGuard), ApiExtension('x-min-role', 'admin'));

/** Documents the domain error codes an endpoint can return (`x-error-codes` in OpenAPI). */
export const ApiErrorCodes = (...codes: string[]) => ApiExtension('x-error-codes', codes);
