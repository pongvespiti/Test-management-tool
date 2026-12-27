---
name: tmt-rbac-security
description: Use when touching authentication, sessions, API tokens, roles, permissions, guards, signatures/sign-off, uploads, or any change that could widen access in TMT.
---

# TMT RBAC and security

## What exists (verify in code before relying)

- Auth: local accounts; scrypt hashes; random session token in HttpOnly cookie, only its SHA-256
  stored (`sessions`); idle 12 h / max 7 d; lockout after repeated failures; per-IP login limit;
  Bearer API tokens (`tmt_...`, hash only) refused on `@SessionOnly` routes. ADR-004, ADR-007.
- CSRF: same-origin Origin/Referer plus header `X-Requested-With: tmt`; CORS disabled.
- Authorization: `ProjectAccessGuard` resolves `:projectId` and the caller's `ProjectMember.role`;
  non-members get 404; admins act as `lead`; technicians (`isTechnician`) only reach routes marked
  `@TechnicianAllowed`.
- Single matrix: `packages/shared/src/logic/permissions.ts` (`PERMISSIONS` min-role keys +
  `ROLE_SETS` for exact role sets). Server guards, UI and reminder receivers all use `can()`.
- Rank: viewer < manager = developer < tester < lead. A manager ranks **below** a tester, so every
  right that managers have and testers or developers lack is a set, never a min role: releases
  (`manageReleases` = manager + lead), builds (`manageBuilds` = tester + manager + lead), Team
  page, Make/Check/Approve.
- Audit: `ActivityLog` through `ActivityService.log(tx, ...)`.

## Rules

- Backend authorization is mandatory; the UI only hides buttons.
- Add a new action as a key in `permissions.ts` first, then use `@ProjectPermission(key)`: never
  compare roles inline in a controller.
- Name the roles in a refusal with `requiredRoleText(key)` (all roles of a set); the API reference
  takes its 403 text from it too (`x-role-text`).
- Role stays separate from permission; do not collapse Lead / Manager / Project Manager.
- Every new write path logs an activity entry in the same transaction.
- Add an e2e test for the allowed and the refused role (see `apps/api/test/release-rights.e2e-spec.ts`: every role, members
  of other projects and technicians).
- Secrets and tokens never in logs, DTOs or the repo; `APP_SECRET` from env.

## Open gaps (need owner decision, do not invent)

Executive / Authorized Viewer / Project Manager roles, team-level scope, several roles per project,
LDAP (enum exists, not implemented), audit coverage of every write.
