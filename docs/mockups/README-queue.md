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
