---
name: tmt-test-management-qa
description: Use for TMT domain behaviour — projects, releases, test plans, runs, cases, suites, defects, sign-off, report export — and for judging whether a change keeps the controlled-form report intact.
---

# TMT test-management domain

Concepts: Project -> Release -> **Test plan** (one test report document: doc no., purpose, method,
judgement criteria) -> **Test runs** (one run = one environment set) -> results per case.
Library: Suites (custom fields, environment template) -> sections -> test cases.

## Invariants

- Run case snapshots (ADR-003): a run keeps its own copy of the case; later library edits and
  soft deletes must not change finished runs. Completed plans are not rewritten by renames/maps.
- Sign-off: Make / Check / Approve in the app with each signer's saved signature; exports may leave
  boxes blank for hand signing. Permissions: `ROLE_SETS` in `packages/shared/src/logic/permissions.ts`.
- Exported reports must match the controlled form 100%: template-based export (ADR-002,
  `packages/excel`). Never hand-build a layout that bypasses the template.
- Reports are computed from history (ADR-009). Excel import and custom fields: ADR-005. Steps and
  shared steps: ADR-006. Jira: ADR-008. JUnit import: ADR-010.
- Data hygiene: no company names, real product/model names or person names (use ACU-01, TEAM, Phone A).

## When changing behaviour

Read the matching spec in `docs/superpowers/specs/`, add or update e2e tests under
`apps/api/test/` (names like `plans-runs`, `signoff`, `report-review`), and update
`PENDING.md` if anything stays open.
