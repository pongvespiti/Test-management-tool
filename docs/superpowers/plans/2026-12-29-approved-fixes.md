# Approved fixes between catalog round 7 and the redesigned screens

Order: part 1, 2, 3. Then the redesigned layouts (`docs/mockups/drafts/redesign-2026-12/`), then catalog round 8.
No layout redesign in this batch.

## 1. Earlier set approved later (round 7 contract, interpreted point 16; owner approved 2026-12-28)

- An approval of a set that was read before the recorded set started is saved as an earlier, closed period on its real dates.
  It ends where the next period starts. The current set, and what Compare groups by, do not change.
- The shared rule `proposalEffect` decides; the "If you approve" text and the API follow it.
- Cases: between two existing periods; same day; same IDs as a neighbour; next period with an unknown start.
  If the current set has no known start, a dated reading becomes the current set, as before (refusing would block ordinary approvals); where the order between closed periods cannot be known, refuse.

## 2. Safe saving of results (C1 to C4 of `specs/2026-12-27-test-runs-review/report.md`; rules in `redesign-2026-12/test-runs.md` 5.3, 5.4, 7)

- C1: a draft is deleted only after the server answered; drafts per person; "Saving", "not saved yet, try again". Holds for server error,
  expired session then sign in again, and offline with the tab closed.
- C2: shortcuts read the physical key (Thai layout); keys are held until the new case is on screen; keys inside the unit box still record nothing.
- C3: the suggested result is in the always visible save bar; Enter without a result says so and stays.
- C4: the save says which recorded result it saw; if another person recorded since, the server refuses and the page asks "keep / replace".
  Compare the last recorded result (not the case's change time). Atomic check and write; two saves at the same moment tested.
  A retry after a lost reply must not conflict with itself (client key). Bulk results are covered too. The field stays optional for API tokens and imports.

## 3. A completed plan's runs are not overdue (owner 2026-12-28)

One shared rule used by Team, My work, Test runs list and filters, dashboard, reports and the reminder sweep. Reopening the plan brings overdue back.

## 4. Security review findings on part 2 (2026-12-28): must be fixed, each with a test

The review step owns these unless part 2 already fixed them.

1. `POST` bulk result has no `savedBy` check while the single save has one: add optional `savedBy` to `bulkResultSchema`, refuse a mismatch with `SIGNED_IN_AS_OTHER`, send it from the bulk bar.
2. `DraftStore` moves drafts without an owner into the account that opens the run first. Do not import them; delete the old key (nobody uses TMT yet).
3. `use-result-form.ts`, restoring a refused save: `unsent.saves[0]?.seen ?? rc.lastResultId` turns a real null ("saw no result") into the newest result, so it overwrites without asking. Keep null; also check the other `?? rc.lastResultId` fallbacks.
