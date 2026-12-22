# Mockups for the approved queue (2026-12-14)

The owner approved these mockups in the earlier chat sessions. Build the screens to match them,
using shadcn, and report any remaining differences. EN and TH versions are both included in
`approved-queue/`. Full history and the owner's decisions are in `PENDING.md` rows A19–A22 and in
`docs/handoff-2026-12-10.md`.

## Queue (in order)

| #   | Work                                            | Mockup (`approved-queue/`)                                                        | Notes                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| --- | ----------------------------------------------- | --------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 3   | Run page, normal view                           | `A19-Run-normal-v4-*`, `A22-Run-UI-case-normal-*`, `A22-Suite-default-template-*` | Shared case view for both Run views: header (ID, type, priority, suite › section, title, saved-result badge), info box of 5 (assignee, Written by, estimate, last tested, tags), precondition → reference pictures → steps by template → tabs Result / History / Defects / Other runs. Keep the 6 result buttons and shortcuts. Case text: clickable http(s) links, lines starting with "-" shown as check lists. Suite gets a default case template field (Text / Steps). |
| 4   | Run page, expanded view                         | `A19-Run-fullscreen-v6-*`, `A22-Run-UI-case-fullscreen-*`                         | Same case view as item 3.                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| 5   | Per-step pictures + compare dialog (A22 step 2) | `A22-Run-UI-case-*`                                                               | Reference pictures reuse the case attachments (no second upload). Step 2 shows "screen you should see". Clicking a picture opens a compare dialog against the captured screenshot.                                                                                                                                                                                                                                                                                         |
| 6   | Defects: stuck view                             | `A20-Defects-stuck-*`                                                             | "Stuck" = N days without change, default 3, set in project settings. "Who holds them" strip, age badge, oldest first, group by assignee.                                                                                                                                                                                                                                                                                                                                   |
| 7   | Reports › Release summary (first tab)           | `A20-Release-summary-*`                                                           | Quality gate with 4 criteria (defaults such as open Critical/Major = 0, editable in settings), KPI tiles, per-build chart, suite › section breakdown, table. Print PDF + Excel only. Same style as the existing Defects tab; existing tabs stay.                                                                                                                                                                                                                           |
| 8   | R7 detail pages                                 | —                                                                                 | See `docs/superpowers/plans/2026-12-02-new-design-rollout.md` (R7).                                                                                                                                                                                                                                                                                                                                                                                                        |

Items 6 and 7 do not depend on the GUI test decision and can be done first.

## Approved 2026-12-15 (non-GUI suites only; GUI test layout comes from the owner later)

These supersede `A19-*` and `A22-Run-UI-case-*` for suites that are not GUI tests. Details and the owner's answers are in `PENDING.md` rows A23, A24 and A25.

| Work                             | Mockup (`approved-queue/`) | Notes                                                                                                                                                                                                                                |
| -------------------------------- | -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Run page, normal view (item 3)   | `A23-Run-normal-v5-*`      | List 40 / case 60 with a draggable divider remembered per user. Case list hides the priority dot and assignee avatar. Reference picture is a thumbnail in the precondition strip. Button text "Save and next" (TH "บันทึกและถัดไป"). |
| Run page, expanded view (item 4) | `A23-Run-fullscreen-v7-*`  | Same case view; steps use block A3.                                                                                                                                                                                                  |
| Steps block A3                   | `A23-A3-state*`            | Table (#, action, expected, result); medium picture only on the current step; Small/Large picture toggle.                                                                                                                            |
| F1 Mark all steps OK             | `A23-F1-bulk-*`            | Shift+1 read from the physical key; fills only undecided steps; suggests the worst step result for the case.                                                                                                                         |
| F2 Compare dialog                | `A23-F2-compare-*`         | Side by side / one at a time / slider overlay; zoom; result buttons inside; pictures and videos attach to the step.                                                                                                                  |
| F3 Defect from an NG step        | `A23-F3-defect-*`          | NG note is required. Evidence (pictures, videos) and reference pictures are copied into the defect automatically. "Found at step N" and a "Found in run" card.                                                                       |
| F4 Resolve with root cause       | `A24-F4-*`                 | Required root cause category (8 defaults, editable per project) + Root cause + Modify point; per-project switch, default on; Fixed in build optional at Resolve, required at Ready for verification.                                 |
| API case view                    | `A25-api-*`                | A3 table: request (method, endpoint, header, JSON body) / expected (status chip + JSON). NG row: actual response box, status/body difference chips, `{{var}}` filled from the run environment. No schema change.                     |
| Text case view                   | `A25-text-*`               | Procedure (~58%) beside expected (~42%); no per-step result buttons; position marker and expected-result ticks are browser-only helpers (not saved).                                                                                 |

| Run page: "More" row and 5 tabs (item 3) | `A23-more-collapsed-*`, `A23-more-expanded-*`, `A23-tabs-result-*`, `A23-tabs-comments-*` | Collapsible "More" row under the info box (owner, references, custom fields, case note), hidden when the case has none, always starts closed. Tabs: Result / History / Defects / Other runs / Comments; case-level Evidence sits in the Result tab under Remark (step evidence stays on the step), each file shows uploader and upload date and time; unsaved draft shown as a dot on the Result tab only (no strip). |
| Run environment display (A27) | `A27-env-*` | Normal view: collapsible row with 4 pinned values + "+8", copy and edit buttons; expanded shows all 12 grouped by Device library group (Unit / Adapter / Phone, rest "Other"). Expanded view: 44 px strip under the top bar (pinned values, "View all 12" key E, copy); FW chip moves into it. Pins are set per suite (default: first 4). Build is a run field, not an environment value. |

Product catalog (AC models, A36), approved 2026-12-22: `approved-queue/product-catalog-v4.1/`, list in its README.

Still open: Release summary redesign (A26, owner will decide later).

## Waiting for the owner: GUI tests on several phones (images not in the repo)

The owner is designing the GUI test layout himself. Do not start item 3 until he sends it or
picks one of these. They are options, not approved designs. The pictures show real phone model
names, so they stay outside the repo (rule 6); the owner attaches them when needed
(`tmt-gui-options-mockups.zip`).

- Run page: `A19-Multi-device-A-v2` (one run per phone, tested together on one page),
  `-B-v2` (one run holds several phones), `-C-v2` (results per reference picture, all on one page),
  `-D-v2` (one picture at a time, compare images). Owner leans to B and wants results split into
  Key issue / Design missing / Operation boxes, per reference picture (as in C/D).
- `A19-Multi-device-Defect-v2`: "+ Defect" carries the Key issue / Design missing / Operation
  items into the new defect (agreed in principle).
- `A19-Multi-device-Excel-CD`: Excel export with one column per phone.
- Case form: `A22-GUI-case-form-F1` (steps table with a Screen column), `-Text` (text template),
  `-F2-storyboard` (card per screen), `-F3-table` (sheet-like table, after the pilot).
- Rough size: A small DB change; B 2–3 weeks; C/D 3–4 weeks (result per case × screen × phone).
  Pilot starts 2027-01-04.
