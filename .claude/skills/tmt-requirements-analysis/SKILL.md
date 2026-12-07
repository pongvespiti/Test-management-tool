---
name: tmt-requirements-analysis
description: Use when analysing a new TMT request or feature idea before design — sorts it into do now / queue / needs owner decision / not recommended, and checks it against approved specs, PENDING.md and the confirmed business constraints.
---

# TMT requirements analysis

## Read first

1. `CLAUDE.md` (root) and `PENDING.md` (open questions, postponed work, unclear requests).
2. Approved designs: `docs/superpowers/specs/*`, plans in `docs/superpowers/plans/*`, ADRs in `docs/adr/`.
3. The "Decided not to build" list in root `CLAUDE.md` (long-run test, Kanban, SSO/LDAP for now, ...).

## Sort every new request into one bucket

- **Do now**: bug, part of current work, or not matching an approved design.
- **Queue**: valid, goes into the roadmap order.
- **Needs owner decision**: ask exactly one question.
- **Not recommended**: say why.

## Confirmed business constraints (do not invent others)

Whole team and executives supported; full test-management lifecycle; personal and shared views;
editing follows ownership and permission; desktop first; Tester / Lead / Manager / Project Manager /
Executives / Authorized Viewers are separate groups; Lead, Manager, Project Manager stay separate
positions (permissions may overlap); one user may hold several roles; role is separate from
permission; project-level and team-level scopes; backend authorization mandatory; audit trail.

## Known gaps versus those constraints (verified 2026-12-02; re-check before relying)

No Team model, no Executive / Authorized Viewer / Project Manager role (`ProjectRole` = viewer,
manager, tester, lead), one role per user per project, saved views only for the summary report.
Any work on these needs the owner's decision first.

## Output

State the task, the bucket, impact on existing designs, and what comes next. If a question stays
open, add a row to `PENDING.md` in the same turn. Reply to the owner in Thai, concise, no emoji.
